const assert = require('node:assert/strict');
const { test } = require('node:test');
const { matchesChannel, releaseRange, classifyFiles, requestsPreviewApk } = require('../detect-change-type');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('fingerprint skips version fields and preserves only the default script skip', () => {
  const configPath = path.join(__dirname, '../../fingerprint.config.js');
  assert.ok(fs.existsSync(configPath), 'fingerprint configuration must exist');
  const { sourceSkips } = require(configPath);
  assert.deepEqual(sourceSkips, ['ExpoConfigVersions', 'PackageJsonAndroidAndIosScriptsIfNotContainRun']);
});

for (const channel of ['preview', 'production']) {
  test(`${channel} update requires runtime verification before publishing`, () => {
    const yaml = require('yaml');
    const workflow = yaml.parse(fs.readFileSync(path.join(__dirname, `../../.eas/workflows/update-${channel}.yml`), 'utf8'));
    assert.deepEqual(workflow.on.workflow_dispatch.inputs.expected_runtime, { type: 'string', required: true });
    const job = workflow.jobs.update;
    assert.equal(job.env.APP_VARIANT, 'production');
    assert.equal(String(job.env.ANDROID_VERSION_CODE), '1');
    assert.equal(job.env.APP_UPDATE_CHANNEL, channel);
    assert.equal(job.env.EXPECTED_OTA_RUNTIME, '${{ inputs.expected_runtime }}');
    assert.equal(job.params.channel, channel);
    assert.ok(job.hooks.before_update.some((step) => step.run === 'node scripts/ota-runtime-guard.js verify'));
  });
}

test('preview and production tags never cross channels', () => {
  assert.equal(matchesChannel('v1.0.0', 'preview'), false);
  assert.equal(matchesChannel('v1.0.0-preview.2', 'production'), false);
});

test('uses matching ancestor tags and pins the released commit', () => {
  const commits = { 'HEAD^{commit}': 'new', 'v0.2.0-preview.3^{commit}': 'new', 'v0.2.0-preview.2^{commit}': 'old' };
  const range = releaseRange('preview', 'HEAD', (args) => {
    if (args[0] === 'tag') {
      assert.deepEqual(args, ['tag', '--merged', 'new', '--sort=-version:refname']);
      return 'v1.0.0\nv0.2.0-preview.3\nv0.2.0-preview.2';
    }
    return commits[args.at(-1)];
  });
  assert.deepEqual(range, { base: 'old', head: 'new', current: 'v0.2.0-preview.3', previous: 'v0.2.0-preview.2' });
});

test('missing history and first channel release cannot approve OTA', () => {
  assert.throws(() => releaseRange('preview', 'HEAD', (args) => args[0] === 'tag' ? 'v0.2.0-preview.1' : 'new'));
  assert.throws(() => releaseRange('preview', 'HEAD', () => { throw new Error('git failed'); }));
});

test('an explicit APK request applies to the current preview release only', () => {
  const range = { base: 'old', head: 'new' };
  const withTrailer = (args) => {
    assert.deepEqual(args, ['log', '--format=%(trailers:key=Preview-APK,valueonly)', 'old..new']);
    return '\nfalse\ntrue\n';
  };
  assert.equal(requestsPreviewApk('preview', range, withTrailer), true);
  assert.equal(requestsPreviewApk('preview', range, () => '\nfalse\n'), false);
  assert.equal(requestsPreviewApk('production', range, () => assert.fail('production reads no preview trailers')), false);
});

for (const file of ['assets/images/custom-launch.png', 'app.config.ts', 'android/build.gradle', 'eas.json', 'fingerprint.config.js', '.gitattributes', '.gitignore', '.fingerprintignore']) {
  test(`${file} requires a native build`, () => assert.ok(classifyFiles([file], () => ({})).length));
}

test('removed dependencies require a binary regardless of node_modules', () => {
  assert.ok(classifyFiles(['package.json'], (side) => ({ dependencies: side === 'base' ? { 'native-package': '1' } : {} })).length);
});

test('lockfile release versions alone do not require a binary', () => {
  assert.deepEqual(classifyFiles(['package-lock.json'], (side) => ({ version: side, packages: { '': { version: side, dependencies: { expo: '57' } }, 'node_modules/expo': { version: '57' } } })), []);
});

test('version-only changes to a lockfile over 1 MiB remain OTA eligible', (context) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'moodpixels-large-lockfile-'));
  context.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, stdio: 'pipe' });
  git('init', '--quiet');
  git('config', 'user.name', 'Release classifier test');
  git('config', 'user.email', 'release-test@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('config', 'tag.gpgsign', 'false');

  const packages = Object.fromEntries(Array.from({ length: 12000 }, (_, index) => [
    `node_modules/package-${index}`,
    { version: '1.0.0', resolved: `https://registry.npmjs.org/package-${index}/-/package-${index}-1.0.0.tgz` },
  ]));
  for (const version of ['0.2.0-preview.1', '0.2.0-preview.2']) {
    const lock = JSON.stringify({ version, packages: { '': { version }, ...packages } });
    assert.ok(Buffer.byteLength(lock) > 1024 * 1024);
    fs.writeFileSync(path.join(cwd, 'package-lock.json'), lock);
    git('add', 'package-lock.json');
    git('commit', '--quiet', '-m', `chore: release ${version}`);
    git('tag', `v${version}`);
  }

  const outputFile = path.join(cwd, 'outputs');
  execFileSync(process.execPath, [path.join(__dirname, '../detect-change-type.js')], {
    cwd,
    env: { ...process.env, RELEASE_CHANNEL: 'preview', RELEASE_REF: 'HEAD', GITHUB_OUTPUT: outputFile },
  });
  assert.equal(fs.readFileSync(outputFile, 'utf8'), 'is_native=false\nbuild_apk=false\n');
});

test('a changed resolved lockfile dependency requires a binary', () => {
  assert.ok(classifyFiles(['package-lock.json'], (side) => ({ version: '1', packages: { '': { version: '1' }, 'node_modules/expo': { version: side } } })).length);
});

test('version-only edits and journal JS changes remain OTA eligible', () => {
  assert.deepEqual(classifyFiles(['app.json', 'package.json', 'app/day/[date].tsx'], (side, file) =>
    file === 'app.json' ? { expo: { version: side, scheme: 'moodpixels' } } : { version: side, dependencies: { expo: '57' } }), []);
});

test('unknown Expo config changes require a binary; unreadable config fails', () => {
  assert.ok(classifyFiles(['app.json'], (side) => ({ expo: { newNativeSetting: side } })).length);
  assert.throws(() => classifyFiles(['app.json'], () => { throw new Error('invalid JSON'); }));
});

test('preview publishes on GitHub only after the delivered APK baseline and local runtime checks', () => {
  const workflow = require('yaml').parse(fs.readFileSync(path.join(__dirname, '../../.github/workflows/release.yml'), 'utf8'));
  const steps = workflow.jobs.release.steps;
  const publish = steps.find(step => step.name === 'Publish Android preview OTA on GitHub');
  assert.match(publish.if, /ota_baseline.outcome == 'success'.*channel == 'preview'/);
  assert.match(publish.run, /eas env:exec preview 'node scripts\/ota-runtime-guard.js verify'.*\n[^]*eas update --platform android --channel preview --environment preview/);
  assert.equal(publish.env.APP_VARIANT, 'production');
  assert.equal(publish.env.APP_UPDATE_CHANNEL, 'preview');
  assert.equal(publish.env.EXPECTED_OTA_RUNTIME, '${{ steps.ota_baseline.outputs.runtime }}');
  assert.match(steps.find(step => step.run?.includes('eas workflow:run')).if, /channel == 'production'/);
});

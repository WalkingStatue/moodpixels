const assert = require('node:assert/strict');
const { test } = require('node:test');
const { matchesChannel, releaseRange, classifyFiles } = require('../detect-change-type');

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

for (const file of ['assets/images/custom-launch.png', 'app.config.ts', 'android/build.gradle', 'eas.json']) {
  test(`${file} requires a native build`, () => assert.ok(classifyFiles([file], () => ({})).length));
}

test('removed dependencies require a binary regardless of node_modules', () => {
  assert.ok(classifyFiles(['package.json'], (side) => ({ dependencies: side === 'base' ? { 'native-package': '1' } : {} })).length);
});

test('lockfile release versions alone do not require a binary', () => {
  assert.deepEqual(classifyFiles(['package-lock.json'], (side) => ({ version: side, packages: { '': { version: side, dependencies: { expo: '57' } }, 'node_modules/expo': { version: '57' } } })), []);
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

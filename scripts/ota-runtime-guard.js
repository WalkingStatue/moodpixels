#!/usr/bin/env node
// Fail closed unless the candidate update targets the runtime embedded in the delivered APK.
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function parseRuntime(value) {
  const runtime = typeof value === 'string' ? value.trim() : '';
  if (!/^[a-f0-9]{40}$/.test(runtime)) throw new Error('Missing or invalid Android fingerprint runtime.');
  return runtime;
}

function validateRuntime(expected, actual) {
  const baseline = parseRuntime(expected);
  const candidate = parseRuntime(actual);
  if (baseline !== candidate) throw new Error(`OTA runtime mismatch: APK ${baseline}, update ${candidate}. A new Android build is required.`);
  return baseline;
}

function parseManifestChannel(manifest) {
  const blocks = manifest.split(/(?:^|\n)\s*E: /);
  const block = blocks.find(value => value.startsWith('meta-data ') && value.includes('expo.modules.updates.UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY'));
  const match = block && block.match(/android:value\([^\n]*?\)="((?:\\.|[^"\\])*)"/);
  if (!match) throw new Error('Could not read APK update-channel metadata.');
  const headers = JSON.parse(JSON.parse(`"${match[1]}"`));
  if (typeof headers['expo-channel-name'] !== 'string') throw new Error('APK has no update channel.');
  return headers['expo-channel-name'];
}

function aaptPath() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) return 'aapt';
  const dir = path.join(sdk, 'build-tools');
  const versions = fs.readdirSync(dir).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return path.join(dir, versions.at(-1), 'aapt');
}

function validateBaseline(identity, channel, actualSha256, embeddedRuntime, embeddedChannel) {
  if (!['preview', 'staging', 'production'].includes(channel) || identity.channel !== channel || embeddedChannel !== channel) {
    throw new Error('APK identity does not match the target release channel.');
  }
  if (!/^[a-f0-9]{64}$/.test(actualSha256) || identity.apkSha256 !== actualSha256) {
    throw new Error('APK does not match its release identity.');
  }
  return parseRuntime(embeddedRuntime);
}

function main() {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === 'baseline' || mode === 'verify-build') {
    const [apkPath, identityPath, channel, fingerprintPath] = args;
    if (!apkPath || !identityPath || !channel) throw new Error('Usage: ota-runtime-guard.js baseline <apk> <identity> <channel>');
    const identity = JSON.parse(fs.readFileSync(identityPath, 'utf8'));
    const sha = createHash('sha256').update(fs.readFileSync(apkPath)).digest('hex');
    const runtime = execFileSync('python3', ['-c', 'import sys,zipfile; sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read("assets/fingerprint"))', apkPath], { encoding: 'utf8' });
    const manifest = execFileSync(aaptPath(), ['dump', 'xmltree', apkPath, 'AndroidManifest.xml'], { encoding: 'utf8' });
    const actual = validateBaseline(identity, channel, sha, runtime, parseManifestChannel(manifest));
    if (mode === 'verify-build') {
      if (!fingerprintPath) throw new Error('A pre-compilation runtime snapshot is required.');
      const expected = JSON.parse(fs.readFileSync(fingerprintPath, 'utf8')).runtimeVersion;
      validateRuntime(expected, actual);
    }
    console.log(actual);
  } else if (mode === 'verify') {
    const output = execFileSync(process.execPath, [require.resolve('expo-updates/bin/cli.js'), 'runtimeversion:resolve', '--platform', 'android', '--workflow', 'managed'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const actual = JSON.parse(output).runtimeVersion;
    console.log(`Verified Android OTA runtime ${validateRuntime(process.env.EXPECTED_OTA_RUNTIME, actual)}.`);
  } else {
    throw new Error('Expected baseline, verify-build, or verify mode.');
  }
}

if (require.main === module) main();
module.exports = { validateBaseline, validateRuntime, parseManifestChannel };

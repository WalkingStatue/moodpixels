const assert = require('node:assert/strict');
const { test } = require('node:test');
const { validateBaseline, validateRuntime, parseManifestChannel } = require('../ota-runtime-guard');

const runtime = '5b06970c530f09b1475aed5bc2a3f3e4f43b3396';
const sha = 'a'.repeat(64);

test('accepts a matching APK identity, hash and fingerprint', () => {
  assert.equal(validateBaseline({ channel: 'preview', apkSha256: sha }, 'preview', sha, `${runtime}\n`, 'preview'), runtime);
  assert.equal(validateRuntime(runtime, runtime), runtime);
});

test('rejects absent or malformed runtime and invalid comparison', () => {
  for (const value of ['', 'file:fingerprint', '5b06970', `${runtime}\nextra`]) {
    assert.throws(() => validateRuntime(value, runtime));
    assert.throws(() => validateRuntime(runtime, value));
  }
  assert.throws(() => validateRuntime(runtime, 'f'.repeat(40)));
});

test('rejects an APK from a different channel or with a mismatched hash', () => {
  assert.throws(() => validateBaseline({ channel: 'production', apkSha256: sha }, 'preview', sha, runtime, 'preview'));
  assert.throws(() => validateBaseline({ channel: 'preview', apkSha256: sha }, 'preview', 'b'.repeat(64), runtime, 'preview'));
  assert.throws(() => validateBaseline({ channel: 'preview', apkSha256: sha }, 'preview', sha, runtime, 'production'));
  assert.throws(() => validateBaseline({}, 'preview', sha, runtime, 'preview'));
});

test('reads channel from the actual APK manifest metadata and rejects missing data', () => {
  const metadata = '      E: meta-data (line=116)\n        A: android:name(0x01010003)="expo.modules.updates.UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY" (Raw: "expo.modules.updates.UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY")\n        A: android:value(0x01010024)="{\\"expo-channel-name\\":\\"preview\\"}" (Raw: "{\\"expo-channel-name\\":\\"preview\\"}")\n      E: activity (line=120)';
  assert.equal(parseManifestChannel(metadata), 'preview');
  assert.throws(() => parseManifestChannel('E: manifest'));
  assert.throws(() => parseManifestChannel(metadata.replaceAll('expo-channel-name', 'other-header')));
});

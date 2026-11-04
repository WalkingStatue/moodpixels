const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { normalizeOptionsAsync } = require('@expo/fingerprint/build/Options');
const { createFingerprintFromSourcesAsync } = require('@expo/fingerprint/build/hash/Hash');

test('Kotlin daemon sessions cannot change runtime but native plugin sources still do', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'moodpixels-fingerprint-'));
  try {
    fs.copyFileSync(path.join(__dirname, '../../fingerprint.config.js'), path.join(root, 'fingerprint.config.js'));
    const plugin = 'node_modules/expo-updates/expo-updates-gradle-plugin';
    const source = path.join(root, plugin, 'src', 'Plugin.kt');
    fs.mkdirSync(path.dirname(source), { recursive: true });
    fs.writeFileSync(source, 'native plugin source');
    const options = await normalizeOptionsAsync(root, { platforms: ['android'], silent: true });
    const hash = async () => (await createFingerprintFromSourcesAsync([
      { type: 'dir', filePath: plugin, reasons: ['expoAutolinkingAndroid'] },
    ], root, options)).hash;
    const clean = await hash();
    const sessions = path.join(root, plugin, '.kotlin', 'sessions');
    fs.mkdirSync(sessions, { recursive: true });
    fs.writeFileSync(path.join(sessions, 'kotlin-compiler-123.salive'), 'daemon state');
    assert.equal(await hash(), clean);
    fs.writeFileSync(path.join(sessions, 'kotlin-compiler-456.salive'), 'different daemon');
    assert.equal(await hash(), clean);
    fs.writeFileSync(source, 'changed native plugin source');
    assert.notEqual(await hash(), clean);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('masked-view manifest matches before/after Gradle but real manifest changes remain native', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'moodpixels-masked-view-'));
  try {
    fs.copyFileSync(path.join(__dirname, '../../fingerprint.config.js'), path.join(root, 'fingerprint.config.js'));
    const filePath = 'node_modules/@react-native-masked-view/masked-view/android/src/main/AndroidManifest.xml';
    const manifest = path.join(root, filePath);
    fs.mkdirSync(path.dirname(manifest), { recursive: true });
    const original = '<manifest package="org.reactnative.maskedview" xmlns:android="http://schemas.android.com/apk/res/android">\n</manifest>\n';
    const compiled = original.replace('package="org.reactnative.maskedview"', '');
    const options = await normalizeOptionsAsync(root, { platforms: ['android'], silent: true });
    const hash = async (contents) => {
      fs.writeFileSync(manifest, contents);
      return (await createFingerprintFromSourcesAsync([{ type: 'file', filePath, reasons: ['native'] }], root, options)).hash;
    };
    assert.equal(await hash(original), await hash(compiled));
    assert.notEqual(await hash(original), await hash(original.replace('</manifest>', '<uses-permission android:name="android.permission.CAMERA"/></manifest>')));
    assert.notEqual(await hash(original), await hash(original.replace('org.reactnative.maskedview', 'different.package')));
    // Even a stream chunk boundary inside the attribute must normalize safely.
    const source = { type: 'file', filePath };
    assert.equal(options.fileHookTransform(source, original.slice(0, 25), false), null);
    assert.equal(options.fileHookTransform(source, original.slice(25), false), null);
    assert.equal(options.fileHookTransform(source, null, true), compiled);
    const other = { type: 'file', filePath: 'android/app/src/main/AndroidManifest.xml' };
    assert.equal(options.fileHookTransform(other, original, false), original);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

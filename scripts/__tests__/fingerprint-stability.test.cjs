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

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { validateManifest } = require('../write-bundle-identity');
const env = { ANDROID_PACKAGE: 'com.walkingstatuesteam.moodpixels', ANDROID_VERSION_CODE: '42' };
const valid = { packageName: env.ANDROID_PACKAGE, versionCode: '42', targetSdk: '36' };
test('store manifest must match package and allocated version code and target API 36', () => {
  assert.doesNotThrow(() => validateManifest(valid, env));
  for (const change of [{ packageName: 'wrong.package' }, { versionCode: '41' }, { targetSdk: '35' }, { targetSdk: 'NaN' }]) {
    assert.throws(() => validateManifest({ ...valid, ...change }, env));
  }
});

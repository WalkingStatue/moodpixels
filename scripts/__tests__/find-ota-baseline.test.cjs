const assert = require('node:assert/strict');
const { test } = require('node:test');
const { findBaselineTag } = require('../find-ota-baseline');
const runtime = 'a'.repeat(40);
const binary = { isDraft: false, assets: [{ name: 'app-release.apk' }, { name: 'moodpixels-build-identity.json' }] };
const markerRelease = { isDraft: false, assets: [{ name: 'moodpixels-ota-completed.json' }] };
const marker = tag => ({ schemaVersion: 1, releaseTag: tag, channel: 'preview', baselineTag: 'v0.2.0-preview.21', runtime });
const candidate = 'v0.2.0-preview.24';
const find = (tags, releases, markers = {}, actualRuntime = runtime) => findBaselineTag('preview', tags.includes(candidate) ? tags : [candidate, ...tags], tag => releases[tag], candidate, tag => markers[tag], () => actualRuntime);

test('blocks missing proof instead of falling back to an older binary', () => {
  assert.throws(() => find(['v0.2.0-preview.23', 'v0.2.0-preview.21'], { 'v0.2.0-preview.23': { assets: [] }, 'v0.2.0-preview.21': binary }), /proof|ambiguous/i);
});

test('skips only the current candidate and bootstraps at the newest binary', () => {
  assert.equal(find([candidate, 'v0.2.0-preview.21', 'v0.2.0-preview.20'], { [candidate]: { assets: [] }, 'v0.2.0-preview.21': binary, 'v0.2.0-preview.20': { assets: [] } }), 'v0.2.0-preview.21');
});

test('rejects incomplete APK even when a marker exists', () => {
  assert.throws(() => find(['v0.2.0-preview.23', 'v0.2.0-preview.21'], { 'v0.2.0-preview.23': { assets: [{ name: 'app-release.apk' }, ...markerRelease.assets] }, 'v0.2.0-preview.21': binary }, { 'v0.2.0-preview.23': marker('v0.2.0-preview.23') }), /identity|incomplete/i);
  assert.throws(() => find(['v0.2.0-preview.23', 'v0.2.0-preview.21'], { 'v0.2.0-preview.23': { assets: [{ name: 'moodpixels-build-identity.json' }] }, 'v0.2.0-preview.21': binary }), /incomplete|APK/i);
});

test('validates a chain of completed OTA markers against the actual baseline and runtime', () => {
  const tags = ['v0.2.0-preview.23', 'v0.2.0-preview.22', 'v0.2.0-preview.21'];
  const releases = Object.fromEntries(tags.map(tag => [tag, tag.endsWith('.21') ? binary : markerRelease]));
  const markers = Object.fromEntries(tags.slice(0, 2).map(tag => [tag, marker(tag)]));
  assert.equal(find(tags, releases, markers), tags[2]);
  assert.throws(() => find(tags, releases, markers, 'b'.repeat(40)), /runtime/i);
  markers[tags[0]].baselineTag = 'v0.2.0-preview.20';
  assert.throws(() => find(tags, releases, markers), /baseline/i);
});

test('rejects missing release, draft, malformed marker and absent baseline', () => {
  assert.throws(() => find(['v0.2.0-preview.23', 'v0.2.0-preview.21'], { 'v0.2.0-preview.21': binary }), /release|proof|ambiguous/i);
  assert.throws(() => find(['v0.2.0-preview.23'], { 'v0.2.0-preview.23': { isDraft: true, assets: [] } }), /release|proof|ambiguous/i);
  assert.throws(() => find(['v0.2.0-preview.23', 'v0.2.0-preview.21'], { 'v0.2.0-preview.23': markerRelease, 'v0.2.0-preview.21': binary }, { 'v0.2.0-preview.23': {} }), /marker/i);
  assert.throws(() => find(['v0.2.0-preview.23'], { 'v0.2.0-preview.23': markerRelease }, { 'v0.2.0-preview.23': marker('v0.2.0-preview.23') }), /baseline/i);
  assert.throws(() => findBaselineTag('invalid', [], () => ({}), candidate));
});

test('rejects a candidate that is not the latest release on its channel', () => {
  assert.throws(() => findBaselineTag('preview', ['v0.2.0-preview.25', candidate, 'v0.2.0-preview.21'], () => binary, candidate, () => ({}), () => runtime), /latest|newest/i);
});

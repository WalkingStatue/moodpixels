#!/usr/bin/env node
// Do not cross an ambiguous release while searching for the latest native APK.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { matchesChannel } = require('./detect-change-type');
const MARKER = 'moodpixels-ota-completed.json';

function findBaselineTag(channel, tags, readRelease, candidate, readMarker, readRuntime) {
  if (!['preview', 'production'].includes(channel)) throw new Error('Unknown release channel.');
  if (!candidate || !tags.includes(candidate) || !matchesChannel(candidate, channel)) throw new Error('Current candidate tag missing from channel history.');
  if (tags.find(tag => matchesChannel(tag, channel)) !== candidate) throw new Error('Current candidate is not the newest channel release.');
  const markers = [];
  for (const tag of tags.filter(value => matchesChannel(value, channel))) {
    if (tag === candidate) continue; // semantic-release creates this before delivery.
    const release = readRelease(tag);
    if (!release || release.isDraft || !Array.isArray(release.assets)) throw new Error(`Release ${tag} is missing or unpublished; ambiguous delivery history.`);
    const assets = new Set(release.assets.map(asset => asset.name));
    const apk = assets.has('app-release.apk');
    const identity = assets.has('moodpixels-build-identity.json');
    if (apk !== identity) throw new Error(`Incomplete APK/identity on ${tag}; refusing an older baseline.`);
    if (apk) {
      if (markers.length) {
        const runtime = readRuntime(tag);
        for (const marker of markers) {
          if (marker.baselineTag !== tag) throw new Error(`OTA marker baseline does not match ${tag}.`);
          if (marker.runtime !== runtime) throw new Error(`OTA marker runtime does not match APK ${tag}.`);
        }
      }
      return tag;
    }
    if (!assets.has(MARKER)) throw new Error(`Release ${tag} has no APK or completed OTA proof; ambiguous delivery history.`);
    const marker = readMarker(tag);
    if (!marker || marker.schemaVersion !== 1 || marker.releaseTag !== tag || marker.channel !== channel || typeof marker.baselineTag !== 'string' || !matchesChannel(marker.baselineTag, channel) || !/^[a-f0-9]{40}$/.test(marker.runtime)) {
      throw new Error(`Invalid completed OTA marker on ${tag}.`);
    }
    markers.push(marker);
  }
  throw new Error(`No delivered ${channel} APK baseline found; a new Android build is required.`);
}

function main() {
  const [channel, candidate] = process.argv.slice(2);
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Invalid GITHUB_REPOSITORY.');
  const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  const tags = run('git', ['tag', '--merged', 'HEAD', '--sort=-version:refname']).split('\n').filter(Boolean);
  const readRelease = tag => JSON.parse(run('gh', ['release', 'view', tag, '--repo', repo, '--json', 'isDraft,assets']));
  const readMarker = tag => JSON.parse(run('gh', ['release', 'download', tag, '--repo', repo, '--pattern', MARKER, '--output', '-']));
  const readRuntime = tag => {
    const dir = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'ota-baseline-'));
    try {
      run('gh', ['release', 'download', tag, '--repo', repo, '--dir', dir, '--pattern', 'app-release.apk', '--pattern', 'moodpixels-build-identity.json']);
      return run(process.execPath, [path.join(__dirname, 'ota-runtime-guard.js'), 'baseline', path.join(dir, 'app-release.apk'), path.join(dir, 'moodpixels-build-identity.json'), channel]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  };
  console.log(findBaselineTag(channel, tags, readRelease, candidate, readMarker, readRuntime));
}

if (require.main === module) main();
module.exports = { findBaselineTag };

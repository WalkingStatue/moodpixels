#!/usr/bin/env node
/** Conservative classifier: compare ancestor releases on the same channel. */
const { execFileSync } = require('child_process');
const fs = require('fs');

function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    // Expo's resolved lockfile exceeds the default 1 MiB stdout buffer.
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function matchesChannel(tag, channel) {
  return channel === 'preview'
    ? /^v\d+\.\d+\.\d+-preview\.\d+$/.test(tag)
    : channel === 'production' && /^v\d+\.\d+\.\d+$/.test(tag);
}

function releaseRange(channel, ref, runGit = git) {
  if (!['preview', 'production'].includes(channel)) throw new Error('Unknown release channel');
  const head = runGit(['rev-parse', '--verify', `${ref}^{commit}`]);
  const tags = runGit(['tag', '--merged', head, '--sort=-version:refname']).split('\n')
    .filter((tag) => matchesChannel(tag, channel));
  const index = tags.findIndex((tag) => runGit(['rev-parse', `${tag}^{commit}`]) === head);
  if (index < 0) throw new Error('Released commit has no matching channel tag');
  for (const tag of tags.slice(index + 1)) {
    const base = runGit(['rev-parse', `${tag}^{commit}`]);
    if (base !== head) return { base, head, current: tags[index], previous: tag };
  }
  throw new Error('First release on this channel requires a native build');
}

function classifyFiles(files, readJson) {
  const reasons = [];
  for (const file of files) {
    if (file === 'package-lock.json') {
      const stripReleaseVersion = (lock) => {
        const copy = structuredClone(lock);
        delete copy.version;
        if (copy.packages && copy.packages['']) delete copy.packages[''].version;
        return copy;
      };
      if (JSON.stringify(stripReleaseVersion(readJson('base', file))) !== JSON.stringify(stripReleaseVersion(readJson('head', file)))) {
        reasons.push('Dependency lockfile changed');
      }
    } else if (/^(android|ios|assets)\//.test(file)
      || /^app\.config\.(js|ts|mjs|cjs)$/.test(file)
      || file === 'fingerprint.config.js'
      || ['.gitattributes', '.gitignore', '.fingerprintignore'].includes(file)
      || /^(yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|eas\.json)$/.test(file)
      || /^(metro|babel)\.config\./.test(file)
      || /^\.github\/workflows\/android-/.test(file)
      || /^scripts\/(configure-android-signing\.js|android-ci\.init\.gradle)$/.test(file)) {
      reasons.push(`Native configuration, dependency resolution or bundled asset: ${file}`);
    } else if (file === 'app.json') {
      const before = { ...readJson('base', file).expo };
      const after = { ...readJson('head', file).expo };
      delete before.version;
      delete after.version;
      if (JSON.stringify(before) !== JSON.stringify(after)) reasons.push('Expo configuration changed');
    } else if (file === 'package.json') {
      const before = readJson('base', file);
      const after = readJson('head', file);
      // Installed node_modules do not establish historical native compatibility.
      for (const key of ['dependencies', 'devDependencies', 'overrides', 'resolutions', 'babel']) {
        if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) reasons.push(`package.json ${key} changed`);
      }
    }
  }
  return reasons;
}

function requestsPreviewApk(channel, range, runGit = git) {
  return channel === 'preview' && runGit([
    'log', '--format=%(trailers:key=Preview-APK,valueonly)', `${range.base}..${range.head}`,
  ]).split(/\r?\n/).some((value) => value.trim() === 'true');
}

function main() {
  let reasons;
  let previewApk = false;
  try {
    const channel = process.env.RELEASE_CHANNEL || (process.env.GITHUB_REF_NAME === 'main' ? 'production' : 'preview');
    const range = releaseRange(channel, process.env.RELEASE_REF || 'HEAD');
    console.log(`Detecting changes: ${range.previous} -> ${range.current}`);
    const files = git(['diff', '--name-only', range.base, range.head]).split('\n').filter(Boolean);
    reasons = classifyFiles(files, (side, file) => JSON.parse(git(['show', `${range[side]}:${file}`])));
    previewApk = requestsPreviewApk(channel, range);
  } catch (error) {
    reasons = [`Could not safely classify release: ${error.message}`];
  }
  const isNative = reasons.length > 0;
  const buildApk = isNative || previewApk;
  if (isNative) console.log('NATIVE changes detected - new build required');
  else if (!buildApk) console.log('JS-only release eligible for OTA');
  if (previewApk) console.log('Preview-APK trailer requests a signed APK for Firebase testers');
  reasons.forEach((reason) => console.log(`  ${reason}`));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `is_native=${isNative}\nbuild_apk=${buildApk}\n`);
}

if (require.main === module) main();
module.exports = { matchesChannel, releaseRange, classifyFiles, requestsPreviewApk };

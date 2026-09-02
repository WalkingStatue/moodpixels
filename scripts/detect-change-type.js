#!/usr/bin/env node
/**
 * detect-change-type.js
 *
 * Determines whether the changes since the last Git tag affect native code (requiring a new build)
 * or only JS/assets (allowing an OTA update via EAS Update).
 */

const { execSync } = require('child_process');
const fs = require('fs');

function runGitCommand(command) {
  try {
    return execSync(command, { stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
  } catch (e) {
    return null;
  }
}

let headRef = 'HEAD';
// Check for uncommitted changes first (useful for manual dry run)
const uncommitted = runGitCommand('git status --porcelain');
if (uncommitted) {
    headRef = '';
}

// 1. Get the last tag. If no tag exists, default to the first commit.
let lastTag = runGitCommand('git describe --tags --abbrev=0');
if (!lastTag) {
  console.log('No previous tags found. Assuming all files are changed.');
  lastTag = runGitCommand('git rev-list --max-parents=0 HEAD');
}

console.log(`Detecting changes since: ${lastTag}`);

// 2. Get list of changed files
// In Github Actions this runs BEFORE semantic release, so we diff lastTag against HEAD (or uncommitted tree).
const changedFilesStr = runGitCommand(`git diff --name-only ${lastTag} ${headRef}`);
if (!changedFilesStr) {
  console.log('No files changed.');
  process.exit(0);
}
const changedFiles = changedFilesStr.split('\n').filter(Boolean);

let isNative = false;
let nativeReasons = [];

for (const file of changedFiles) {
  if (file.startsWith('ios/') || file.startsWith('android/')) {
    isNative = true;
    nativeReasons.push(`Modified native folder file: ${file}`);
    continue;
  }

  if (file === 'app.json') {
    isNative = true;
    nativeReasons.push(`Modified app.json (user commit)`);
    continue;
  }

  if (file === 'package.json' || file === 'package-lock.json' || file === 'yarn.lock' || file === 'pnpm-lock.yaml') {
    isNative = true;
    nativeReasons.push(`Modified dependency file: ${file}`);
    continue;
  }
}

if (isNative) {
  console.log('NATIVE_CHANGES_DETECTED=true');
  console.log('Reasons:');
  nativeReasons.forEach(r => console.log(` - ${r}`));
} else {
  console.log('NATIVE_CHANGES_DETECTED=false');
  console.log('Only JS/Asset changes detected. Eligible for OTA update.');
}

if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `is_native=${isNative ? 'true' : 'false'}\n`);
}

#!/usr/bin/env node
/**
 * release-manual.js — Manual release helper
 *
 * Usage:
 *   npm run release:check      — dry-run: shows version bump + native/JS classification
 *   npm run release:preview    — full release targeting preview channel/profile
 *   npm run release:production — full release targeting production channel/profile
 *
 * WHAT TRIGGERS A NEW BUILD vs OTA UPDATE:
 *   - Native-affecting changes (app.json plugins/ios/android, native deps) → GitHub Actions APK build
 *   - JS/asset-only changes → EAS Update (OTA, no reinstall)
 *
 * NOTE: This script uses Node's child_process for all commands, avoiding bash-only
 * syntax (like $(...)) so it works on Windows, macOS, and Linux.
 */

const { execSync } = require('child_process');

const args = process.argv.slice(2);
const command = args[0] || 'check';

function runCmd(cmd) {
  console.log(`> ${cmd}`);
  try {
    execSync(cmd, { stdio: 'inherit' });
  } catch (e) {
    console.error(`Command failed: ${cmd}`);
    process.exit(1);
  }
}

function getBranch() {
  return execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf-8' }).trim();
}

function getChangeType() {
  const result = execSync('node scripts/detect-change-type.js', {
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  console.log(result);
  return result.includes('NATIVE changes detected');
}

if (command === 'check') {
  console.log('=== Dry Run: Native vs JS Detection ===');
  const isNative = getChangeType();
  console.log(`\nResult: ${isNative ? '🔧 Native (would trigger build)' : '📦 JS-only (would trigger OTA update)'}`);

  console.log('\n=== Dry Run: Semantic Release ===');
  const branch = getBranch();
  runCmd(`npx semantic-release --dry-run --branches ${branch}`);

} else if (command === 'preview' || command === 'production') {
  console.error('Manual releases are disabled. Merge through the environment PR flow so GitHub Actions builds the exact released commit.');
  process.exit(1);

} else {
  console.error("Unknown command. Use 'check', 'preview', or 'production'.");
  process.exit(1);
}

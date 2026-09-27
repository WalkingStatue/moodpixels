#!/usr/bin/env node
/**
 * detect-change-type.js — Native vs JS/asset change classifier
 *
 * WHEN IS A NEW BUILD REQUIRED (native-affecting)?
 *   - Changes to app.json fields: plugins, ios, android, runtimeVersion, updates
 *   - New/changed dependencies in package.json that contain native code
 *     (heuristic: node_modules/<pkg>/android or ios directory exists)
 *   - Any file under ios/ or android/ directories
 *
 * WHEN IS AN OTA UPDATE SUFFICIENT (JS-only)?
 *   - All other changes: .ts, .tsx, .js, .jsx, styles, images/fonts,
 *     JSON content files, config changes that don't affect native layer
 *
 * This script is designed to run AFTER semantic-release in CI, so it diffs
 * between the two most recent tags (previous release vs new release). It
 * intentionally ignores version-bump artifacts that semantic-release creates
 * (version field in package.json/app.json, CHANGELOG.md).
 *
 * Outputs is_native=true|false to $GITHUB_OUTPUT when running in CI.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function git(command) {
  try {
    return execSync(command, { stdio: ['pipe', 'pipe', 'ignore'], encoding: 'utf-8' }).trim();
  } catch {
    return null;
  }
}

// ── Determine diff range ──────────────────────────────────────────────
// Get the two most recent tags so we diff previous-release → new-release.
// If fewer than 2 tags exist, fall back to diffing from the root commit.
const allTags = git('git tag --sort=-version:refname');
const tags = allTags ? allTags.split('\n').filter(Boolean) : [];

let baseRef, headRef;
if (tags.length >= 2) {
  baseRef = tags[1]; // previous release
  headRef = tags[0]; // current release
} else if (tags.length === 1) {
  baseRef = git('git rev-list --max-parents=0 HEAD'); // first commit
  headRef = tags[0];
} else {
  // No tags at all — diff entire history (first release scenario)
  baseRef = git('git rev-list --max-parents=0 HEAD');
  headRef = 'HEAD';
}

console.log(`Detecting changes: ${baseRef} → ${headRef}`);

// A classifier without a trustworthy comparison point must never approve an
// OTA. This also catches shallow/manual runs before they can mislead a release.
if (!baseRef || !headRef) {
  console.log('Unable to determine a complete release diff; requiring a native build.');
  writeOutput(true, ['Could not determine release diff range']);
  process.exit(0);
}

// ── Get changed files ─────────────────────────────────────────────────
const changedFilesStr = git(`git diff --name-only ${baseRef} ${headRef}`);
if (!changedFilesStr) {
  console.log('No files changed between tags.');
  writeOutput(false, []);
  process.exit(0);
}
const changedFiles = changedFilesStr.split('\n').filter(Boolean);

// ── Files always ignored (semantic-release artifacts) ─────────────────
const ALWAYS_IGNORE = new Set(['CHANGELOG.md']);

// ── Native-affecting app.json keys ────────────────────────────────────
const NATIVE_APP_JSON_KEYS = [
  'name', 'slug', 'orientation', 'icon', 'scheme', 'userInterfaceStyle',
  'plugins', 'ios', 'android', 'runtimeVersion', 'updates', 'assetBundlePatterns',
];

const NATIVE_ASSET_RE = /^(assets\/images\/(?:icon|icon-dark|splash-icon|android-icon-)|assets\/fonts\/)/;

let isNative = false;
const nativeReasons = [];

for (const file of changedFiles) {
  if (ALWAYS_IGNORE.has(file)) continue;

  // 1. Native platform directories
  if (file.startsWith('ios/') || file.startsWith('android/')) {
    isNative = true;
    nativeReasons.push(`Native platform file: ${file}`);
    continue;
  }

  // 2. Dynamic app config can change generated Android manifest values, including
  // the EAS Update channel embedded in GitHub-built APKs.
  if (file === 'app.config.js' || file === 'app.config.ts') {
    isNative = true;
    nativeReasons.push(`Native app configuration: ${file}`);
    continue;
  }

  if (file === '.github/workflows/android-build.yml' ||
      file === 'scripts/android-ci.init.gradle' ||
      file === 'scripts/configure-android-signing.js') {
    isNative = true;
    nativeReasons.push(`Android build configuration: ${file}`);
    continue;
  }

  // 3. app.json — only native if specific keys changed (not just version bump)
  if (file === 'app.json') {
    const nativeKeyChanges = checkAppJsonNativeChanges(baseRef, headRef);
    if (nativeKeyChanges.length > 0) {
      isNative = true;
      nativeReasons.push(...nativeKeyChanges);
    }
    continue;
  }

  // 4. package.json — check if dependencies (not just version) changed
  if (file === 'package.json') {
    const depChanges = checkPackageJsonDependencyChanges(baseRef, headRef);
    if (depChanges.length > 0) {
      isNative = true;
      nativeReasons.push(...depChanges);
    }
    continue;
  }

  // 5. Referenced app icons, splash images, and bundled fonts are compiled
  // into the native app. Treat unknown assets as OTA-safe, but never these.
  if (NATIVE_ASSET_RE.test(file)) {
    isNative = true;
    nativeReasons.push(`Native app asset: ${file}`);
    continue;
  }

  // 6. A lockfile-only change has no reliable native-code classification in
  // CI (node_modules may not match the two release refs). Fail closed: a
  // binary is safer than delivering a potentially incompatible OTA.
  if (file === 'package-lock.json' || file === 'yarn.lock' || file === 'pnpm-lock.yaml') {
    isNative = true;
    nativeReasons.push(`Dependency lockfile changed: ${file}`);
    continue;
  }
}

// ── Output ────────────────────────────────────────────────────────────
if (isNative) {
  console.log('\n🔧 NATIVE changes detected — new build required');
  console.log('Reasons:');
  nativeReasons.forEach(r => console.log(`  → ${r}`));
} else {
  console.log('\n📦 JS/asset-only changes — OTA update eligible');
}

writeOutput(isNative, nativeReasons);

// ── Helpers ───────────────────────────────────────────────────────────

function writeOutput(isNative, reasons) {
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `is_native=${isNative ? 'true' : 'false'}\n`);
  }
  // Also set exit code for manual usage: 0 = JS-only, 2 = native
  // (exit 0 in both cases for CI — the output variable is what matters)
}

/**
 * Parse the actual content diff of app.json between two refs and check
 * if any native-affecting keys changed (not just the version field).
 */
function checkAppJsonNativeChanges(base, head) {
  const reasons = [];
  try {
    const oldContent = git(`git show ${base}:app.json`);
    const newContent = git(`git show ${head}:app.json`);
    if (!oldContent || !newContent) {
      // File was added or deleted — treat as native
      reasons.push('app.json was added or removed');
      return reasons;
    }

    const oldExpo = JSON.parse(oldContent).expo || {};
    const newExpo = JSON.parse(newContent).expo || {};

    for (const key of NATIVE_APP_JSON_KEYS) {
      const oldVal = JSON.stringify(oldExpo[key]);
      const newVal = JSON.stringify(newExpo[key]);
      if (oldVal !== newVal) {
        reasons.push(`app.json: expo.${key} changed`);
      }
    }
  } catch (e) {
    // If parsing fails, be safe and flag as native
    reasons.push(`app.json: could not parse diff (${e.message})`);
  }
  return reasons;
}

/**
 * Compare dependencies in package.json between two refs.
 * For each added/changed dependency, check if it contains native code
 * by probing for android/ or ios/ directories in node_modules.
 */
function checkPackageJsonDependencyChanges(base, head) {
  const reasons = [];
  try {
    const oldContent = git(`git show ${base}:package.json`);
    const newContent = git(`git show ${head}:package.json`);
    if (!oldContent || !newContent) {
      reasons.push('package.json was added or removed');
      return reasons;
    }

    const oldPkg = JSON.parse(oldContent);
    const newPkg = JSON.parse(newContent);

    const oldDeps = oldPkg.dependencies || {};
    const newDeps = newPkg.dependencies || {};

    // Find added or changed dependencies (not devDependencies — those are JS-only)
    const changedDeps = [];
    for (const [name, version] of Object.entries(newDeps)) {
      if (!oldDeps[name] || oldDeps[name] !== version) {
        changedDeps.push(name);
      }
    }
    // Also check removed deps (removing a native dep can affect the build)
    for (const name of Object.keys(oldDeps)) {
      if (!newDeps[name]) {
        changedDeps.push(name);
      }
    }

    if (changedDeps.length === 0) return reasons;

    // For each changed dep, check if it has native code. If the dependency is
    // absent from node_modules, fail closed rather than declaring an OTA safe.
    for (const dep of changedDeps) {
      const nativeStatus = hasNativeCode(dep);
      if (nativeStatus !== false) {
        reasons.push(nativeStatus === true
          ? `Dependency with native code changed: ${dep}`
          : `Could not classify dependency safely: ${dep}`);
      }
    }
  } catch (e) {
    reasons.push(`package.json: could not parse diff (${e.message})`);
  }
  return reasons;
}

/**
 * Heuristic: check if a package contains native code by looking for
 * android/ or ios/ directories in its node_modules folder.
 */
function hasNativeCode(packageName) {
  const pkgPath = path.join(process.cwd(), 'node_modules', packageName);
  try {
    const androidExists = fs.existsSync(path.join(pkgPath, 'android'));
    const iosExists = fs.existsSync(path.join(pkgPath, 'ios'));
    if (!fs.existsSync(pkgPath)) return 'unknown';
    return androidExists || iosExists;
  } catch {
    return 'unknown';
  }
}

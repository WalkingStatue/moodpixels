#!/usr/bin/env node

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

function getChangeType() {
  const result = execSync('node scripts/detect-change-type.js', { stdio: 'pipe' }).toString();
  console.log(result);
  const isNative = result.includes('NATIVE_CHANGES_DETECTED=true');
  return isNative;
}

if (command === 'check') {
  console.log("=== Dry Run: Native vs JS Detection ===");
  getChangeType();
  console.log("=== Dry Run: Semantic Release ===");
  runCmd('npx semantic-release --dry-run --branches $(git rev-parse --abbrev-ref HEAD)');
} else if (command === 'preview' || command === 'production') {
  console.log(`=== Release: ${command} ===`);
  const isNative = getChangeType();
  runCmd('npx semantic-release --branches $(git rev-parse --abbrev-ref HEAD)');

  const buildWorkflow = command === 'preview' ? 'build-preview.yml' : 'deploy-production.yml';
  const updateWorkflow = command === 'preview' ? 'update-preview.yml' : 'update-production.yml';

  if (isNative) {
    console.log(`Native changes detected. Triggering build workflow: ${buildWorkflow}`);
    runCmd(`eas workflow:run ${buildWorkflow}`);
  } else {
    console.log(`Only JS/asset changes detected. Triggering update workflow: ${updateWorkflow}`);
    runCmd(`eas workflow:run ${updateWorkflow}`);
  }
} else {
  console.error("Unknown command. Use 'check', 'preview', or 'production'.");
  process.exit(1);
}

const fs = require('fs');
const path = require('path');

const version = process.argv[2];

if (!version) {
  console.error('No version provided!');
  process.exit(1);
}

const appJsonPath = path.resolve(__dirname, '../app.json');
const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));

appJson.expo.version = version;
fs.writeFileSync(appJsonPath, JSON.stringify(appJson, null, 2) + '\n');
console.log(`Bumped app.json expo.version to ${version}`);

const packageJsonPath = path.resolve(__dirname, '../package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
packageJson.version = version;
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');
console.log(`Bumped package.json version to ${version}`);

// npm ci does not update root package metadata. Keep it in the release commit.
const packageLockPath = path.resolve(__dirname, '../package-lock.json');
const packageLock = JSON.parse(fs.readFileSync(packageLockPath, 'utf8'));
packageLock.version = version;
packageLock.packages[''].version = version;
fs.writeFileSync(packageLockPath, JSON.stringify(packageLock, null, 2) + '\n');
console.log(`Bumped package-lock.json root versions to ${version}`);

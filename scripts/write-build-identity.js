#!/usr/bin/env node
/*
 * Writes the non-secret identity record that travels with every distributable
 * APK. It also makes a wrong package, version code, or signing certificate a
 * hard CI failure before Firebase or GitHub can publish the file.
 */
const { execFileSync } = require('child_process');
const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');

const [apkPath, outputPath] = process.argv.slice(2);
if (!apkPath || !outputPath) throw new Error('Usage: write-build-identity.js <apk> <output>');

const required = ['ANDROID_PACKAGE', 'ANDROID_VERSION_CODE', 'APP_UPDATE_CHANNEL', 'GITHUB_SHA', 'ANDROID_SIGNING_CERT_SHA256'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

function androidTool(name) {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) throw new Error('ANDROID_HOME is required to inspect the APK.');
  const root = path.join(sdk, 'build-tools');
  const versions = fs.readdirSync(root).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const tool = path.join(root, versions.at(-1), `${name}${process.platform === 'win32' ? '.exe' : ''}`);
  if (!fs.existsSync(tool)) throw new Error(`Could not find ${name} in Android build-tools.`);
  return tool;
}

const normalizeFingerprint = (value) => value.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
const aapt = execFileSync(androidTool('aapt'), ['dump', 'badging', apkPath], { encoding: 'utf8' });
const packageMatch = aapt.match(/package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/);
if (!packageMatch) throw new Error('Could not read APK package metadata.');
const [, packageName, versionCode, versionName] = packageMatch;
if (packageName !== process.env.ANDROID_PACKAGE) throw new Error(`APK package mismatch: expected ${process.env.ANDROID_PACKAGE}, got ${packageName}`);
if (versionCode !== process.env.ANDROID_VERSION_CODE) throw new Error(`APK versionCode mismatch: expected ${process.env.ANDROID_VERSION_CODE}, got ${versionCode}`);

const signerOutput = execFileSync(androidTool('apksigner'), ['verify', '--print-certs', apkPath], { encoding: 'utf8' });
const signerMatch = signerOutput.match(/certificate SHA-256 digest:\s*([^\r\n]+)/i);
if (!signerMatch) throw new Error('Could not read APK signing certificate.');
const signerSha256 = normalizeFingerprint(signerMatch[1]);
if (signerSha256 !== normalizeFingerprint(process.env.ANDROID_SIGNING_CERT_SHA256)) {
  throw new Error('APK signer does not match ANDROID_SIGNING_CERT_SHA256. Refusing distribution.');
}

const sha256 = createHash('sha256').update(fs.readFileSync(apkPath)).digest('hex');
const identity = {
  schemaVersion: 1,
  packageName,
  versionName,
  versionCode: Number(versionCode),
  channel: process.env.APP_UPDATE_CHANNEL,
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  signerSha256,
  apkSha256: sha256,
};
fs.writeFileSync(outputPath, `${JSON.stringify(identity, null, 2)}\n`);
console.log(`Build identity written to ${outputPath}`);

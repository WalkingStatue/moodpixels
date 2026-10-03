#!/usr/bin/env node
const { execFileSync } = require('child_process');
const { createHash } = require('crypto');
const fs = require('fs');

function validateManifest({ packageName, versionCode, targetSdk }, env) {
  if (packageName !== env.ANDROID_PACKAGE) throw new Error('AAB package mismatch');
  if (versionCode !== env.ANDROID_VERSION_CODE) throw new Error('AAB versionCode mismatch');
  if (!Number.isInteger(Number(targetSdk)) || Number(targetSdk) < 36) throw new Error('AAB must target Android API 36 or newer');
}

function main() {
  const [bundle, tool, output] = process.argv.slice(2);
  if (!bundle || !tool || !output) throw new Error('Usage: write-bundle-identity.js <aab> <bundletool.jar> <output>');
  const env = process.env;
  for (const key of ['ANDROID_PACKAGE', 'ANDROID_VERSION_CODE', 'APP_UPDATE_CHANNEL', 'ANDROID_SIGNING_CERT_SHA256']) {
    if (!env[key]) throw new Error(`Missing ${key}`);
  }
  const run = (command, args) => execFileSync(command, args, { encoding: 'utf8' }).trim();
  run('java', ['-jar', tool, 'validate', `--bundle=${bundle}`]);
  const field = (xpath) => run('java', ['-jar', tool, 'dump', 'manifest', `--bundle=${bundle}`, `--xpath=${xpath}`]);
  const manifest = {
    packageName: field('/manifest/@package'),
    versionCode: field('/manifest/@android:versionCode'),
    targetSdk: field('/manifest/uses-sdk/@android:targetSdkVersion'),
  };
  validateManifest(manifest, env);
  const signatureCheck = run('jarsigner', ['-J-Duser.language=en', '-verify', bundle]);
  if (!/jar verified\./i.test(signatureCheck) || /unsigned entries/i.test(signatureCheck)) {
    throw new Error('AAB signature did not cover the complete bundle');
  }
  const certificate = run('keytool', ['-J-Duser.language=en', '-printcert', '-jarfile', bundle]);
  const signer = certificate.match(/SHA256:\s*([A-Fa-f0-9:]+)/)?.[1];
  const normalize = (value) => value.replace(/[^a-f0-9]/gi, '').toUpperCase();
  if (!signer || normalize(signer) !== normalize(env.ANDROID_SIGNING_CERT_SHA256)) throw new Error('AAB signing certificate mismatch');
  const identity = {
    schemaVersion: 1,
    ...manifest,
    versionCode: Number(manifest.versionCode),
    targetSdk: Number(manifest.targetSdk),
    versionName: field('/manifest/@android:versionName'),
    commit: run('git', ['rev-parse', 'HEAD']),
    channel: env.APP_UPDATE_CHANNEL,
    uploadSignerSha256: normalize(signer),
    aabSha256: createHash('sha256').update(fs.readFileSync(bundle)).digest('hex'),
  };
  fs.writeFileSync(output, `${JSON.stringify(identity, null, 2)}\n`);
}

if (require.main === module) main();
module.exports = { validateManifest };

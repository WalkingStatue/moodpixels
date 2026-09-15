#!/usr/bin/env node
// Adds a release signing block to CNG-generated Android Gradle config on CI.
// Values remain in runner environment variables and are never written to disk.
const fs = require('fs');
const path = require('path');

const required = [
  'ANDROID_KEYSTORE_PATH',
  'ANDROID_KEYSTORE_PASSWORD',
  'ANDROID_KEY_ALIAS',
  'ANDROID_KEY_PASSWORD',
];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
}

const buildGradlePath = process.env.ANDROID_BUILD_GRADLE_PATH
  ? path.resolve(process.env.ANDROID_BUILD_GRADLE_PATH)
  : path.resolve(__dirname, '../android/app/build.gradle');
let buildGradle = fs.readFileSync(buildGradlePath, 'utf8');

function closingBrace(source, openingBrace) {
  let depth = 0;
  for (let index = openingBrace; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  throw new Error('Unbalanced Gradle block.');
}

const signingStart = buildGradle.indexOf('    signingConfigs {');
if (signingStart < 0) throw new Error('Could not find signingConfigs in android/app/build.gradle.');
const signingOpen = buildGradle.indexOf('{', signingStart);
const signingClose = closingBrace(buildGradle, signingOpen);
const signingBlock = buildGradle.slice(signingStart, signingClose + 1);
if (!/\n\s{8}release\s*\{/.test(signingBlock)) {
  const releaseConfig = `
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
`;
  buildGradle = `${buildGradle.slice(0, signingClose)}${releaseConfig}${buildGradle.slice(signingClose)}`;
}

const buildTypesStart = buildGradle.indexOf('    buildTypes {');
if (buildTypesStart < 0) throw new Error('Could not find buildTypes in android/app/build.gradle.');
const releaseStart = buildGradle.indexOf('        release {', buildTypesStart);
if (releaseStart < 0) throw new Error('Could not find release build type in android/app/build.gradle.');
const releaseOpen = buildGradle.indexOf('{', releaseStart);
const releaseClose = closingBrace(buildGradle, releaseOpen);
const releaseBlock = buildGradle.slice(releaseStart, releaseClose + 1);
if (!releaseBlock.includes('signingConfig signingConfigs.release')) {
  const updatedReleaseBlock = releaseBlock.replace(
    'signingConfig signingConfigs.debug',
    'signingConfig signingConfigs.release',
  );
  if (updatedReleaseBlock === releaseBlock) {
    throw new Error('Could not replace the generated debug signing configuration.');
  }
  buildGradle = `${buildGradle.slice(0, releaseStart)}${updatedReleaseBlock}${buildGradle.slice(releaseClose + 1)}`;
}

fs.writeFileSync(buildGradlePath, buildGradle);
console.log('Configured Android release signing from CI environment variables.');

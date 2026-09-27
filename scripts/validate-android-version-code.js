#!/usr/bin/env node
const base = Number(process.env.ANDROID_VERSION_CODE_BASE);
const run = Number(process.env.GITHUB_RUN_NUMBER);
if (!Number.isSafeInteger(base) || base < 1) throw new Error('ANDROID_VERSION_CODE_BASE must be a positive integer repository variable.');
if (!Number.isSafeInteger(run) || run < 1) throw new Error('GITHUB_RUN_NUMBER must be a positive integer.');
const versionCode = base + run;
if (versionCode > 2_100_000_000) throw new Error('Calculated Android versionCode exceeds Android limits.');
process.stdout.write(String(versionCode));

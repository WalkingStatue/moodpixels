const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateRecovery } = require('../recover-partial-release');

const sha = 'a'.repeat(40);
const valid = { branch: 'preview', version: '0.2.0-preview.19', head: sha, localTag: sha, remoteTag: sha, remoteBranch: sha, channels: ['preview'] };

test('accepts only the matching preview release and channel', () => {
  assert.doesNotThrow(() => validateRecovery(valid));
  for (const change of [
    { branch: 'dev' }, { version: '0.2.0' }, { localTag: 'b'.repeat(40) },
    { remoteTag: '' }, { remoteBranch: 'b'.repeat(40) }, { channels: [null] },
  ]) assert.throws(() => validateRecovery({ ...valid, ...change }));
});

test('accepts production only with a production version and default channel', () => {
  assert.doesNotThrow(() => validateRecovery({ ...valid, branch: 'main', version: '1.0.0', channels: [null] }));
  assert.throws(() => validateRecovery({ ...valid, branch: 'main', version: '1.0.0', channels: ['preview'] }));
});

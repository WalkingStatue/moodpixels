const assert = require('node:assert/strict');
const { test } = require('node:test');
const { syncRelease } = require('../sync-release-to-dev');

const head = 'b'.repeat(40);
const release = 'a'.repeat(40);
const branch = 'feature/release-sync-v0.2.0-preview.4';
const env = {
  GITHUB_REPOSITORY: 'owner/repo',
  RELEASE_BRANCH: 'preview',
  RELEASE_VERSION: '0.2.0-preview.4',
};
const green = {
  __typename: 'CheckRun', name: 'Typecheck & unit tests',
  status: 'COMPLETED', conclusion: 'SUCCESS',
};
const validPr = {
  number: 42, url: 'https://github.com/owner/repo/pull/42',
  state: 'OPEN', isDraft: false, isCrossRepository: false,
  baseRefName: 'dev', headRefName: branch, headRefOid: head,
  mergeable: 'MERGEABLE', mergeStateStatus: 'CLEAN', reviewDecision: '',
  statusCheckRollup: [green],
};

function fixture(options = {}) {
  const calls = [];
  const messages = [];
  const exec = (command, args, settings = {}) => {
    calls.push({ command, args, settings });
    if (command === 'git') {
      switch (args[0]) {
        case 'fetch': return '';
        case 'tag': return `v${options.latestVersion || env.RELEASE_VERSION}`;
        case 'rev-parse': return release;
        case 'merge-base': {
          if (options.gitError) throw Object.assign(new Error('fetch/reference error'), { status: 128 });
          const isDev = args[3] === 'origin/dev';
          if ((isDev && !options.synced) || (!isDev && options.wrongSource)) {
            throw Object.assign(new Error('not an ancestor'), { status: 1 });
          }
          return '';
        }
        case 'show': return '2026-09-05T15:49:50Z';
        case 'commit-tree': return head;
        case 'ls-remote': return options.remote === false ? '' : `${options.remote || head}\trefs/heads/${branch}`;
        case 'push': return '';
        default: throw new Error(`Unexpected git command: ${args}`);
      }
    }
    assert.equal(command, 'gh');
    assert.deepEqual(args.slice(-2), ['--repo', 'owner/repo']);
    switch (args[1]) {
      case 'list': return JSON.stringify(options.prs || (options.newPr ? [] : [{ number: 42 }]));
      case 'view': return JSON.stringify({ ...validPr, ...options.pr });
      case 'create': return validPr.url;
      case 'checks': return '';
      case 'merge': return '';
      default: throw new Error(`Unexpected gh command: ${args}`);
    }
  };
  return {
    calls, messages,
    run: () => syncRelease({ env: { ...env, ...options.env }, exec, report: message => messages.push(message) }),
    writes: () => calls.filter(call => ['push', 'create', 'merge'].includes(call.args[call.command === 'git' ? 0 : 1])),
  };
}

test('creates a pinned feature PR, sends body on stdin, and merges a green exact head', () => {
  const f = fixture({ newPr: true, remote: false });
  f.run();
  const commit = f.calls.find(call => call.args[0] === 'commit-tree');
  assert.deepEqual(commit.args, ['commit-tree', `${release}^{tree}`, '-p', release]);
  assert.equal(commit.settings.env.GIT_AUTHOR_DATE, commit.settings.env.GIT_COMMITTER_DATE);
  assert.doesNotMatch(commit.settings.input, /\[skip ci\]/);
  const writes = f.writes();
  assert.deepEqual(writes[0].args, ['push', 'origin', `${head}:refs/heads/${branch}`]);
  assert.match(writes[1].settings.input, /Do not squash or rebase/);
  assert.ok(writes[1].args.includes('--body-file'));
  assert.ok(writes[2].args.includes('--merge'));
  assert.equal(writes[2].args[writes[2].args.indexOf('--match-head-commit') + 1], head);
  assert.ok(f.messages.some(message => message.startsWith('Merged')));
});

test('reuses the existing PR without pushing or creating another', () => {
  const f = fixture();
  f.run();
  assert.equal(f.writes().length, 1);
  assert.equal(f.writes()[0].args[1], 'merge');
});

test('an already-synced release does no writes or PR lookups', () => {
  const f = fixture({ synced: true });
  f.run();
  assert.equal(f.writes().length, 0);
  assert.ok(f.calls.every(call => call.command === 'git'));
});

for (const [name, options] of Object.entries({
  'wrong release source': { wrongSource: true },
  'git failure': { gitError: true },
  'duplicate PRs': { prs: [{ number: 1 }, { number: 2 }] },
  'changed remote branch': { remote: 'c'.repeat(40) },
  'missing existing PR branch': { remote: false },
  'wrong base': { pr: { baseRefName: 'main' } },
  'wrong head branch': { pr: { headRefName: 'feature/unrelated' } },
  'changed PR head': { pr: { headRefOid: 'c'.repeat(40) } },
  'fork PR': { pr: { isCrossRepository: true } },
  'draft PR': { pr: { isDraft: true } },
  'closed PR': { pr: { state: 'CLOSED' } },
  'merged PR with divergent dev history': { pr: { state: 'MERGED' } },
  'conflict': { pr: { mergeable: 'CONFLICTING' } },
  'invalid version': { env: { RELEASE_VERSION: '0.2.0; echo injected' } },
  'wrong channel': { env: { RELEASE_BRANCH: 'main' } },
  'environment branch dev': { env: { RELEASE_BRANCH: 'dev' } },
})) {
  test(`refuses ${name} without mutation`, () => {
    const f = fixture(options);
    assert.throws(f.run);
    assert.equal(f.writes().length, 0);
  });
}

for (const [name, pr] of Object.entries({
  'unknown mergeability': { mergeable: 'UNKNOWN' },
  'blocked merge': { mergeStateStatus: 'BLOCKED' },
  'behind base': { mergeStateStatus: 'BEHIND' },
  'missing CI': { statusCheckRollup: [] },
  'unrelated green check': { statusCheckRollup: [{ ...green, name: 'Some other check' }] },
  'pending CI': { statusCheckRollup: [{ ...green, status: 'IN_PROGRESS', conclusion: null }] },
  'failed CI': { statusCheckRollup: [{ ...green, conclusion: 'FAILURE' }] },
  'skipped CI': { statusCheckRollup: [{ ...green, conclusion: 'SKIPPED' }] },
  'another pending check': { statusCheckRollup: [green, { __typename: 'StatusContext', state: 'PENDING' }] },
  'changes requested': { reviewDecision: 'CHANGES_REQUESTED' },
  'review required': { reviewDecision: 'REVIEW_REQUIRED' },
})) {
  test(`leaves PR open for ${name}`, () => {
    const f = fixture({ pr });
    f.run();
    assert.equal(f.writes().length, 0);
    assert.ok(f.messages.some(message => message.startsWith('Sync pending:')));
  });
}

test('a no-release rerun uses the latest matching release tag on the source branch', () => {
  const version = '0.2.0-preview.5';
  const f = fixture({ synced: true, env: {
    RELEASE_VERSION: '', RELEASE_BRANCH: 'preview',
  }, latestVersion: version });
  f.run();
  const revParse = f.calls.find(call => call.args[0] === 'rev-parse');
  assert.equal(revParse.args[1], `refs/tags/v${version}^{commit}`);
});

test('waits for sync CI before merging when release automation requests it', () => {
  const f = fixture({ env: {
    RELEASE_SYNC_WAIT_FOR_CI: 'true',
    RELEASE_SYNC_CHECKS_TOKEN: 'checks-token',
    GH_TOKEN: 'sync-token',
  } });
  f.run();
  const checks = f.calls.find(call => call.command === 'gh' && call.args[1] === 'checks');
  assert.deepEqual(checks.args.slice(0, 6), ['pr', 'checks', '42', '--watch', '--interval', '10']);
  assert.equal(checks.settings.env.GH_TOKEN, 'checks-token');
  const views = f.calls.filter(call => call.command === 'gh' && call.args[1] === 'view');
  assert.ok(views.length > 0);
  assert.ok(views.every(call => call.settings.env.GH_TOKEN === 'checks-token'));
  const merge = f.calls.find(call => call.command === 'gh' && call.args[1] === 'merge');
  assert.equal(merge.settings.env, undefined);
  assert.equal(f.writes().at(-1).args[1], 'merge');
});

#!/usr/bin/env node
// Back-sync the immutable release commit through a feature PR. Never merge locally
// or push to an environment branch. Exported for offline regression tests.
const { execFileSync } = require('child_process');
const fs = require('fs');

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'inherit'],
    ...options,
  }).trim();
}

function wait(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

function syncRelease({ env = process.env, exec = run, report = console.log } = {}) {
  const repo = env.GITHUB_REPOSITORY;
  const source = env.RELEASE_BRANCH;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !['preview', 'main'].includes(source)) {
    throw new Error('GITHUB_REPOSITORY and a preview/main RELEASE_BRANCH are required.');
  }
  const git = (...args) => exec('git', args);
  const gh = (...args) => exec('gh', [...args, '--repo', repo]);
  const ghChecks = (...args) => exec('gh', [...args, '--repo', repo], {
    env: {
      ...env,
      GH_TOKEN: env.RELEASE_SYNC_CHECKS_TOKEN || env.GH_TOKEN,
    },
  });
  git('fetch', 'origin', 'dev', source, '--tags');
  const releaseTags = git('tag', '--merged', `origin/${source}`, '--list', 'v*', '--sort=-version:refname')
    .split(/\r?\n/)
    .map(tag => tag.slice(1))
    .filter(version => /^\d+\.\d+\.\d+(?:-preview\.\d+)?$/.test(version));
  const version = env.RELEASE_VERSION || releaseTags.find(candidate =>
    (source === 'preview') === candidate.includes('-preview.'));
  if (!/^\d+\.\d+\.\d+(?:-preview\.\d+)?$/.test(version) ||
      (source === 'preview') !== version.includes('-preview.')) {
    throw new Error(`Release version ${version} does not belong to ${source}.`);
  }
  const ancestor = (base, head) => {
    try {
      git('merge-base', '--is-ancestor', base, head);
      return true;
    } catch (error) {
      if (error.status === 1) return false;
      throw error;
    }
  };
  const tag = `v${version}`;
  const branch = `feature/release-sync-${tag}`;
  const title = `chore: sync release ${tag} back to dev`;
  const release = git('rev-parse', `refs/tags/${tag}^{commit}`);
  if (!ancestor(release, `origin/${source}`)) {
    throw new Error(`${tag} is not on origin/${source}.`);
  }
  if (ancestor(release, 'origin/dev')) {
    report(`${tag} is already in dev; nothing to sync.`);
    return;
  }

  // A deterministic empty commit gives PR CI a head without semantic-release's
  // [skip ci] marker. Pin to the tag, never the moving preview/main branch tip.
  const date = git('show', '-s', '--format=%cI', release);
  const head = exec('git', ['commit-tree', `${release}^{tree}`, '-p', release], {
    input: `${title}\n`,
    env: {
      ...env,
      GIT_AUTHOR_NAME: 'github-actions[bot]',
      GIT_AUTHOR_EMAIL: 'github-actions[bot]@users.noreply.github.com',
      GIT_COMMITTER_NAME: 'github-actions[bot]',
      GIT_COMMITTER_EMAIL: 'github-actions[bot]@users.noreply.github.com',
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    },
  });
  const prs = JSON.parse(gh('pr', 'list', '--state', 'all', '--head', branch,
    '--limit', '100', '--json', 'number'));
  if (prs.length > 1) throw new Error(`Multiple PRs use ${branch}; resolve them manually.`);
  const fields = 'number,url,state,isDraft,isCrossRepository,baseRefName,headRefName,headRefOid,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup';
  const readPr = number => JSON.parse(ghChecks('pr', 'view', String(number), '--json', fields));
  const validatePr = pr => {
    if (pr.baseRefName !== 'dev' || pr.headRefName !== branch ||
        pr.headRefOid !== head || pr.isCrossRepository || pr.isDraft || pr.state !== 'OPEN') {
      throw new Error(`Sync PR #${pr.number} is closed, draft, or has an unexpected base/head. Review it manually.`);
    }
  };
  let pr;
  if (prs.length) {
    pr = readPr(prs[0].number);
    // An already-merged PR without its release ancestor in dev means dev history
    // changed. Do not silently recreate it or undo an intentional revert.
    validatePr(pr);
  }
  const remote = git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`);
  if (remote && remote.split(/\s+/)[0] !== head) {
    throw new Error(`${branch} has unexpected commits; refusing to overwrite it.`);
  }
  if (!remote) {
    if (pr) throw new Error(`Sync PR #${pr.number} has no remote head branch.`);
    git('push', 'origin', `${head}:refs/heads/${branch}`);
  }
  if (!pr) {
    const body = [
      `Sync semantic-release metadata and history from ${source} at ${tag} (${release}) into dev.`,
      '',
      'The feature branch is pinned to this release with an empty chore commit so PR CI can run.',
      'The release workflow waits for PR CI and merges this branch only after every required check passes.',
      'Do not squash or rebase: the release commit must become an ancestor of dev.',
    ].join('\n');
    const url = exec('gh', ['pr', 'create', '--base', 'dev', '--head', branch, '--title', title,
      '--body-file', '-', '--repo', repo], { input: body });
    pr = readPr(url);
  }
  validatePr(pr);
  report(`Release sync PR: ${pr.url}`);
  if (env.RELEASE_SYNC_WAIT_FOR_CI === 'true') {
    try {
      let attempts = 0;
      while (!(pr.statusCheckRollup || []).length && attempts < 60) {
        report(`Waiting for sync CI to start: ${pr.url}`);
        wait(10_000);
        pr = readPr(pr.number);
        validatePr(pr);
        attempts += 1;
      }
      if (!(pr.statusCheckRollup || []).length) {
        report(`Sync pending: CI did not start within ten minutes: ${pr.url}`);
        return;
      }
      ghChecks('pr', 'checks', String(pr.number), '--watch', '--interval', '10');
      pr = readPr(pr.number);
      validatePr(pr);
      report(`Release sync CI completed: ${pr.url}`);
    } catch {
      report(`Sync pending or failed CI: ${pr.url}`);
      return;
    }
  }
  if (pr.mergeable === 'CONFLICTING') {
    throw new Error(`Sync PR #${pr.number} conflicts with dev; resolve it through the PR.`);
  }
  const checks = pr.statusCheckRollup || [];
  const successful = check => check.__typename === 'CheckRun'
    ? check.status === 'COMPLETED' && check.conclusion === 'SUCCESS'
    : check.state === 'SUCCESS';
  // This repository has no auto-merge. Never interpret missing checks or UNKNOWN
  // mergeability as success, even when GitHub would allow an unprotected merge.
  const ciPassed = checks.some(check => check.name === 'Typecheck & unit tests' && successful(check));
  if (pr.mergeable !== 'MERGEABLE' || pr.mergeStateStatus !== 'CLEAN' ||
      (pr.reviewDecision && pr.reviewDecision !== 'APPROVED') ||
      !ciPassed || !checks.every(successful)) {
    report(`Sync pending: approve/run CI and resolve reviews on ${pr.url}, then rerun Release on ${source} or use gh pr merge ${pr.number} --merge --match-head-commit ${head}.`);
    return;
  }
  gh('pr', 'merge', String(pr.number), '--merge', '--match-head-commit', head,
    '--subject', title, '--body', `Back-sync ${tag} through ${branch}.`);
  report(`Merged ${pr.url} into dev.`);
}

if (require.main === module) {
  try {
    syncRelease({ report(message) {
      console.log(message);
      if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${message}\n\n`);
    } });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { syncRelease };

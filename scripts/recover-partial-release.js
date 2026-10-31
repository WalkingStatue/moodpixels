#!/usr/bin/env node
// Resume only the narrow semantic-release failure after its tag and note exist locally.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function validateRecovery({ branch, version, head, localTag, remoteTag, remoteBranch, channels }) {
  if (!['preview', 'main'].includes(branch)) throw new Error('Unsupported release branch');
  const pattern = branch === 'preview' ? /^\d+\.\d+\.\d+-preview\.\d+$/ : /^\d+\.\d+\.\d+$/;
  if (!pattern.test(version)) throw new Error('Version does not match release branch');
  if (!/^[0-9a-f]{40}$/.test(head) || localTag !== head || remoteTag !== head || remoteBranch !== head) {
    throw new Error('Release tag, local HEAD and remote branch do not match');
  }
  const expectedChannel = branch === 'preview' ? 'preview' : null;
  if (!Array.isArray(channels) || !channels.includes(expectedChannel)) throw new Error('Release note has the wrong channel');
}

function main() {
  const branch = process.env.GITHUB_REF_NAME;
  const version = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo.version;
  const tag = `v${version}`;
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const remoteRef = (ref) => {
    const line = git('ls-remote', '--refs', 'origin', ref);
    return line ? line.split(/\s+/)[0] : '';
  };
  const head = git('rev-parse', 'HEAD');
  const note = JSON.parse(git('notes', `--ref=semantic-release-${tag}`, 'show', tag));
  validateRecovery({ branch, version, head, localTag: git('rev-parse', `${tag}^{commit}`), remoteTag: remoteRef(`refs/tags/${tag}`), remoteBranch: remoteRef(`refs/heads/${branch}`), channels: note.channels });

  // Do not replay delivery if publication already happened or its state is unknown.
  try {
    execFileSync('gh', ['release', 'view', tag, '--json', 'tagName'], { stdio: ['ignore', 'pipe', 'pipe'] });
    throw new Error('GitHub release already exists; refusing to replay delivery');
  } catch (error) {
    if (!String(error.stderr || '').includes('release not found')) throw error;
  }

  const changelog = fs.readFileSync('CHANGELOG.md', 'utf8');
  const heading = `# [${version}]`;
  if (!changelog.startsWith(heading)) throw new Error('Changelog does not start with the tagged release');
  const next = changelog.indexOf('\n# [', heading.length);
  const notesFile = path.join(process.env.RUNNER_TEMP || process.cwd(), `release-notes-${version}.md`);
  fs.writeFileSync(notesFile, next < 0 ? changelog : changelog.slice(0, next));

  // A just-pushed tag can briefly be unavailable to the server handling the
  // following notes push. Retry the same non-forced ref, never moving a tag.
  let pushed = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      git('push', 'origin', `refs/notes/semantic-release-${tag}`);
      pushed = true;
      break;
    } catch (error) {
      if (attempt === 2) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000 * (attempt + 1));
    }
  }
  if (!pushed) throw new Error('Could not push the release note');
  const args = ['release', 'create', tag, '--verify-tag', '--title', tag, '--notes-file', notesFile];
  if (branch === 'preview') args.push('--prerelease');
  execFileSync('gh', args, { stdio: 'inherit' });
  fs.writeFileSync('.release-version', `${version}\n`);
  console.log(`Recovered ${tag}; the workflow will classify and deliver its exact commit.`);
}

if (require.main === module) {
  try { main(); } catch (error) { console.error('Partial release recovery stopped:', error.message); process.exitCode = 1; }
}
module.exports = { validateRecovery };

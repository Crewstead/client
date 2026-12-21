import type { GitChangesAction } from '@crewstead/core/protocol';
import { git, readStatus, type Answer } from './git-changes.ts';
import { projectPath } from './tools/paths.ts';

/**
 * The Source Control view's changes, as VS Code makes them: stage, unstage, discard, commit and sync.
 * Every path is checked to be inside the project first. Pulls and pushes use the computer's own Git
 * sign-in and never ask for one.
 */
type Change = Exclude<
  GitChangesAction,
  { kind: 'git_repos' | 'git_status' | 'git_diff' | 'git_context' }
>;

const NETWORK_MS = 120_000;

async function inside(root: string, paths: string[]) {
  for (const path of paths) await projectPath(root, path);
  return paths;
}

/** Untracked ones among `paths`, which discarding deletes. */
async function untracked(root: string, paths: string[]) {
  const listed = await git(root, [
    'ls-files',
    '-z',
    '--others',
    '--exclude-standard',
    '--',
    ...paths,
  ]);
  return listed.split('\0').filter(Boolean);
}

export async function gitAction(root: string, action: Change): Promise<Answer> {
  switch (action.kind) {
    case 'git_stage':
      await git(root, ['add', '-A', '--', ...(await inside(root, action.paths))]);
      break;
    case 'git_unstage': {
      const paths = await inside(root, action.paths);
      const head = await git(root, ['rev-parse', '--verify', '-q', 'HEAD']).catch(() => '');
      // Before the first commit there is nothing to restore from: the files leave the index.
      await git(
        root,
        head.trim()
          ? ['restore', '--staged', '--', ...paths]
          : ['rm', '--cached', '-r', '-q', '--', ...paths],
      );
      break;
    }
    case 'git_discard': {
      const paths = await inside(root, action.paths);
      const added = await untracked(root, paths);
      const tracked = paths.filter((path) => !added.includes(path));
      if (added.length) await git(root, ['clean', '-f', '-q', '--', ...added]);
      if (tracked.length) await git(root, ['restore', '--worktree', '--', ...tracked]);
      break;
    }
    case 'git_commit':
      if (action.all) await git(root, ['add', '-A', '--', '.']);
      await git(root, ['commit', '-q', '-m', action.message], [0], NETWORK_MS);
      break;
    case 'git_sync': {
      const status = await readStatus(root);
      if (!status?.branch) throw new Error('Check out a branch to sync.');
      if (status.upstream) {
        await git(root, ['pull', '--no-edit'], [0], NETWORK_MS);
        await git(root, ['push'], [0], NETWORK_MS);
      } else {
        const remote = (await git(root, ['remote'])).split('\n').find(Boolean);
        if (!remote) throw new Error('This repository has no remote to publish to.');
        await git(root, ['push', '-u', remote, status.branch], [0], NETWORK_MS);
      }
      break;
    }
  }
  return { git: await readStatus(root) };
}

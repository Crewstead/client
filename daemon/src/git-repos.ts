import { readdir, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { GIT_LOG_MAX, GIT_REPOS_MAX } from '@crewstead/core/protocol';
import { git } from './git-changes.ts';
import { projectPath } from './tools/paths.ts';

/**
 * The repositories in a project, as VS Code finds them in a workspace: the one its folder is in, and
 * those in its folders a few levels down (a folder holding client/, core/ and server/ repositories).
 */
const DEPTH = 3;
const FOLDERS_MAX = 2_000;
/** Folders no repository is looked for in: dependencies and build output. */
const SKIPPED = new Set(['node_modules', 'vendor', 'target', 'dist', 'build', 'out']);
/** What a commit message is written from; models need far less than a whole diff. */
const CONTEXT_MAX = 60_000;

const isRepo = (folder: string) =>
  stat(join(folder, '.git')).then(
    () => true,
    () => false,
  );

/** Each repository's folder in the project, '' for the one the project's folder is in. */
export async function findRepos(project: string): Promise<string[]> {
  const found: string[] = [];
  if ((await git(project, ['rev-parse', '--show-prefix']).catch(() => undefined)) !== undefined)
    found.push('');
  let level = [project];
  let seen = 0;
  for (let depth = 1; depth <= DEPTH && level.length; depth += 1) {
    const next: string[] = [];
    for (const folder of level) {
      const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.') || SKIPPED.has(entry.name)) continue;
        if (++seen > FOLDERS_MAX || found.length >= GIT_REPOS_MAX) return found;
        const path = join(folder, entry.name);
        // A repository's own folders belong to it, so none is looked for inside one.
        if (await isRepo(path)) found.push(relative(project, path).split(sep).join('/'));
        else next.push(path);
      }
    }
    level = next;
  }
  return found;
}

/** The folder Git runs in for `repo`: the project's own, or a repository's inside it. */
export async function repoFolder(project: string, repo: string): Promise<string> {
  if (!repo) return project;
  const folder = (await projectPath(project, repo)).real;
  if (!(await isRepo(folder))) throw new Error(`${repo} is not a Git repository.`);
  return folder;
}

/** What would be committed (the staged changes, else every change) and the latest messages. */
export async function commitContext(root: string) {
  const plain = ['--no-color', '--no-ext-diff', '--no-textconv'];
  const head = (await git(root, ['rev-parse', '--verify', '-q', 'HEAD']).catch(() => '')).trim();
  let diff = await git(root, ['diff', ...plain, '--cached', '--', '.']);
  if (!diff.trim()) {
    diff = await git(root, ['diff', ...plain, ...(head ? ['HEAD'] : []), '--', '.']);
    const added = await git(root, ['ls-files', '-z', '--others', '--exclude-standard', '--', '.']);
    for (const path of added.split('\0').filter(Boolean))
      diff += `diff --git a/${path} b/${path}\nnew file\n--- /dev/null\n+++ b/${path}\n`;
  }
  const log = head
    ? await git(root, ['log', `-n${GIT_LOG_MAX}`, '--no-color', '--format=%B%x00'])
    : '';
  return {
    diff: diff.length > CONTEXT_MAX ? diff.slice(0, CONTEXT_MAX) : diff,
    messages: log
      .split('\0')
      .map((message) => message.trim())
      .filter(Boolean)
      .map((message) => message.slice(0, 10_000)),
  };
}

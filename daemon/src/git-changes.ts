import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  GIT_DIFF_MAX,
  GIT_FILES_MAX,
  type GitChangesAction,
  type GitFile,
  type GitFileStatus,
  type GitStatus,
  type MachineActionResult,
} from '@crewstead/core/protocol';
import { openProject } from './projects.ts';
import { projectPath } from './tools/paths.ts';
import { gitAction } from './git-actions.ts';
import { commitContext, findRepos, repoFolder } from './git-repos.ts';

/**
 * A project's Git changes for the chat panel's Source Control view, in the project's folder: `git
 * status` and one file's diff (reads take no locks and run no file monitor, external diff or text
 * conversion), and the changes in git-actions.ts.
 */
export type Answer = Omit<MachineActionResult, 'requestId'>;

const run = promisify(execFile);
const SAFE = ['-c', 'core.fsmonitor=false', '--no-optional-locks'];

/** Runs Git in the project; a failure carries Git's own message. */
export async function git(root: string, args: string[], okCodes = [0], timeout = 15_000) {
  try {
    const { stdout } = await run('git', [...SAFE, ...args], {
      cwd: root,
      maxBuffer: GIT_DIFF_MAX * 4,
      timeout,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    });
    return stdout;
  } catch (error) {
    const failed = error as { code?: number | string; stdout?: string; stderr?: string };
    // `git diff --no-index` exits 1 when the files differ, which is the answer asked for.
    if (typeof failed.code === 'number' && okCodes.includes(failed.code))
      return failed.stdout ?? '';
    if (failed.code === 'ENOENT')
      throw new Error('Git is not installed on this computer.', { cause: error });
    const said = (failed.stderr ?? '').trim().split('\n').filter(Boolean).slice(-3).join(' ');
    throw new Error(said ? said.slice(0, 480) : 'Git did not finish.', { cause: error });
  }
}

/** Index and work-tree letters of `git status` as VS Code shows them. */
const letter = (code: string): GitFileStatus | undefined =>
  code === 'A' || code === 'C'
    ? 'A'
    : code === 'D'
      ? 'D'
      : code === 'R'
        ? 'R'
        : code === 'M' || code === 'T'
          ? 'M'
          : undefined;

/** Parses `git status --porcelain=v2 -z --branch`, keeping paths inside the project's folder. */
export function parseStatus(output: string, prefix: string): GitStatus {
  const fields = output.split('\0');
  const status: GitStatus = { staged: [], changes: [] };
  let count = 0;
  const add = (list: GitFile[], path: string, code: GitFileStatus) => {
    if (!path.startsWith(prefix)) return;
    if (count >= GIT_FILES_MAX) {
      status.more = true;
      return;
    }
    count += 1;
    list.push({ path: path.slice(prefix.length), status: code });
  };
  for (let at = 0; at < fields.length; at += 1) {
    const field = fields[at]!;
    if (field.startsWith('# branch.head ')) {
      const head = field.slice('# branch.head '.length);
      if (head !== '(detached)') status.branch = head;
    } else if (field.startsWith('# branch.upstream '))
      status.upstream = field.slice('# branch.upstream '.length);
    else if (field.startsWith('# branch.ab ')) {
      const [ahead, behind] = field.slice('# branch.ab '.length).split(' ');
      status.ahead = Math.abs(Number(ahead)) || 0;
      status.behind = Math.abs(Number(behind)) || 0;
    } else if (field.startsWith('? ')) {
      // With every untracked file listed, a folder shows only as a repository of its own.
      if (!field.endsWith('/')) add(status.changes, field.slice(2), 'U');
    } else if (field.startsWith('u '))
      add(status.changes, field.split(' ').slice(10).join(' '), 'C');
    else if (field.startsWith('1 ') || field.startsWith('2 ')) {
      const parts = field.split(' ');
      const path = parts.slice(field.startsWith('1 ') ? 8 : 9).join(' ');
      // A rename's original path follows as its own field.
      if (field.startsWith('2 ')) at += 1;
      const [index, tree] = [letter(parts[1]![0]!), letter(parts[1]![1]!)];
      if (index) add(status.staged, path, index);
      if (tree) add(status.changes, path, tree);
    }
  }
  return status;
}

/** The project's changes now; null outside a Git repository. */
export async function readStatus(root: string): Promise<GitStatus | null> {
  const prefix = await git(root, ['rev-parse', '--show-prefix']).catch(() => undefined);
  if (prefix === undefined) return null;
  const output = await git(root, [
    'status',
    '--porcelain=v2',
    '-z',
    '--branch',
    '--untracked-files=all',
    '--',
    '.',
  ]);
  const status = parseStatus(output, prefix.trim());
  const remotes = await git(root, ['remote']).catch(() => '');
  return remotes.trim() ? { ...status, remote: true } : status;
}

/** Lines of context that take in a whole file. */
const WHOLE_FILE = 1_000_000;

export async function gitChanges(home: string, action: GitChangesAction): Promise<Answer> {
  const project = openProject(home, action.projectId).path;
  if (action.kind === 'git_repos') return { repos: await findRepos(project) };
  const root = await repoFolder(project, action.repo);
  if (action.kind === 'git_status') return { git: await readStatus(root) };
  if (action.kind === 'git_context') return { commit: await commitContext(root) };
  if (action.kind !== 'git_diff') return gitAction(root, action);
  // The file must be inside the project, through links too; Git then reads it by its own path.
  await projectPath(root, action.path);
  const plain = ['--no-color', '--no-ext-diff', '--no-textconv'];
  const read = (context: string[]) =>
    git(
      root,
      action.untracked
        ? ['diff', ...plain, ...context, '--no-index', '--', '/dev/null', action.path]
        : ['diff', ...plain, ...context, ...(action.staged ? ['--cached'] : []), '--', action.path],
      action.untracked ? [0, 1] : [0],
    );
  // The whole file around the changes, so the page can open what lies between them as VS Code
  // does; a file too long for that (or for the output Git may give) is sent with only a few lines
  // around each change, and a real failure shows there.
  const whole = await read([`--unified=${WHOLE_FILE}`]).catch(() => undefined);
  const diff = whole !== undefined && whole.length <= GIT_DIFF_MAX ? whole : await read([]);
  return diff.length > GIT_DIFF_MAX
    ? { diff: diff.slice(0, diff.lastIndexOf('\n', GIT_DIFF_MAX) + 1), cut: true }
    : { diff };
}

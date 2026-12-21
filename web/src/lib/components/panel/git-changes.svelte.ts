import type { GitFile, GitStatus } from '@crewstead/core/protocol';
import { request } from '#lib/api.ts';

const base = (project: string) => `/projects/${encodeURIComponent(project)}/git`;
const TREE_KEY = 'crewstead-git-tree';

export type GitChange = 'stage' | 'unstage' | 'discard' | 'commit' | 'sync';

/**
 * A project's Git changes as its computer reads them (hub /api/projects/<id>/git), for the Source
 * Control view and the count on its icon, and the changes made from there. Only the newest answer is
 * kept; a change answers with the files as they are after it.
 */
export class GitChanges {
  /** Undefined until read; null when the project is not in a Git repository. */
  status = $state<GitStatus | null>();
  error = $state('');
  loading = $state(false);
  /** A change on its way: its kind. */
  busy = $state<GitChange>();
  /** The commit message being written. */
  message = $state('');
  /** Files shown in their folders rather than as a list, as VS Code's "View as Tree". */
  tree = $state(false);
  count = $derived(this.status ? this.status.staged.length + this.status.changes.length : 0);
  private asked = 0;

  constructor() {
    try {
      this.tree = globalThis.localStorage?.getItem(TREE_KEY) === '1';
    } catch {
      // As a list.
    }
  }

  setTree(tree: boolean) {
    this.tree = tree;
    try {
      localStorage.setItem(TREE_KEY, tree ? '1' : '0');
    } catch {
      // For this page only.
    }
  }

  async load(project: string) {
    const ask = ++this.asked;
    this.loading = true;
    try {
      const { git } = await request<{ git: GitStatus | null }>(base(project));
      if (ask !== this.asked) return;
      this.status = git;
      this.error = '';
    } catch (cause) {
      if (ask === this.asked)
        this.error = cause instanceof Error ? cause.message : 'Could not read the changes.';
    } finally {
      if (ask === this.asked) this.loading = false;
    }
  }

  async change(project: string, kind: GitChange, body: Record<string, unknown> = {}) {
    if (this.busy) return false;
    this.busy = kind;
    const ask = ++this.asked;
    try {
      const { git } = await request<{ git: GitStatus | null }>(`${base(project)}/${kind}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (ask === this.asked) this.status = git;
      this.error = '';
      return true;
    } catch (cause) {
      this.error = cause instanceof Error ? cause.message : 'Git did not finish.';
      return false;
    } finally {
      this.busy = undefined;
    }
  }
}

/** One file's diff: its staged changes, or the rest. */
export function gitDiff(project: string, file: GitFile, staged: boolean) {
  const query = [
    `path=${encodeURIComponent(file.path)}`,
    `staged=${staged ? 1 : 0}`,
    `untracked=${file.status === 'U' ? 1 : 0}`,
  ].join('&');
  return request<{ diff: string; cut: boolean }>(`${base(project)}/diff?${query}`);
}

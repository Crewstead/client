import type { GitFile, GitStatus } from '@crewstead/core/protocol';
import { request } from '#lib/api.ts';

const base = (project: string) => `/projects/${encodeURIComponent(project)}/git`;
const TREE_KEY = 'crewstead-git-tree';

export type GitChange = 'stage' | 'unstage' | 'discard' | 'commit' | 'sync';

/**
 * One repository in a project, as a row of VS Code's Source Control view: its changes as its computer
 * reads them, the message being written, and the changes made from there. Only the newest answer is
 * kept; a change answers with the files as they are after it.
 */
export class GitRepo {
  /** Undefined until read; null when the folder is no longer a Git repository. */
  status = $state<GitStatus | null>();
  error = $state('');
  /** A change on its way: its kind. */
  busy = $state<GitChange>();
  /** The commit message being written, and whether the chat's model is writing it. */
  message = $state('');
  writing = $state(false);
  count = $derived(this.status ? this.status.staged.length + this.status.changes.length : 0);
  private asked = 0;

  /** `repo` is its folder in the project, '' for the one the project's folder is in. */
  constructor(
    readonly project: string,
    readonly repo: string,
  ) {}

  /** Its name as VS Code shows it: the folder's last part, or the project's own. */
  get name() {
    return this.repo.slice(this.repo.lastIndexOf('/') + 1);
  }

  async load() {
    const ask = ++this.asked;
    try {
      const query = this.repo ? `?repo=${encodeURIComponent(this.repo)}` : '';
      const { git } = await request<{ git: GitStatus | null }>(`${base(this.project)}${query}`);
      if (ask !== this.asked) return;
      this.status = git;
      this.error = '';
    } catch (cause) {
      if (ask === this.asked)
        this.error = cause instanceof Error ? cause.message : 'Could not read the changes.';
    }
  }

  async change(kind: GitChange, body: Record<string, unknown> = {}) {
    if (this.busy) return false;
    this.busy = kind;
    const ask = ++this.asked;
    try {
      const { git } = await request<{ git: GitStatus | null }>(`${base(this.project)}/${kind}`, {
        method: 'POST',
        body: JSON.stringify({ ...body, repo: this.repo }),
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

  /** Has the chat's model write the message from the changes and the repository's recent ones. */
  async write(sessionId: string) {
    if (this.writing) return;
    this.writing = true;
    try {
      const { message } = await request<{ message: string }>(`${base(this.project)}/message`, {
        method: 'POST',
        body: JSON.stringify({ repo: this.repo, sessionId }),
      });
      this.message = message;
      this.error = '';
    } catch (cause) {
      this.error = cause instanceof Error ? cause.message : 'Could not write a message.';
    } finally {
      this.writing = false;
    }
  }

  /** One file's diff: its staged changes, or the rest. */
  diff(file: GitFile, staged: boolean) {
    const query = [
      `repo=${encodeURIComponent(this.repo)}`,
      `path=${encodeURIComponent(file.path)}`,
      `staged=${staged ? 1 : 0}`,
      `untracked=${file.status === 'U' ? 1 : 0}`,
    ].join('&');
    return request<{ diff: string; cut: boolean }>(`${base(this.project)}/diff?${query}`);
  }
}

/**
 * A project's repositories (hub /api/projects/<id>/git/repos), as VS Code lists every repository in a
 * workspace: the one its folder is in, and those in its folders. The count on the view's icon is all
 * of theirs.
 */
export class GitChanges {
  /** Undefined until read; empty when the project holds no Git repository. */
  repos = $state<GitRepo[]>();
  error = $state('');
  loading = $state(false);
  /** Files shown in their folders rather than as a list, as VS Code's "View as Tree". */
  tree = $state(false);
  count = $derived(this.repos?.reduce((sum, repo) => sum + repo.count, 0) ?? 0);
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
      const { repos } = await request<{ repos: string[] }>(`${base(project)}/repos`);
      if (ask !== this.asked) return;
      // A repository already shown keeps its message and open state.
      const kept = this.repos?.filter((repo) => repo.project === project) ?? [];
      const next = repos.map(
        (name) => kept.find((repo) => repo.repo === name) ?? new GitRepo(project, name),
      );
      await Promise.all(next.map((repo) => repo.load()));
      if (ask !== this.asked) return;
      this.repos = next;
      this.error = '';
    } catch (cause) {
      if (ask === this.asked)
        this.error = cause instanceof Error ? cause.message : 'Could not read the changes.';
    } finally {
      if (ask === this.asked) this.loading = false;
    }
  }
}

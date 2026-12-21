<script lang="ts">
  import { Check, CloudUpload, RefreshCw } from '@lucide/svelte';
  import type { GitFile } from '@crewstead/core/protocol';
  import ConfirmDialog from '../ConfirmDialog.svelte';
  import GitGroup from './GitGroup.svelte';
  import GitDiffPane from './GitDiffPane.svelte';
  import type { GitChanges } from './git-changes.svelte.ts';
  import '@crewstead/ui/git-view.css';
  let {
    git,
    project,
    online,
  }: {
    git: GitChanges;
    /** The chat's project, "<computer>:<project>". */
    project: string;
    /** Its computer is connected: only then can Git run. */
    online: boolean;
  } = $props();
  const status = $derived(git.status);
  let open = $state<{ file: GitFile; staged: boolean }>();
  let asking = $state<{
    title: string;
    description?: string;
    action: string;
    danger?: boolean;
    run: () => void;
  }>();
  const quote = (path: string) => `“${path.slice(path.lastIndexOf('/') + 1)}”`;
  // As VS Code's main button: Commit while there are changes, else Sync Changes or Publish Branch.
  const main = $derived.by(() => {
    if (!status) return undefined;
    if (git.count || !status.branch) return 'commit' as const;
    if (status.upstream) return status.ahead || status.behind ? ('sync' as const) : undefined;
    return status.remote ? ('publish' as const) : undefined;
  });

  async function stage(paths: string[], staged: boolean) {
    await git.change(project, staged ? 'unstage' : 'stage', { paths });
    // The open diff follows its file to the other group, or closes when nothing is left.
    if (open && paths.includes(open.file.path)) {
      const other = (staged ? git.status?.changes : git.status?.staged)?.find(
        (file) => file.path === open!.file.path,
      );
      open = other ? { file: other, staged: !staged } : undefined;
    }
  }
  function discard(paths: string[], files: GitFile[]) {
    const one = files.length === 1 ? files[0] : undefined;
    const added = files.every((file) => file.status === 'U');
    asking = {
      title: one
        ? added
          ? `Are you sure you want to DELETE ${quote(one.path)}?`
          : `Are you sure you want to discard changes in ${quote(one.path)}?`
        : `Are you sure you want to discard ALL changes in ${files.length} files?`,
      description: added
        ? 'This is IRREVERSIBLE! This file will be deleted.'
        : 'This is IRREVERSIBLE! Your current working set will be FOREVER LOST.',
      action: one ? (added ? 'Delete File' : 'Discard File') : `Discard All ${files.length} Files`,
      danger: true,
      run: () => {
        if (open && !open.staged && paths.includes(open.file.path)) open = undefined;
        void git.change(project, 'discard', { paths });
      },
    };
  }
  async function commit() {
    if (!git.message.trim() || !git.count) return;
    const all = !status?.staged.length;
    if (await git.change(project, 'commit', { message: git.message, all })) {
      git.message = '';
      open = undefined;
    }
  }
  function sync() {
    if (!status) return;
    const run = () => void git.change(project, 'sync');
    asking = status.upstream
      ? {
          title: `This action will pull and push commits from and to “${status.upstream}”.`,
          action: 'OK',
          run,
        }
      : { title: `Publish the branch “${status.branch}”?`, action: 'Publish Branch', run };
  }
</script>

<!-- The project's changes as VS Code's Source Control view shows and makes them. -->
{#if !online}
  <p class="panel-empty">The computer is offline.</p>
{:else if status === null}
  <p class="panel-empty">The folder is not in a Git repository.</p>
{:else if status}
  <div class="scm">
    <textarea
      class="scm-input"
      rows="1"
      aria-label="Commit message"
      placeholder={`Message (Ctrl+Enter to commit on “${status.branch ?? 'HEAD'}”)`}
      bind:value={git.message}
      onkeydown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          void commit();
        }
      }}></textarea>
    {#if main === 'commit'}<button
        type="button"
        class="button primary scm-button"
        disabled={!!git.busy || !git.count || !git.message.trim()}
        onclick={() => void commit()}
        ><Check size={16} />{git.busy === 'commit' ? 'Committing…' : 'Commit'}</button
      >{:else if main === 'sync'}<button
        type="button"
        class="button primary scm-button"
        disabled={!!git.busy}
        onclick={sync}
        ><RefreshCw size={15} class={git.busy === 'sync' ? 'spin' : ''} />Sync Changes{status.behind
          ? ` ${status.behind}↓`
          : ''}{status.ahead ? ` ${status.ahead}↑` : ''}</button
      >{:else if main === 'publish'}<button
        type="button"
        class="button primary scm-button"
        disabled={!!git.busy}
        onclick={sync}><CloudUpload size={16} />Publish Branch</button
      >{/if}
    {#if git.error}<p class="panel-empty failed" role="alert">{git.error}</p>{/if}
    {#if status.staged.length}<GitGroup
        label="Staged Changes"
        files={status.staged}
        staged
        tree={git.tree}
        selected={open && `${open.staged}:${open.file.path}`}
        open={(file) => (open = { file, staged: true })}
        stage={(paths) => void stage(paths, true)}
        {discard}
      />{/if}
    {#if status.changes.length}<GitGroup
        label="Changes"
        files={status.changes}
        staged={false}
        tree={git.tree}
        selected={open && `${open.staged}:${open.file.path}`}
        open={(file) => (open = { file, staged: false })}
        stage={(paths) => void stage(paths, false)}
        {discard}
      />{/if}
    {#if status.more}<p class="panel-empty">Only the first 1,000 files are listed.</p>{/if}
  </div>
{:else if git.error}
  <p class="panel-empty failed" role="alert">{git.error}</p>
{/if}

{#if open}
  <GitDiffPane
    {project}
    file={open.file}
    staged={open.staged}
    stage={() => void stage([open!.file.path], open!.staged)}
    close={() => (open = undefined)}
  />
{/if}
{#if asking}
  <ConfirmDialog
    title={asking.title}
    {...asking.description ? { description: asking.description } : {}}
    action={asking.action}
    danger={!!asking.danger}
    confirm={asking.run}
    close={() => (asking = undefined)}
  />
{/if}

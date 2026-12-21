<script lang="ts">
  import { FolderGit2, GitBranch } from '@lucide/svelte';
  import GitRepoView from './GitRepoView.svelte';
  import GitSection from './GitSection.svelte';
  import type { GitChanges, GitRepo } from './git-changes.svelte.ts';
  import '@crewstead/ui/git-view.css';
  let {
    git,
    sessionId,
    online,
  }: {
    git: GitChanges;
    /** The chat the panel belongs to; its model writes commit messages. */
    sessionId: string;
    /** The project's computer is connected: only then can Git run. */
    online: boolean;
  } = $props();
  let picked = $state('');
  // The one picked, else the first with changes, as VS Code opens the repository being worked in.
  const repo = $derived<GitRepo | undefined>(
    git.repos?.find((entry) => entry.repo === picked) ??
      git.repos?.find((entry) => entry.count) ??
      git.repos?.[0],
  );
</script>

<!-- The project's repositories as VS Code's Source Control view lists them: several in a REPOSITORIES
     pane, and the changes of the one chosen there under it. -->
{#if !online}
  <p class="panel-empty">The computer is offline.</p>
{:else if git.repos?.length === 0}
  <p class="panel-empty">The folder is not in a Git repository.</p>
{:else if git.repos && repo}
  <div class="scm">
    {#if git.repos.length > 1}
      <GitSection label="Repositories" pane>
        <ul class="scm-files" aria-label="Repositories">
          {#each git.repos as entry (entry.repo)}
            {@const status = entry.status}
            <li class="scm-row" class:selected={entry === repo} style:--depth={1}>
              <button
                type="button"
                class="scm-main"
                aria-current={entry === repo ? 'true' : undefined}
                onclick={() => (picked = entry.repo)}
                ><FolderGit2 size={15} /><span class="scm-name">{entry.name}</span
                >{#if status?.branch}<span class="scm-folder scm-branch"
                    ><GitBranch size={12} />{status.branch}{status.behind
                      ? ` ${status.behind}↓`
                      : ''}{status.ahead ? ` ${status.ahead}↑` : ''}</span
                  >{/if}</button
              >
              {#if entry.count}<span class="scm-count">{entry.count}</span>{/if}
            </li>
          {/each}
        </ul>
      </GitSection>
      <GitSection label="Changes" pane>
        {#key repo.repo}<GitRepoView git={repo} tree={git.tree} {sessionId} />{/key}
      </GitSection>
    {:else}
      <GitRepoView git={repo} tree={git.tree} {sessionId} />
    {/if}
  </div>
{:else if git.error}
  <p class="panel-empty failed" role="alert">{git.error}</p>
{/if}

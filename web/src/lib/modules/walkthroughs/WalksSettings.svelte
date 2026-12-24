<script lang="ts">
  import '@crewstead/ui/walkthrough.css';
  import '@crewstead/ui/settings-cards.css';
  import { BookOpen, MessageSquare } from '@lucide/svelte';
  import { resolve } from '$app/paths';
  import { walkthroughOf, type WalkthroughArguments } from '@crewstead/core/protocol';
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import EmptyState from '#lib/components/EmptyState.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { listWalks, readWalk, type WalkEntry } from './api.ts';
  const workspace = useWorkspace();
  let list = $state<WalkEntry[]>();
  let error = $state('');
  let opened = $state<{ entry: WalkEntry; data: WalkthroughArguments }>();
  $effect(() => {
    listWalks(workspace.context).then(
      (found) => (list = found),
      (cause) => (error = cause instanceof Error ? cause.message : 'Could not load walkthroughs.'),
    );
  });
  async function open(entry: WalkEntry) {
    error = '';
    try {
      const data = walkthroughOf(await readWalk(entry.chat, entry.item, workspace.context));
      if (data) opened = { entry, data };
      else error = 'This walkthrough cannot be read.';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The walkthrough did not open.';
    }
  }
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
</script>

<section class="settings-section" aria-label="Walkthroughs">
  <SettingsHeading page title="Walkthroughs">
    Step-by-step explanations the chats made.
  </SettingsHeading>
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  {#if list?.length}
    <div class="settings-card">
      <ul aria-label="Walkthroughs">
        {#each list as entry (`${entry.chat}:${entry.item}`)}
          <li class="link-row">
            <button type="button" onclick={() => open(entry)}>
              <BookOpen size={16} aria-hidden="true" />
              <span class="row-name">{entry.title}</span>
              <span class="row-meta"
                ><span>{entry.steps} {entry.steps === 1 ? 'step' : 'steps'}</span><span
                  >{day(entry.createdAt)}</span
                ></span
              >
            </button>
            <a
              class="icon-button"
              title={entry.chatTitle}
              aria-label={`Open the chat ${entry.chatTitle}`}
              href={resolve('/sessions/[id]', { id: entry.chat })}><MessageSquare size={14} /></a
            >
          </li>
        {/each}
      </ul>
    </div>
  {:else if list}
    <EmptyState text="No walkthroughs yet. Ask a chat to explain something step by step." />
  {:else if !error}
    <div class="settings-card"><LoadingRows label="Loading walkthroughs" /></div>
  {/if}
</section>
{#if opened}
  {#await import('./WalkViewer.svelte') then loaded}
    {@const Viewer = loaded.default}
    <Viewer
      data={opened.data}
      store="walk:{opened.entry.item}"
      close={() => (opened = undefined)}
    />
  {/await}
{/if}

<script lang="ts">
  import '@crewstead/ui/walkthrough.css';
  import '@crewstead/ui/settings-cards.css';
  import { BookOpen, MessageSquare } from '@lucide/svelte';
  import { resolve } from '$app/paths';
  import type { WalkthroughArguments } from '@crewstead/core/protocol';
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import EmptyState from '#lib/components/EmptyState.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { showError } from '#lib/notices.svelte.ts';
  import { listWalks, loadWalk, type WalkEntry } from './api.ts';
  import { askInChat } from './ask.ts';
  const workspace = useWorkspace();
  let list = $state<WalkEntry[]>();
  let failed = $state(false);
  let opened = $state<{ entry: WalkEntry; data: WalkthroughArguments }>();
  $effect(() => {
    listWalks(workspace.context).then(
      (found) => (list = found),
      (cause: unknown) => {
        failed = true;
        showError(cause, 'Could not load walkthroughs.');
      },
    );
  });
  async function open(entry: WalkEntry) {
    try {
      opened = { entry, data: await loadWalk(entry, workspace.context) };
    } catch (cause) {
      showError(cause, 'The walkthrough did not open.');
    }
  }
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
</script>

<section class="settings-section" aria-label="Walkthroughs">
  <SettingsHeading page title="Walkthroughs">
    Step-by-step explanations the chats made.
  </SettingsHeading>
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
  {:else if !failed}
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
      ask={(text) => askInChat(workspace, opened!.entry.chat, opened!.entry.item, text)}
    />
  {/await}
{/if}

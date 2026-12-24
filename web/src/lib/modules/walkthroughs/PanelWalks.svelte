<script lang="ts">
  import '@crewstead/ui/walkthrough.css';
  import { BookOpen } from '@lucide/svelte';
  import {
    WALKTHROUGH_TOOL,
    type Session,
    type WalkthroughArguments,
  } from '@crewstead/core/protocol';
  import PanelSection from '#lib/components/panel/PanelSection.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { listWalks, loadWalk, type WalkEntry } from './api.ts';
  let { session, full = false }: { session: Session; full?: boolean } = $props();
  const workspace = useWorkspace();
  let list = $state<WalkEntry[]>([]);
  let error = $state('');
  let opened = $state<{ entry: WalkEntry; data: WalkthroughArguments }>();
  // Read again when the chat changes or a walkthrough in it comes, finishes or goes.
  const cards = $derived(
    `${session.id}|${session.items
      .filter((item) => item.toolName === WALKTHROUGH_TOOL)
      .map((item) => `${item.id}:${item.status}`)
      .join(',')}`,
  );
  $effect(() => {
    const [chat] = cards.split('|');
    const context = workspace.context;
    let current = true;
    listWalks(context, chat).then(
      (found) => current && (list = found),
      () => current && (list = []),
    );
    return () => (current = false);
  });
  async function open(entry: WalkEntry) {
    error = '';
    try {
      opened = { entry, data: await loadWalk(entry, workspace.context) };
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The walkthrough did not open.';
    }
  }
</script>

<PanelSection
  id="walkthroughs"
  label="Walkthroughs in this chat"
  title="Walkthroughs"
  icon={BookOpen}
  count={list.length || undefined}
  empty={!list.length}
>
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  <ul class="panel-list panel-subagents">
    {#each full ? list : list.slice(0, 6) as entry (entry.item)}
      <li>
        <button type="button" onclick={() => open(entry)}>
          <span class="panel-subagent-text">
            <span class="panel-subagent-title">{entry.title}</span>
            <small>{entry.steps} {entry.steps === 1 ? 'step' : 'steps'}</small>
          </span>
        </button>
      </li>
    {/each}
  </ul>
</PanelSection>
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

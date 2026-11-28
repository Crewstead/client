<script lang="ts">
  import { BookOpen } from '@lucide/svelte';
  import { WALKTHROUGH_TOOL, walkthroughOf, type Session } from '@crewstead/core/protocol';
  import PanelSection from '#lib/components/panel/PanelSection.svelte';
  import RowMenu from '#lib/components/RowMenu.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { deleteItem, deleteWalk } from './api.ts';
  let { session }: { session: Session } = $props();
  const workspace = useWorkspace();
  let failed = $state('');
  async function remove(item: string) {
    failed = '';
    try {
      await deleteWalk(session.id, item, workspace.context);
    } catch (error) {
      failed = error instanceof Error ? error.message : 'The walkthrough was not deleted.';
    }
  }
  // The cards the chat shows, newest first; a long walkthrough is read only when opened.
  const walks = $derived(
    session.items
      .filter((item) => item.toolName === WALKTHROUGH_TOOL && item.status === 'completed')
      .toReversed(),
  );
  let openId = $state<string>();
  const opened = $derived(walks.find((item) => item.id === openId));
  const data = $derived(opened ? walkthroughOf(opened.arguments) : undefined);
</script>

<!-- The chat's walkthroughs, so one shown long ago opens without scrolling back to its card. -->
<PanelSection
  id="walkthroughs"
  label="Walkthroughs in this chat"
  title="Walkthroughs"
  icon={BookOpen}
  count={walks.length || undefined}
  empty={!walks.length}
>
  <ul class="panel-list panel-subagents panel-walks">
    {#each walks as walk (walk.id)}
      <li>
        <button type="button" title={walk.text} onclick={() => (openId = walk.id)}>
          <span class="panel-subagent-text">
            <span class="panel-subagent-title">{walk.text}</span>
          </span>
        </button>
        <RowMenu
          label={`Settings for ${walk.text}`}
          title={walk.text}
          items={[deleteItem(() => remove(walk.id))]}
        />
      </li>
    {/each}
  </ul>
  {#if failed}<p class="error-banner" role="alert">{failed}</p>{/if}
</PanelSection>
{#if opened && data}
  {#await import('./WalkViewer.svelte') then loaded}
    {@const Viewer = loaded.default}
    <!-- The same place in it as its card in the chat keeps. -->
    <Viewer {data} store="walk:{opened.id}" close={() => (openId = undefined)} />
  {/await}
{/if}

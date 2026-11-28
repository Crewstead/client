<script lang="ts">
  import { BookOpen } from '@lucide/svelte';
  import { WALKTHROUGH_TOOL, walkthroughOf, type Session } from '@crewstead/core/protocol';
  import PanelSection from '#lib/components/panel/PanelSection.svelte';
  let { session }: { session: Session } = $props();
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
  <ul class="panel-list panel-subagents">
    {#each walks as walk (walk.id)}
      <li>
        <button type="button" title={walk.text} onclick={() => (openId = walk.id)}>
          <span class="panel-subagent-text">
            <span class="panel-subagent-title">{walk.text}</span>
          </span>
        </button>
      </li>
    {/each}
  </ul>
</PanelSection>
{#if opened && data}
  {#await import('./WalkViewer.svelte') then loaded}
    {@const Viewer = loaded.default}
    <!-- The same place in it as its card in the chat keeps. -->
    <Viewer {data} store="walk:{opened.id}" close={() => (openId = undefined)} />
  {/await}
{/if}

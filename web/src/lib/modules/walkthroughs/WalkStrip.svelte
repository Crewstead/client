<script lang="ts">
  import type { WalkActor } from '@crewstead/core/protocol';
  let {
    actors,
    flow,
    waiting,
  }: {
    actors: WalkActor[];
    /** Who talks to whom at this step, in order. */
    flow: string[];
    /** Sides whose technical name is not shown yet: the slide that explains it comes later. */
    waiting: string[];
  } = $props();
  const linked = (a: string, b: string) =>
    flow.some(
      (side, at) =>
        at > 0 && [side, flow[at - 1]].includes(a) && [side, flow[at - 1]].includes(b) && a !== b,
    );
</script>

<!-- Who talks to whom: one box per side, a link between neighbours, an arc from the first to the last. -->
<div class="walk-who" class:crowded={actors.length > 3}>
  <div
    class="walk-row"
    style:grid-template-columns={actors
      .map(() => 'minmax(max-content, 1fr)')
      .join(' var(--walk-link) ')}
  >
    {#if actors.length > 2}
      <!-- The arc is drawn in three pieces, so its ends stay over the middles of the first and last box. -->
      {@const on = linked(actors[0]!.id, actors.at(-1)!.id)}
      <i class="walk-arc first" class:on></i><i class="walk-arc middle" class:on></i><i
        class="walk-arc last"
        class:on
      ></i>
    {/if}
    {#each actors as actor, index (actor.id)}
      {#if index}<i class="walk-link" class:on={linked(actors[index - 1]!.id, actor.id)}></i>{/if}
      <div class="walk-node" class:on={flow.includes(actor.id)} title={actor.sub}>
        <b>{actor.name}</b><span class:wait={waiting.includes(actor.id)}>{actor.sub ?? ''}</span>
      </div>
    {/each}
  </div>
</div>

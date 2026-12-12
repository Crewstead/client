<script lang="ts">
  import ExploredGroup from './ExploredGroup.svelte';
  import ToolRow from './ToolRow.svelte';
  import { entryId, type TimelineBlock } from './timeline-lines.ts';
  let {
    entries,
    chat,
    decide,
  }: {
    entries: Extract<TimelineBlock, { kind: 'lines' }>['entries'];
    chat?: string | undefined;
    decide: (id: string, decision: 'approve' | 'reject' | 'approve-all') => Promise<boolean>;
  } = $props();
</script>

<!-- One block, so that over a background picture its lines share one surface, without seams. -->
<div class="tool-lines">
  {#each entries as entry (entryId(entry))}<div class="tool-row">
      {#if entry.kind === 'explored'}<ExploredGroup items={entry.items} />{:else}<ToolRow
          item={entry.item}
          {chat}
          {decide}
        />{/if}
    </div>{/each}
</div>

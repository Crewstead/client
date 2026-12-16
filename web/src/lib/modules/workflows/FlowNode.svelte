<script lang="ts">
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  import { CircleCheck, CirclePlay, Hand, ScanEye, Sparkles } from '@lucide/svelte';
  import type { FlowNode } from './graph-flow.ts';
  let { data, selected }: NodeProps<FlowNode> = $props();
  const node = $derived(data.node);
</script>

<!-- One node on the canvas: Start and End as small pills, steps and waits as cards. -->
{#if node.kind === 'start' || node.kind === 'end'}
  <div class="wf-node wf-terminal" class:selected>
    {#if node.kind === 'start'}<CirclePlay size={14} />Start{:else}<CircleCheck size={14} />End{/if}
  </div>
{:else}
  <div class="wf-node" class:selected class:wf-wait={node.kind === 'wait'}>
    <span class="wf-node-title"
      >{#if node.kind === 'wait'}<Hand size={13} />{:else if node.fresh}<ScanEye
          size={13}
        />{:else}<Sparkles size={13} />{/if}<span>{node.title}</span></span
    >
    {#if node.prompt}<span class="wf-node-prompt">{node.prompt}</span>{/if}
    {#if node.outcomes?.length}<span class="wf-node-outcomes"
        >{#each node.outcomes as outcome (outcome)}<span class="pill">{outcome}</span>{/each}</span
      >{/if}
  </div>
{/if}
{#if node.kind !== 'start'}<Handle type="target" position={Position.Left} />{/if}
{#if node.kind !== 'end'}<Handle type="source" position={Position.Right} />{/if}

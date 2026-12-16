<script lang="ts">
  import { Trash2 } from '@lucide/svelte';
  import OptionPicker from '#lib/components/OptionPicker.svelte';
  import type { FlowEdge } from './graph-flow.ts';
  let {
    edge,
    outcomes,
    change,
    remove,
  }: {
    edge: FlowEdge;
    /** The outcomes of the node it leaves. */
    outcomes: string[];
    change: (data: { when?: string; max?: number }) => void;
    remove: () => void;
  } = $props();
  const id = $props.id();
  const data = $derived(edge.data ?? {});
  const options = $derived([
    { value: '', label: 'Any other' },
    ...outcomes.map((outcome) => ({ value: outcome, label: outcome })),
  ]);
  const without = (key: 'when' | 'max') => {
    const next = { ...data };
    delete next[key];
    return next;
  };
</script>

<div class="wf-fields field-grid">
  {#if outcomes.length}<span class="field-label">When</span>
    <OptionPicker
      wide
      label="When"
      value={data.when ?? ''}
      {options}
      onchange={(when) => change(when ? { ...data, when } : without('when'))}
    />{/if}
  <label for={`${id}-max`}>At most</label>
  <input
    id={`${id}-max`}
    type="number"
    min="1"
    max="20"
    placeholder="Any number of times"
    value={data.max ?? ''}
    onchange={(event) => {
      const max = Number(event.currentTarget.value);
      change(max ? { ...data, max } : without('max'));
    }}
  />
</div>
<button type="button" class="button subtle small wf-remove" onclick={remove}
  ><Trash2 size={14} />Remove</button
>

<script lang="ts">
  import { Trash2 } from '@lucide/svelte';
  import type { StepNode, WaitNode } from '@crewstead/core/protocol';
  import OptionPicker from '#lib/components/OptionPicker.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  let {
    node,
    change,
    remove,
  }: {
    node: StepNode | WaitNode;
    change: (node: StepNode | WaitNode) => void;
    remove: () => void;
  } = $props();
  const id = $props.id();
  const workspace = useWorkspace();
  const list = (text: string) =>
    text
      .split(/[,\n]/)
      .map((part) => part.trim())
      .filter(Boolean);
  /** Sets one field; an empty value takes it away. */
  function set<Key extends string>(key: Key, value: unknown) {
    const next = { ...node } as Record<string, unknown>;
    const empty =
      value === undefined ||
      value === '' ||
      value === false ||
      (Array.isArray(value) && !value.length);
    if (empty) delete next[key];
    else next[key] = value;
    change(next as StepNode | WaitNode);
  }
  const models = $derived([
    { value: '', label: 'The chat’s model' },
    ...(workspace.catalog?.models ?? []).map((model) => ({ value: model.id, label: model.label })),
  ]);
  const checks = $derived(node.kind === 'step' ? (node.checks ?? {}) : {});
  function setCheck(key: 'banned' | 'fileWritten', value: unknown) {
    const next = { ...checks, [key]: value } as Record<string, unknown>;
    if (!value || (Array.isArray(value) && !value.length)) delete next[key];
    set('checks', Object.keys(next).length ? next : undefined);
  }
</script>

<div class="wf-fields field-grid">
  <label for={`${id}-title`}>Name</label>
  <input
    id={`${id}-title`}
    value={node.title}
    maxlength="80"
    onchange={(event) => set('title', event.currentTarget.value.trim() || node.title)}
  />
  <label for={`${id}-prompt`} class="wf-wide"
    >{node.kind === 'wait' ? 'Question' : 'Instruction'}</label
  >
  <textarea
    id={`${id}-prompt`}
    class="wf-wide"
    rows={node.kind === 'wait' ? 3 : 9}
    value={node.prompt}
    placeholder={node.kind === 'step' ? 'What to do. {{input}}, {{Step 1.items}}…' : ''}
    oninput={(event) => set('prompt', event.currentTarget.value)}></textarea>
  <label for={`${id}-outcomes`}>{node.kind === 'wait' ? 'Buttons' : 'Outcomes'}</label>
  <input
    id={`${id}-outcomes`}
    value={(node.outcomes ?? []).join(', ')}
    placeholder={node.kind === 'wait' ? 'Yes, Redo' : 'passed, failed'}
    onchange={(event) => set('outcomes', list(event.currentTarget.value))}
  />
  {#if node.kind === 'step'}
    <label for={`${id}-fresh`}>Fresh context</label>
    <input
      id={`${id}-fresh`}
      type="checkbox"
      class="switch"
      checked={!!node.fresh}
      onchange={(event) => {
        const fresh = event.currentTarget.checked;
        const next = { ...node, fresh } as StepNode;
        if (!fresh) {
          delete next.fresh;
          delete next.modelId;
        }
        change(next);
      }}
    />
    {#if node.fresh}<span class="field-label">Model</span>
      <OptionPicker
        wide
        label="Step model"
        value={node.modelId ?? ''}
        options={models}
        onchange={(value) => set('modelId', value || undefined)}
      />{/if}
    <label for={`${id}-min`}>Results</label>
    <span class="wf-range">
      <input
        id={`${id}-min`}
        type="number"
        min="0"
        max="20"
        aria-label="At least"
        placeholder="min"
        value={node.results?.min ?? ''}
        onchange={(event) => {
          const min = Number(event.currentTarget.value);
          if (!event.currentTarget.value) set('results', undefined);
          else set('results', { min, max: Math.max(min, node.results?.max ?? min, 1) });
        }}
      />–<input
        type="number"
        min="1"
        max="20"
        aria-label="At most"
        placeholder="max"
        value={node.results?.max ?? ''}
        onchange={(event) => {
          const max = Number(event.currentTarget.value);
          if (!event.currentTarget.value) set('results', undefined);
          else set('results', { min: Math.min(node.results?.min ?? max, max), max });
        }}
      />
    </span>
    <label for={`${id}-banned`}>Banned words</label>
    <input
      id={`${id}-banned`}
      value={(checks.banned ?? []).join(', ')}
      onchange={(event) => setCheck('banned', list(event.currentTarget.value))}
    />
    <label for={`${id}-file`}>Must write a file</label>
    <input
      id={`${id}-file`}
      type="checkbox"
      class="switch"
      checked={!!checks.fileWritten}
      onchange={(event) => setCheck('fileWritten', event.currentTarget.checked)}
    />
    <label for={`${id}-retries`}>Retries</label>
    <input
      id={`${id}-retries`}
      type="number"
      min="0"
      max="5"
      value={node.retries ?? 2}
      onchange={(event) => {
        const retries = Number(event.currentTarget.value);
        set('retries', retries === 2 ? undefined : retries);
      }}
    />
  {/if}
</div>
<button type="button" class="button subtle small wf-remove" onclick={remove}
  ><Trash2 size={14} />Remove</button
>

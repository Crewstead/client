<script lang="ts">
  import { untrack } from 'svelte';
  import { Plus, X } from '@lucide/svelte';
  let {
    vars,
    change,
  }: {
    vars: Record<string, string>;
    change: (vars: Record<string, string>) => void;
  } = $props();
  const NAME = /^[\p{L}_][\p{L}\p{N}_-]{0,39}$/u;
  // Edited here from the values it opened with; each change goes back through `change`.
  let rows = $state(untrack(() => Object.entries(vars).map(([name, value]) => ({ name, value }))));
  /** Rows with a valid, unrepeated name become the workflow's variables. */
  function save() {
    const next: Record<string, string> = {};
    for (const row of rows)
      if (NAME.test(row.name.trim()) && !(row.name.trim() in next))
        next[row.name.trim()] = row.value;
    change(next);
  }
</script>

<!-- With nothing picked on the canvas: the variables a run starts with. -->
<h2 class="wf-side-title">Variables</h2>
<p class="wf-side-note">
  Steps use them as <code>{'{{$name}}'}</code>; models change them as a run goes.
</p>
<ul class="wf-vars">
  {#each rows as row, index (index)}
    <li>
      <input
        aria-label="Variable name"
        placeholder="name"
        maxlength="40"
        class:invalid={row.name.trim() !== '' && !NAME.test(row.name.trim())}
        bind:value={row.name}
        onchange={save}
      />
      <textarea
        aria-label={`Value of ${row.name || 'variable'}`}
        placeholder="Starting value"
        rows="2"
        bind:value={row.value}
        onchange={save}></textarea>
      <button
        type="button"
        class="icon-button"
        aria-label={`Remove ${row.name || 'variable'}`}
        onclick={() => {
          rows = rows.filter((_, at) => at !== index);
          save();
        }}><X size={14} /></button
      >
    </li>
  {/each}
</ul>
<button
  type="button"
  class="button subtle small"
  onclick={() => (rows = [...rows, { name: '', value: '' }])}><Plus size={14} />Variable</button
>

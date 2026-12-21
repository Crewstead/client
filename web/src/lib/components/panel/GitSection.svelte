<script lang="ts">
  import { ChevronDown, ChevronRight } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  let {
    label,
    count,
    pane = false,
    actions,
    children,
  }: {
    label: string;
    /** Shown as a badge at the end of the header. */
    count?: number | undefined;
    /** A view's pane (REPOSITORIES, CHANGES) rather than a group of files inside one. */
    pane?: boolean;
    /** Buttons that show on the header while it is pointed at. */
    actions?: Snippet;
    children: Snippet;
  } = $props();
  let folded = $state(false);
</script>

<!-- A part of the Source Control view that folds under its header, as VS Code's panes and groups. -->
<div class="scm-group" class:scm-pane={pane} role="group" aria-label={label}>
  <div class="scm-row scm-group-head">
    <button
      type="button"
      class="scm-main"
      aria-expanded={!folded}
      onclick={() => (folded = !folded)}
      >{#if folded}<ChevronRight size={16} />{:else}<ChevronDown size={16} />{/if}<span
        class="scm-label">{label}</span
      ></button
    >
    {@render actions?.()}
    {#if count}<span class="scm-count">{count}</span>{/if}
  </div>
  {#if !folded}{@render children()}{/if}
</div>

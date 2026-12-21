<script lang="ts">
  import { Check } from '@lucide/svelte';
  import type { MenuItem } from './RowMenu.svelte';
  let {
    items,
    open = true,
    close,
  }: {
    items: MenuItem[];
    /** While false (the menu folded away), a destructive item asking again stops asking. */
    open?: boolean;
    close: () => void;
  } = $props();
  /** The label of the destructive item asking again. */
  let confirming = $state<string>();
  $effect(() => {
    if (!open) confirming = undefined;
  });
  function choose(item: MenuItem) {
    if (item.confirm && confirming !== item.label) {
      confirming = item.label;
      return;
    }
    close();
    void item.run();
  }
</script>

<!-- A menu's items (RowMenu's "…", ContextMenu's right click): ticks, hints, asking again. -->
{#each items as item, index (`${index}:${item.label}`)}
  <button
    class="menu-item"
    role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
    aria-checked={item.checked}
    class:danger={!!item.confirm}
    disabled={item.disabled}
    title={item.hint}
    onclick={() => choose(item)}
    ><span class="menu-text"
      ><span>{confirming === item.label ? item.confirm : item.label}</span>{#if item.hint}<small
          >{item.hint}</small
        >{/if}</span
    >{#if item.checked}<Check class="menu-check" size={14} />{/if}</button
  >
{/each}

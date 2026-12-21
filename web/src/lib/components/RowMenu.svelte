<script lang="ts">
  import { Ellipsis } from '@lucide/svelte';
  import Dropdown from './Dropdown.svelte';
  import MenuItems from './MenuItems.svelte';
  import '@crewstead/ui/row-menu.css';
  import RowMenuSheet from './RowMenuSheet.svelte';

  /** A choice that is on or off, or one action (destructive ones confirm first). */
  export interface MenuItem {
    label: string;
    /** On or off: shown with a tick, toggled on click. */
    checked?: boolean;
    disabled?: boolean;
    /** Why it is disabled, or what it does. */
    hint?: string;
    /** Destructive: asks again in the menu ("Remove? Its files stay."). */
    confirm?: string;
    run: () => unknown;
  }
  let {
    label,
    items,
    disabled = false,
    title,
  }: {
    label: string;
    items: MenuItem[];
    disabled?: boolean;
    /** The sheet's heading on touch screens; the label by default. */
    title?: string;
  } = $props();
  /** Touch screens get the items as a sheet from the bottom instead. */
  let sheet = $state(false);
  let open = $state(false);
</script>

<!-- A row's settings, folded behind "…" instead of a row of switches. -->
<Dropdown
  class="row-menu"
  triggerClass="icon-button"
  align="end"
  role="menu"
  {label}
  {disabled}
  bind:open
  pressed={() => {
    if (!matchMedia('(hover: none)').matches) return false;
    sheet = true;
    return true;
  }}
>
  {#snippet trigger()}<Ellipsis size={16} />{/snippet}
  {#snippet children(close)}<MenuItems {items} {open} {close} />{/snippet}
</Dropdown>
{#if sheet}<RowMenuSheet title={title ?? label} {items} close={() => (sheet = false)} />{/if}

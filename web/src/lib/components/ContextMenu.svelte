<script lang="ts">
  import { placeAt } from '#lib/keep-in-view.ts';
  import MenuItems from './MenuItems.svelte';
  import RowMenuSheet from './RowMenuSheet.svelte';
  import type { MenuItem } from './RowMenu.svelte';
  import '@crewstead/ui/dropdown.css';
  import '@crewstead/ui/row-menu.css';
  let {
    label,
    items,
    at,
    close,
  }: {
    /** The menu's name, e.g. "Shop"; the heading of its sheet on touch screens. */
    label: string;
    items: MenuItem[];
    /** Where the right click was, in the window. */
    at: { x: number; y: number };
    close: () => void;
  } = $props();
  /** Touch screens get the items as a sheet from the bottom, as RowMenu does. */
  const sheet = matchMedia('(hover: none)').matches;
  let panel = $state<HTMLElement>();
  /** Shown over everything at the pointer, its first item focused for the keyboard. */
  function show(menu: HTMLElement) {
    menu.showPopover();
    placeAt(menu, new DOMRect(at.x, at.y, 0, 0), { offset: 2 });
    menu.querySelector<HTMLElement>('.menu-item:not(:disabled)')?.focus({ preventScroll: true });
  }
  // Scrolling anything moves the place it was opened for away from the menu.
  $effect(() => {
    if (sheet) return;
    window.addEventListener('scroll', close, { capture: true, passive: true });
    return () => window.removeEventListener('scroll', close, { capture: true });
  });
  /** Up and down move between items, as in the system's menus. */
  function move(event: KeyboardEvent) {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step || !panel) return;
    event.preventDefault();
    const all = [...panel.querySelectorAll<HTMLElement>('.menu-item:not(:disabled)')];
    const index = all.indexOf(document.activeElement as HTMLElement);
    all[(index + step + all.length) % all.length]?.focus();
  }
</script>

<!-- Like the system's own menus: anything else pressed, Escape, scrolling or leaving the window closes it. -->
<svelte:window
  onpointerdown={(event) => {
    if (!sheet && !(event.target instanceof Node && panel?.contains(event.target))) close();
  }}
  onkeydown={(event) => {
    if (!sheet && event.key === 'Escape') close();
  }}
  onresize={() => !sheet && close()}
  onblur={() => !sheet && close()}
/>
{#if sheet}
  <RowMenuSheet title={label} {items} {close} />
{:else}
  <div
    bind:this={panel}
    class="dropdown-panel context-menu"
    popover="manual"
    role="menu"
    tabindex="-1"
    aria-label={label}
    onkeydown={move}
    oncontextmenu={(event) => event.preventDefault()}
    {@attach show}
  >
    <MenuItems {items} {close} />
  </div>
{/if}

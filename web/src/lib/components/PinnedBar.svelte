<script lang="ts">
  import { PinOff } from '@lucide/svelte';
  import type { PinnedMessage } from '@crewstead/core/protocol';
  import '@crewstead/ui/pinned-bar.css';
  let {
    pins,
    jump,
    unpin,
  }: {
    /** In the chat's order. */
    pins: PinnedMessage[];
    jump: (id: string) => void;
    unpin: (id: string) => void;
  } = $props();
  // The newest pin shows first; each click goes to the one shown and shows the one before it.
  let at = $state(0);
  let count = 0;
  $effect(() => {
    if (pins.length !== count) at = pins.length - 1;
    count = pins.length;
  });
  const pin = $derived(pins[Math.min(Math.max(at, 0), pins.length - 1)]);
  function go() {
    if (!pin) return;
    jump(pin.id);
    at = (pins.indexOf(pin) - 1 + pins.length) % pins.length;
  }
</script>

<!-- The chat's pinned messages, one at a time: a click goes to it, then shows the one before. -->
{#if pin}<div class="pinned-bar">
    <div class="pinned-inner">
      <span class="pinned-marks" aria-hidden="true"
        >{#each pins as entry (entry.id)}<i class:current={entry === pin}></i>{/each}</span
      >
      <button class="pinned-text" onclick={go} title="Go to this message"
        ><small
          >Pinned{pins.length > 1 ? ` · ${pins.indexOf(pin) + 1} of ${pins.length}` : ''}</small
        ><span>{pin.text}</span></button
      >
      <button
        class="icon-button"
        aria-label="Unpin message"
        title="Unpin"
        onclick={() => unpin(pin.id)}><PinOff size={15} /></button
      >
    </div>
  </div>{/if}

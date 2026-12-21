<script lang="ts">
  import { PinOff } from '@lucide/svelte';
  import type { PinnedMessage } from '@crewstead/core/protocol';
  import { pinAbove } from './timeline-scroll.ts';
  import '@crewstead/ui/pinned-bar.css';
  let {
    pins,
    viewport,
    below = () => false,
    jump,
    unpin,
  }: {
    /** In the chat's order. */
    pins: PinnedMessage[];
    /** The chat's scroller: the pin shown is the nearest above what shows of it. */
    viewport?: HTMLElement | undefined;
    /** Whether a message not drawn is further down than what is. */
    below?: (id: string) => boolean;
    jump: (id: string) => void;
    unpin: (id: string) => void;
  } = $props();
  let at = $state(0);
  $effect(() => {
    const ids = pins.map((pin) => pin.id);
    at = ids.length - 1;
    if (!viewport) return;
    const scroller = viewport;
    let frame = 0;
    const update = () => {
      frame = 0;
      at = pinAbove(scroller, ids, below);
    };
    const later = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener('scroll', later, { passive: true });
    // Messages drawn above, or growing, move the pins without a scroll.
    const sizes = new ResizeObserver(later);
    sizes.observe(scroller);
    if (scroller.firstElementChild) sizes.observe(scroller.firstElementChild);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      scroller.removeEventListener('scroll', later);
    };
  });
  const pin = $derived(pins[Math.min(Math.max(at, 0), pins.length - 1)]);
  function go() {
    if (!pin) return;
    jump(pin.id);
    // Where the chat cannot scroll to it, the click still moves on to the one before.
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

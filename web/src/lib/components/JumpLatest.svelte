<script lang="ts">
  import { ArrowDown } from '@lucide/svelte';

  /**
   * "Latest messages", just above the prompt box: outside the chat's scroller, so where it shows never
   * depends on the chat's length. The wheel over it scrolls the chat as over any message.
   */
  let {
    viewport,
    unseen,
    onclick,
  }: { viewport: HTMLElement | undefined; unseen: boolean; onclick: () => void } = $props();

  function wheel(event: WheelEvent) {
    if (!viewport) return;
    // The chat's own listeners see it as a wheel over the chat (it lets go of the end, counts as input).
    viewport.dispatchEvent(new WheelEvent('wheel', event));
    const line = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    viewport.scrollBy({ top: event.deltaY * line, left: 0 });
  }
</script>

<div class="jump-dock">
  <button
    class="jump-button button subtle"
    aria-label={unseen ? 'Latest messages, new below' : 'Latest messages'}
    {onclick}
    onwheel={wheel}
    ><ArrowDown size={14} /> Latest messages{#if unseen}<span class="jump-dot" aria-hidden="true"
      ></span>{/if}</button
  >
</div>

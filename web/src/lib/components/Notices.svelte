<script lang="ts">
  import { CircleAlert, X } from '@lucide/svelte';
  import { notices } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/notices.css';
  let layer = $state<HTMLDivElement>();
  const showing = $derived(notices.list.length > 0);
  // In the top layer, so a notice shows over open dialogs too. A dialog opened later goes above it,
  // so a new notice puts the layer back on top; one closing leaves the others where they are.
  $effect(() => {
    void notices.raised;
    if (!layer?.showPopover) return;
    if (layer.matches(':popover-open')) layer.hidePopover();
    if (showing) layer.showPopover();
  });
</script>

<div class="notices" popover="manual" bind:this={layer} role="region" aria-label="Notices">
  {#each notices.list as notice (notice.id)}
    <div
      class="notice"
      role="alert"
      onpointerenter={() => notices.hold(notice.id)}
      onpointerleave={() => notices.resume(notice.id)}
    >
      <CircleAlert size={16} aria-hidden="true" />
      <p>{notice.message}</p>
      <button class="icon-button" aria-label="Close" onclick={() => notices.dismiss(notice.id)}
        ><X size={14} /></button
      >
    </div>
  {/each}
</div>

<script lang="ts">
  import {
    ArrowLeft,
    ArrowRight,
    ExternalLink,
    Maximize2,
    Minimize2,
    MousePointer2,
    RotateCw,
  } from '@lucide/svelte';
  import type { LiveControl } from '@crewstead/core/protocol';
  import LiveAddress from './LiveAddress.svelte';
  let {
    url,
    controlling = $bindable(),
    full = $bindable(),
    direct,
    control,
    go,
    openChat,
  }: {
    url: string;
    /** The watcher's clicks, scrolling and keys go to the page. */
    controlling: boolean;
    /** The browser takes the whole screen. */
    full: boolean;
    /** The desktop app shows its real tab, which takes clicks and keys itself. */
    direct: boolean;
    control: (action: LiveControl) => void;
    go: (typed: string) => Promise<void>;
    openChat: () => void;
  } = $props();
  let address = $state<LiveAddress>();
  /** Puts the cursor in the address bar, for a new tab. */
  export function focusAddress() {
    address?.focus();
  }
</script>

<div class="live-toolbar" role="toolbar" aria-label="Browser controls">
  <button class="icon-button" aria-label="Back" onclick={() => control('back')}
    ><ArrowLeft size={16} /></button
  >
  <button class="icon-button" aria-label="Forward" onclick={() => control('forward')}
    ><ArrowRight size={16} /></button
  >
  <button class="icon-button" aria-label="Reload" onclick={() => control('reload')}
    ><RotateCw size={15} /></button
  >
  <LiveAddress bind:this={address} {url} {go} />
  {#if !direct}<button
      class="button small"
      class:primary={controlling}
      class:subtle={!controlling}
      aria-pressed={controlling}
      title="Click, scroll, type, copy and paste in the page yourself"
      onclick={() => (controlling = !controlling)}
      aria-label={controlling ? 'Stop control' : 'Take control'}
      ><MousePointer2 size={13} /><span class="live-label"
        >{controlling ? 'Stop control' : 'Take control'}</span
      ></button
    >{/if}
  <button class="button subtle small" aria-label="Open chat" onclick={openChat}
    ><ExternalLink size={13} /><span class="live-label">Open chat</span></button
  >
  <button
    class="icon-button"
    aria-label={full ? 'Leave full screen' : 'Full screen'}
    aria-pressed={full}
    onclick={() => (full = !full)}
    >{#if full}<Minimize2 size={15} />{:else}<Maximize2 size={15} />{/if}</button
  >
</div>

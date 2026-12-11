<script lang="ts">
  import { Pin, PinOff } from '@lucide/svelte';
  import type { ChatActions } from './chat-actions.ts';
  let { id, actions }: { id: string; actions: ChatActions } = $props();
  const pinned = $derived(actions.pinned.has(id));
</script>

<!-- Pins a prompt or an answer to the chat's top, or takes its pin off. -->
<button
  class="icon-button"
  aria-label={pinned ? 'Unpin message' : 'Pin message'}
  title={pinned ? 'Unpin' : 'Pin to the top of the chat'}
  onclick={() => actions.pin(id, !pinned)}
  >{#if pinned}<PinOff size={14} />{:else}<Pin size={14} />{/if}</button
>

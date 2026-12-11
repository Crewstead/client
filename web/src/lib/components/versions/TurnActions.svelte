<script lang="ts">
  import { GitBranch, RotateCcw } from '@lucide/svelte';
  import CopyButton from './CopyButton.svelte';
  import PinButton from './PinButton.svelte';
  import type { ChatActions } from './chat-actions.ts';
  let {
    text,
    lastId,
    pinId,
    actions,
  }: {
    /** The turn's answer: its replies' text, without tool calls. */
    text: string;
    /** The turn's last item, which a retry and a fork go from. */
    lastId: string;
    /** The turn's last reply with text, which pinning the answer pins. */
    pinId?: string | undefined;
    actions: ChatActions;
  } = $props();
</script>

<!-- Under an answer: copy it, write it again, go on from it in a new chat, or pin it. -->
<span class="message-action-buttons">
  {#if text}<CopyButton {text} label="Copy response" />{/if}
  <button
    class="icon-button"
    aria-label="Regenerate response"
    title="Regenerate response"
    disabled={actions.disabled}
    onclick={() => actions.again(lastId)}><RotateCcw size={14} /></button
  >
  <button
    class="icon-button"
    aria-label="Fork chat from here"
    title="Fork: a new chat from here"
    onclick={() => actions.fork(lastId)}><GitBranch size={14} /></button
  >
  {#if pinId}<PinButton id={pinId} {actions} />{/if}
</span>

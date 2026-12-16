<script lang="ts">
  import { ArrowUp, ListEnd, MicOff, Play, Square } from '@lucide/svelte';
  let {
    busy,
    ready,
    blocked,
    queue,
    stop,
    resume,
  }: {
    busy: boolean;
    /** Something is typed or attached. */
    ready: boolean;
    /** Sending is not possible now (offline, no model, paused or already sending). */
    blocked: boolean;
    /** A message can wait for the running reply to end. */
    queue: boolean;
    stop: () => void;
    /** Goes on with a stopped or failed last reply, as /continue does. */
    resume?: (() => void) | undefined;
  } = $props();
</script>

<!-- The box's send end: voice, continue, queue, stop or send. -->
<div class="composer-send">
  <!-- Voice input has its place here; it does nothing yet. -->
  <button
    type="button"
    class="icon-button composer-mic"
    aria-label="Voice input is not available yet"
    title="Voice input is not available yet"
    aria-disabled="true"><MicOff size={16} /></button
  >
  {#if resume && !busy && !ready}<button
      type="button"
      class="continue-button"
      title="Carry on where the last reply stopped"
      disabled={blocked}
      onclick={resume}><Play size={13} />Continue</button
    >{/if}
  {#if busy && queue && ready}<button
      class="send-button"
      type="submit"
      aria-label="Queue message"
      title="Send when the reply ends"
      disabled={blocked}><ListEnd size={17} /></button
    >{/if}
  {#if busy}<button class="send-button stop" type="button" aria-label="Stop reply" onclick={stop}
      ><Square size={13} fill="currentColor" /></button
    >{:else}<button
      class="send-button"
      type="submit"
      aria-label="Send message"
      disabled={!ready || blocked}><ArrowUp size={18} /></button
    >{/if}
</div>

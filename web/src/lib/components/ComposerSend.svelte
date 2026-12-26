<script lang="ts">
  import { ArrowUp, ListEnd, LoaderCircle, Mic, MicOff, Play, Square } from '@lucide/svelte';
  import { onDestroy } from 'svelte';
  import type { Model } from '@crewstead/core/protocol';
  import { speechModels, VoiceInput } from '#lib/voice/input.svelte.ts';
  import ModelPicker from './ModelPicker.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  let {
    busy,
    ready,
    blocked,
    queue,
    stop,
    resume,
    chat,
    heard,
    failed,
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
    /** The open chat, so what speech costs shows in it. */
    chat?: string | undefined;
    /** Puts the words said so far in the box, replacing the last ones; null when it is over. */
    heard: (text: string | null) => void;
    failed: (message: string) => void;
  } = $props();
  const workspace = useWorkspace();
  let send = $state<HTMLDivElement>();
  const voice = new VoiceInput((text) => heard(text));
  let models = $state<Model[]>([]);
  let picked = $state('');
  const KEY = 'crewstead.speech';
  // The one picked last, while it is still offered here; otherwise the first.
  const via = $derived(models.find((model) => model.id === picked) ?? models[0]);
  $effect(() => {
    const context = workspace.context;
    models = [];
    void speechModels(context).then((found) => {
      if (context !== workspace.context) return;
      models = found;
      picked = localStorage.getItem(KEY) ?? '';
    });
  });
  $effect(() => {
    if (picked) localStorage.setItem(KEY, picked);
  });
  onDestroy(() => voice.cancel());
  // However it ends (a click, Escape, the time limit), the box stops replacing words.
  let was = voice.state;
  $effect(() => {
    if (voice.state === 'idle' && was !== 'idle') heard(null);
    was = voice.state;
  });
  async function speak() {
    failed('');
    try {
      if (voice.state === 'idle' && via) await voice.start(workspace.context, via.id, chat);
      else if (voice.state === 'recording') await voice.stop();
    } catch (error) {
      failed(error instanceof Error ? error.message : 'Voice input failed.');
    }
  }
</script>

<svelte:window
  onsubmit={(event) => {
    // Sending takes the box as it is: the recording stops, and what it was still making out is dropped.
    if (voice.state !== 'idle' && send?.closest('form') === event.target) voice.cancel();
  }}
  onkeydown={(event) => {
    if (event.key === 'Escape' && voice.state === 'recording') {
      event.preventDefault();
      heard('');
      voice.cancel();
    }
  }}
/>

<!-- The box's send end: voice, then queue, stop, continue (in send's place while the box is empty) or send. -->
<div class="composer-send" bind:this={send}>
  {#if voice.state === 'recording'}<div class="composer-wave" aria-hidden="true">
      {#each voice.levels as level, index (index)}<span
          style:height="{Math.max(2, Math.round(level * 20))}px"
        ></span>{/each}
    </div>
    <button
      type="button"
      class="icon-button composer-mic recording"
      aria-label="Stop voice input"
      title="Stop · Escape drops it"
      onclick={speak}><Mic size={16} /></button
    >{:else if voice.state === 'working'}<span class="icon-button composer-mic" role="status"
      ><LoaderCircle size={16} class="spin" aria-label="Finishing what you said" /></span
    >{:else if via}<ModelPicker
      {models}
      bind:value={() => via.id, (id) => (picked = id)}
      label="Choose voice input model"
    /><button
      type="button"
      class="icon-button composer-mic ready"
      aria-label="Speak"
      title="Speak"
      onclick={speak}><Mic size={16} /></button
    >{:else}<button
      type="button"
      class="icon-button composer-mic"
      aria-label="Voice input needs Soniox connected"
      title="Voice input needs Soniox connected"
      aria-disabled="true"><MicOff size={16} /></button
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
    >{:else if resume && !ready}<button
      class="send-button"
      type="button"
      aria-label="Continue"
      title="Carry on where the last reply stopped"
      disabled={blocked}
      onclick={resume}><Play size={15} fill="currentColor" /></button
    >{:else}<button
      class="send-button"
      type="submit"
      aria-label="Send message"
      disabled={!ready || blocked}><ArrowUp size={18} /></button
    >{/if}
</div>

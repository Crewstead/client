<script lang="ts">
  import { Check, Copy } from '@lucide/svelte';
  import { copyText } from '#lib/clipboard.ts';
  import '@crewstead/ui/providers.css';
  /** One line of text to copy (a command, a token), with its copy button. */
  let { text, label }: { text: string; label: string } = $props();
  let copied = $state(false);
  async function copy() {
    await copyText(text);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
</script>

<span class="copy-line"
  ><code>{text}</code><button class="icon-button" aria-label={label} onclick={copy}
    >{#if copied}<Check size={14} />{:else}<Copy size={14} />{/if}</button
  ></span
>

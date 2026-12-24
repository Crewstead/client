<script lang="ts">
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { walkByNumber } from './api.ts';
  import WalkCard from './WalkCard.svelte';
  let { ref, chat }: { ref: string; chat: string } = $props();
  const workspace = useWorkspace();
  // The card is read from the hub, so one the page has not loaded (earlier in a long chat) shows too.
  const found = $derived(walkByNumber(chat, ref, workspace.context));
</script>

<!-- `[walkthrough:n]` in a reply: the chat's card number n, as the model placed it. -->
{#await found then item}<WalkCard {item} {chat} />{:catch}<p>[walkthrough:{ref}]</p>{/await}

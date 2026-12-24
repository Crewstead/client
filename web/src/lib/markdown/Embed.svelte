<script lang="ts">
  import { useEmbeds } from './embeds.ts';
  let { kind, ref, text }: { kind: string; ref: string; text: string } = $props();
  const current = useEmbeds();
  const embeds = $derived(current?.());
  const view = $derived(embeds?.view(kind));
</script>

<!-- A module's element the text places, e.g. a walkthrough card; the mark itself where none is. -->
{#if view && embeds}
  {#await view() then loaded}
    {@const View = loaded.default}
    <div class="md-embed"><View {ref} chat={embeds.chat} /></div>
  {:catch}<p>{text}</p>
  {/await}
{:else}<p>{text}</p>{/if}

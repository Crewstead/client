<script lang="ts">
  import { getAllContexts, mount, unmount, type Snippet } from 'svelte';
  import Layer from './Layer.svelte';
  let { children }: { children: Snippet } = $props();
  const context = getAllContexts();
  // Mounted as its own root at the end of <body>, with this component's contexts, rather than moved
  // there: Svelte removes a block's nodes by walking from its first to its last, so a node taken out
  // of its place would break that. Events still reach it (Svelte listens on the document as well).
  $effect(() => {
    const layer = mount(Layer, { target: document.body, props: { children }, context });
    return () => void unmount(layer);
  });
</script>

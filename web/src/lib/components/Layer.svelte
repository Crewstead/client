<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<!-- What Portal.svelte shows at the end of the page: its snippet, mounted on its own. -->
{@render children()}

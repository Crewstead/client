<script lang="ts">
  import { projectIconUrl } from '#lib/project-icons.ts';
  import { initials } from './sidebar-places.ts';
  let { id, name, icon }: { id: string; name: string; icon?: string | undefined } = $props();
  // The project's own icon once it is here; its initials meanwhile, and when it has none.
  let url = $state<string>();
  $effect(() => {
    url = undefined;
    if (!icon) return;
    let current = true;
    void projectIconUrl(id, icon).then((found) => current && (url = found));
    return () => (current = false);
  });
</script>

{#if url}<img class="project-mark" src={url} alt="" />{:else}{initials(name)}{/if}

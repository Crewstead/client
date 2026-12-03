<script lang="ts">
  import { projectIconUrl, type ProjectIconImage } from '#lib/project-icons.ts';
  import { initials } from './sidebar-places.ts';
  let { id, name, icon }: { id: string; name: string; icon?: string | undefined } = $props();
  // The project's own icon once it is here; its initials meanwhile, and when it has none.
  let image = $state<ProjectIconImage>();
  $effect(() => {
    image = undefined;
    if (!icon) return;
    let current = true;
    void projectIconUrl(id, icon).then((found) => current && (image = found));
    return () => (current = false);
  });
</script>

{#if image}<img
    class="project-mark"
    class:full={image.full}
    class:framed={!!image.background}
    style:background={image.background}
    src={image.url}
    alt=""
  />{:else}{initials(name)}{/if}

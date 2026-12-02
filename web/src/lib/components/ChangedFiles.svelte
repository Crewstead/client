<script lang="ts">
  import { ChevronRight, FileDiff } from '@lucide/svelte';
  import type { ChangedFile } from './timeline-entries.ts';
  import ChangeList from './ChangeList.svelte';
  let { files }: { files: ChangedFile[] } = $props();
  const added = $derived(files.reduce((sum, file) => sum + file.added, 0));
  const removed = $derived(files.reduce((sum, file) => sum + file.removed, 0));
</script>

<!-- What a finished reply changed, file by file; each edit's diff stays on its own card above. Several
  files fold into one line, closed until opened. -->
{#snippet counts()}<span class="diff-count"><ins>+{added}</ins> <del>−{removed}</del></span
  >{/snippet}
{#if files.length === 1}
  <section class="changed-files" aria-label="Changed files">
    <header><FileDiff size={14} /><code>{files[0]!.path}</code>{@render counts()}</header>
  </section>
{:else}
  <details class="changed-files" aria-label="Changed files">
    <summary
      ><ChevronRight size={13} class="tool-line-chevron" /><FileDiff size={14} /><span
        >{files.length} files changed</span
      >{@render counts()}</summary
    >
    <div class="changed-files-list"><ChangeList {files} /></div>
  </details>
{/if}

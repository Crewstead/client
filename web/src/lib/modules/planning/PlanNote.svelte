<script lang="ts">
  import { getContext } from 'svelte';
  import { LoaderCircle } from '@lucide/svelte';
  import Markdown from '#lib/markdown/Markdown.svelte';
  import { readNote } from './api.ts';
  import { showError } from '#lib/notices.svelte.ts';
  let { file }: { file: string } = $props();
  /** Which plan this is, set by the plan page. */
  const place = getContext<{ project: string; folder: string }>('plan-place');
  let content = $state<string>();
  let failed = $state(false);
  // Read when the element opens, not with the page: notes can be long.
  $effect(() => {
    void readNote(place.project, place.folder, file)
      .then((note) => (content = note.content))
      .catch((cause: unknown) => {
        failed = true;
        showError(cause, 'Could not read the note.');
      });
  });
</script>

<code>{file}</code>
{#if content === undefined}{#if !failed}<span
      class="plan-note-loading"
      role="status"
      aria-label="Reading the note"><LoaderCircle size={14} /></span
    >{/if}
{:else}<div class="markdown plan-full plan-note-text"><Markdown text={content} /></div>{/if}

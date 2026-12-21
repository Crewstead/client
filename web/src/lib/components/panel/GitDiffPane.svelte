<script lang="ts">
  import { Minus, Plus, X } from '@lucide/svelte';
  import type { GitFile } from '@crewstead/core/protocol';
  import DiffView from '../DiffView.svelte';
  import { gitDiff } from './git-changes.svelte.ts';
  let {
    project,
    file,
    staged,
    stage,
    close,
  }: {
    project: string;
    file: GitFile;
    staged: boolean;
    /** Stages the file, or unstages it when it is staged. */
    stage: () => void;
    close: () => void;
  } = $props();
  let diff = $state<{ diff: string; cut: boolean }>();
  let error = $state('');
  $effect(() => {
    diff = undefined;
    error = '';
    gitDiff(project, file, staged)
      .then((answer) => (diff = answer))
      .catch((cause) => (error = cause instanceof Error ? cause.message : 'Could not read it.'));
  });
  const at = $derived(file.path.lastIndexOf('/'));
  // As VS Code names a diff's tab: the file, then which side of the index it shows.
  const side = $derived(staged ? 'Index' : file.status === 'U' ? 'Untracked' : 'Working Tree');
  const body = $derived(
    diff?.diff.replace(
      /^(diff --git|index |new file|deleted file|old mode|new mode|similarity|rename ).*\n/gm,
      '',
    ),
  );
  /** Lies over the conversation, as a diff opens in VS Code's editor area, and follows its size. */
  function over(node: HTMLElement) {
    const main = document.querySelector<HTMLElement>('.conversation-main');
    if (!main) return;
    const place = () => {
      const box = main.getBoundingClientRect();
      Object.assign(node.style, {
        top: `${box.top}px`,
        left: `${box.left}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
      });
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(main);
    window.addEventListener('resize', place);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) close();
    };
    window.addEventListener('keydown', escape);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('keydown', escape);
    };
  }
</script>

<!-- One changed file's diff, where the conversation is, until closed. -->
<section class="scm-diff" aria-label={`${file.path} (${side})`} {@attach over}>
  <header>
    <span class="scm-diff-title"
      >{file.path.slice(at + 1)} ({side}){#if at > 0}<span class="scm-folder"
          >{file.path.slice(0, at)}</span
        >{/if}</span
    >
    {#if file.status !== 'C'}<button
        type="button"
        class="icon-button"
        aria-label={staged ? 'Unstage Changes' : 'Stage Changes'}
        title={staged ? 'Unstage Changes' : 'Stage Changes'}
        onclick={stage}
        >{#if staged}<Minus size={16} />{:else}<Plus size={16} />{/if}</button
      >{/if}
    <button type="button" class="icon-button" aria-label="Close" title="Close" onclick={close}
      ><X size={16} /></button
    >
  </header>
  {#if error}
    <p class="panel-empty failed" role="alert">{error}</p>
  {:else if body !== undefined && !body.trim()}
    <p class="panel-empty">No text changes.</p>
  {:else if body !== undefined}
    <DiffView diff={body} numbers />
    {#if diff?.cut}<p class="panel-empty">The rest of this diff is too long to show.</p>{/if}
  {/if}
</section>

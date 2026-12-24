<script lang="ts">
  import { Columns2, Minus, Plus, X } from '@lucide/svelte';
  import type { GitFile } from '@crewstead/core/protocol';
  import GitDiff from './GitDiff.svelte';
  import type { GitRepo } from './git-changes.svelte.ts';
  let {
    repo,
    file,
    staged,
    stage,
    close,
  }: {
    repo: GitRepo;
    file: GitFile;
    staged: boolean;
    /** Stages the file, or unstages it when it is staged. */
    stage: () => void;
    close: () => void;
  } = $props();
  let diff = $state<{ diff: string; cut: boolean }>();
  let error = $state('');
  const SPLIT_KEY = 'crewstead-diff-split';
  /** The old file beside the new, as VS Code's diff editor; remembered on this device. */
  let split = $state(read());
  function read() {
    try {
      return localStorage.getItem(SPLIT_KEY) === '1';
    } catch {
      return false;
    }
  }
  function toggle() {
    split = !split;
    try {
      localStorage.setItem(SPLIT_KEY, split ? '1' : '0');
    } catch {
      // For this window only.
    }
  }
  $effect(() => {
    diff = undefined;
    error = '';
    repo
      .diff(file, staged)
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
    <button
      type="button"
      class="icon-button"
      class:active={split}
      aria-label="Side by side"
      aria-pressed={split}
      title={split ? 'Inline view' : 'Side by side'}
      onclick={toggle}><Columns2 size={16} /></button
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
    <GitDiff diff={body} path={file.path} {split} />
    {#if diff?.cut}<p class="panel-empty">The rest of this diff is too long to show.</p>{/if}
  {/if}
</section>

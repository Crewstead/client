<script lang="ts">
  import {
    ChevronDown,
    ChevronRight,
    File,
    FileCode,
    FileImage,
    FileJson,
    FileText,
    Minus,
    Plus,
    Undo2,
  } from '@lucide/svelte';
  import type { GitFile } from '@crewstead/core/protocol';
  import { SvelteSet } from 'svelte/reactivity';
  import { listNodes, treeNodes } from './git-tree.ts';
  let {
    label,
    files,
    staged,
    tree,
    selected,
    open,
    stage,
    discard,
  }: {
    label: string;
    files: GitFile[];
    staged: boolean;
    tree: boolean;
    /** The file whose diff is open, as "<staged>:<path>". */
    selected?: string | undefined;
    open: (file: GitFile) => void;
    /** Stages these paths, or unstages them in the staged group. */
    stage: (paths: string[]) => void;
    /** Discards these paths' changes (never offered for staged ones). */
    discard: (paths: string[], files: GitFile[]) => void;
  } = $props();
  let folded = $state(false);
  const closed = new SvelteSet<string>();
  const nodes = $derived(tree ? treeNodes(files, closed) : listNodes(files));
  const named = {
    M: 'Modified',
    A: 'Added',
    D: 'Deleted',
    R: 'Renamed',
    U: 'Untracked',
    C: 'Conflict',
  };
  const iconOf = (name: string) => {
    const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
    if (/^(json|jsonc|yaml|yml|toml)$/.test(ext)) return FileJson;
    if (/^(md|txt|rst|log)$/.test(ext)) return FileText;
    if (/^(png|jpe?g|gif|svg|webp|ico|avif)$/.test(ext)) return FileImage;
    if (
      /^(ts|tsx|js|jsx|mjs|cjs|svelte|vue|py|rs|go|java|kt|c|cc|cpp|h|cs|rb|php|sh|css|html)$/.test(
        ext,
      )
    )
      return FileCode;
    return File;
  };
  const toggle = (key: string) => {
    if (!closed.delete(key)) closed.add(key);
  };
  const all = $derived(files.map((file) => file.path));
</script>

{#snippet actions(paths: string[], subjects: GitFile[], what: string)}
  <span class="scm-actions">
    {#if staged}<button
        type="button"
        class="scm-action"
        aria-label={`Unstage ${what}`}
        title={`Unstage ${what}`}
        onclick={(event) => {
          event.stopPropagation();
          stage(paths);
        }}><Minus size={15} /></button
      >{:else}<button
        type="button"
        class="scm-action"
        aria-label={`Discard ${what}`}
        title={`Discard ${what}`}
        onclick={(event) => {
          event.stopPropagation();
          discard(paths, subjects);
        }}><Undo2 size={15} /></button
      ><button
        type="button"
        class="scm-action"
        aria-label={`Stage ${what}`}
        title={`Stage ${what}`}
        onclick={(event) => {
          event.stopPropagation();
          stage(paths);
        }}><Plus size={15} /></button
      >{/if}
  </span>
{/snippet}

<!-- One group of VS Code's Source Control view: its header, then its files as a list or a tree. -->
<div class="scm-group" role="group" aria-label={label}>
  <div class="scm-row scm-group-head">
    <button
      type="button"
      class="scm-main"
      aria-expanded={!folded}
      onclick={() => (folded = !folded)}
      >{#if folded}<ChevronRight size={16} />{:else}<ChevronDown size={16} />{/if}<span
        class="scm-label">{label}</span
      ></button
    >
    {@render actions(all, files, 'All Changes')}
    <span class="scm-count">{files.length}</span>
  </div>
  {#if !folded}
    <ul class="scm-files">
      {#each nodes as node (node.key)}
        {#if node.kind === 'folder'}
          {@const subjects = files.filter((file) => node.paths.includes(file.path))}
          <li class="scm-row" style:--depth={node.depth + 1}>
            <button
              type="button"
              class="scm-main"
              aria-expanded={!closed.has(node.key)}
              onclick={() => toggle(node.key)}
              >{#if closed.has(node.key)}<ChevronRight size={16} />{:else}<ChevronDown
                  size={16}
                />{/if}<span class="scm-name">{node.name}</span></button
            >
            {@render actions(node.paths, subjects, 'Changes')}
          </li>
        {:else}
          {@const Icon = iconOf(node.name)}
          <li
            class={`scm-row scm-file status-${node.file.status}`}
            class:selected={selected === `${staged}:${node.file.path}`}
            style:--depth={node.depth + 1}
          >
            <button
              type="button"
              class="scm-main"
              title={`${node.file.path} • ${named[node.file.status]}`}
              onclick={() => open(node.file)}
              ><Icon size={15} /><span class="scm-name">{node.name}</span>{#if node.folder}<span
                  class="scm-folder">{node.folder}</span
                >{/if}</button
            >
            {@render actions([node.file.path], [node.file], 'Changes')}
            <span class="git-status" aria-label={named[node.file.status]}>{node.file.status}</span>
          </li>
        {/if}
      {/each}
    </ul>
  {/if}
</div>

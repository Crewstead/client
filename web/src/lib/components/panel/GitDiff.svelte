<script lang="ts">
  import '@crewstead/ui/diff.css';
  import '@crewstead/ui/markdown.css';
  import { SvelteSet } from 'svelte/reactivity';
  import { ChevronsUpDown } from '@lucide/svelte';
  import { highlight, type CodeLine } from '#lib/markdown/highlight.ts';
  import {
    diffRows,
    opened,
    paintDiff,
    splitRows,
    type DiffFold,
    type DiffLine,
  } from './git-diff.ts';
  let { diff, path, split = false }: { diff: string; path: string; split?: boolean } = $props();
  const rows = $derived(diffRows(diff));
  const open = new SvelteSet<number>();
  const shown = $derived(opened(rows, open));
  const pairs = $derived(split ? splitRows(shown) : []);
  // Coloured once the grammar loads; until then the lines show plain.
  let painted = $state.raw(new Map<DiffLine, CodeLine>());
  $effect(() => {
    const all = rows;
    const language = path.split('.').at(-1) ?? '';
    let current = true;
    painted = new Map();
    void paintDiff(all, language, highlight).then((done) => current && (painted = done));
    return () => (current = false);
  });
  const mark = { same: ' ', add: '+', del: '-' };
</script>

{#snippet code(
  line: DiffLine,
)}{#each painted.get(line) ?? [{ content: line.text }] as token, index (index)}<span
      style:color={token.color}
      style:font-style={token.fontStyle === 1 ? 'italic' : undefined}>{token.content}</span
    >{/each}{/snippet}

{#snippet fold(row: DiffFold)}{#if row.lines.length}<button
      type="button"
      class="diff-fold"
      onclick={() => open.add(row.id)}
      ><ChevronsUpDown size={12} />{row.count} hidden {row.count === 1 ? 'line' : 'lines'}</button
    >{:else}<span class="diff-fold">{row.count} lines not sent</span>{/if}{/snippet}

<!-- A changed file as VS Code's diff editor shows it: in one column, or the old file beside the new. -->
{#if split}
  <div class="diff-split" aria-label="Changes">
    {#each ['left', 'right'] as const as side (side)}
      <pre
        class="diff-view numbered diff-code"
        aria-label={side === 'left'
          ? 'Before'
          : 'After'}>{#each pairs as row, index (index)}{#if row.kind === 'fold'}{@render fold(
              row,
            )}{:else}{@const line = row[side]}{#if line}<span
                class={line.kind === 'same' ? '' : line.kind}
                ><i aria-hidden="true">{side === 'left' ? line.old : line.now}</i>{@render code(
                  line,
                )}</span
              >{:else}<span class="fill"></span>{/if}{/if}{/each}</pre>
    {/each}
  </div>
{:else}
  <pre
    class="diff-view numbered diff-code"
    aria-label="Changes">{#each shown as row, index (index)}{#if row.kind === 'fold'}{@render fold(
          row,
        )}{:else}<span class={row.kind === 'same' ? '' : row.kind}
          ><i aria-hidden="true">{row.old ?? ''}</i><i aria-hidden="true">{row.now ?? ''}</i>{mark[
            row.kind
          ]}{@render code(row)}</span
        >{/if}{/each}</pre>
{/if}

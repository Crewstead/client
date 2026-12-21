<script lang="ts">
  import '@crewstead/ui/diff.css';
  let { diff, numbers = false }: { diff: string; numbers?: boolean } = $props();
  // File headers are shown by the card; hunks and lines are shown here.
  const lines = $derived(
    diff
      .replace(/\n$/, '')
      .split('\n')
      .filter((line) => !line.startsWith('--- ') && !line.startsWith('+++ ')),
  );
  const kind = (line: string) =>
    line.startsWith('@@')
      ? 'hunk'
      : line.startsWith('+')
        ? 'add'
        : line.startsWith('-')
          ? 'del'
          : '';
  /** With `numbers`: each line's number before and after the change, as an editor's diff shows them. */
  const numbered = $derived.by(() => {
    let old = 0;
    let now = 0;
    return lines.map((line) => {
      const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
      if (hunk) {
        old = Number(hunk[1]);
        now = Number(hunk[2]);
        return ['', ''];
      }
      if (line.startsWith('\\')) return ['', ''];
      const type = kind(line);
      const pair = [type === 'add' ? '' : String(old), type === 'del' ? '' : String(now)];
      if (type !== 'add') old += 1;
      if (type !== 'del') now += 1;
      return pair;
    });
  });
</script>

<pre
  class="diff-view"
  class:numbered={numbers}
  aria-label="Changes">{#each lines as line, index (index)}<span class={kind(line)}
      >{#if numbers}<i aria-hidden="true">{numbered[index]![0]}</i><i aria-hidden="true"
          >{numbered[index]![1]}</i
        >{/if}{line}</span
    >{/each}</pre>

import type { CodeLine } from '#lib/markdown/highlight.ts';

/** One line of a file's diff, with its number before (`old`) and after (`now`) the change. */
export interface DiffLine {
  kind: 'same' | 'add' | 'del';
  old?: number;
  now?: number;
  text: string;
}
/**
 * Unchanged lines between changes, folded until opened, as VS Code folds them. `lines` is empty when
 * the computer sent only a few lines around each change (an older Crewstead), so it cannot be opened.
 */
export interface DiffFold {
  kind: 'fold';
  id: number;
  count: number;
  lines: DiffLine[];
}
export type DiffRow = DiffLine | DiffFold;
/** A row of the side-by-side view: the old file's line on the left, the new one's on the right. */
export type SplitRow = DiffFold | { kind: 'pair'; left?: DiffLine; right?: DiffLine };

/** Unchanged lines kept in view on each side of a change. */
const CONTEXT = 3;

/** A unified diff's lines, and a fold with no lines where hunks leave lines out. */
function parse(diff: string): DiffRow[] {
  const rows: DiffRow[] = [];
  let old = 0;
  let now = 0;
  let next = 1;
  let id = 0;
  let started = false;
  for (const line of diff.replace(/\n$/, '').split('\n')) {
    if (line.startsWith('--- ') || line.startsWith('+++ ') || line.startsWith('\\')) continue;
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (hunk) {
      old = Number(hunk[1]);
      now = Number(hunk[2]);
      // A file that is new (or emptied) counts from 0 on that side.
      const from = Math.max(old, 1);
      if (from > next) rows.push({ kind: 'fold', id: id++, count: from - next, lines: [] });
      started = true;
      continue;
    }
    if (!started) continue;
    if (line.startsWith('+')) rows.push({ kind: 'add', now: now++, text: line.slice(1) });
    else if (line.startsWith('-')) rows.push({ kind: 'del', old: old++, text: line.slice(1) });
    else rows.push({ kind: 'same', old: old++, now: now++, text: line.slice(1) });
    next = old;
  }
  return rows;
}

/** The diff with long runs of unchanged lines folded, a few kept beside each change. */
export function diffRows(diff: string): DiffRow[] {
  const parsed = parse(diff);
  const rows: DiffRow[] = [];
  let id = parsed.filter((row) => row.kind === 'fold').length;
  let run: DiffLine[] = [];
  const flush = (last: boolean) => {
    const first = !rows.some((row) => row.kind === 'add' || row.kind === 'del');
    const head = first ? 0 : CONTEXT;
    const tail = last ? 0 : CONTEXT;
    if (run.length > head + tail + 1) {
      rows.push(...run.slice(0, head));
      const lines = run.slice(head, run.length - tail);
      rows.push({ kind: 'fold', id: id++, count: lines.length, lines });
      rows.push(...run.slice(run.length - tail));
    } else rows.push(...run);
    run = [];
  };
  for (const row of parsed) {
    if (row.kind === 'same') {
      run.push(row);
      continue;
    }
    // Lines left out by the computer end a run as a change does: context stays on both sides.
    flush(false);
    rows.push(row);
  }
  flush(true);
  return rows;
}

/** The rows with the opened folds' lines in their place. */
export function opened(rows: DiffRow[], open: ReadonlySet<number>): DiffRow[] {
  return rows.flatMap((row) => (row.kind === 'fold' && open.has(row.id) ? row.lines : [row]));
}

/** Side by side: removed lines beside the added ones that took their place, as VS Code pairs them. */
export function splitRows(rows: DiffRow[]): SplitRow[] {
  const out: SplitRow[] = [];
  let removed: DiffLine[] = [];
  let added: DiffLine[] = [];
  const flush = () => {
    for (let at = 0; at < Math.max(removed.length, added.length); at++)
      out.push({ kind: 'pair', left: removed[at], right: added[at] });
    removed = [];
    added = [];
  };
  for (const row of rows) {
    if (row.kind === 'del') removed.push(row);
    else if (row.kind === 'add') added.push(row);
    else {
      flush();
      out.push(row.kind === 'fold' ? row : { kind: 'pair', left: row, right: row });
    }
  }
  flush();
  return out;
}

/** Each line's coloured pieces: the old file's for removed lines, the new file's for the rest. */
export async function paintDiff(
  rows: DiffRow[],
  language: string,
  highlight: (text: string, language: string) => Promise<CodeLine[] | undefined>,
) {
  const lines = rows.flatMap((row) => (row.kind === 'fold' ? row.lines : [row]));
  const before = lines.filter((line) => line.kind !== 'add');
  const after = lines.filter((line) => line.kind !== 'del');
  const [old, now] = await Promise.all([
    highlight(before.map((line) => line.text).join('\n'), language),
    highlight(after.map((line) => line.text).join('\n'), language),
  ]);
  const painted = new Map<DiffLine, CodeLine>();
  const strip = (line: CodeLine | undefined) => line?.filter((token) => token.content !== '\n');
  before.forEach((line, at) => {
    const tokens = strip(old?.[at]);
    if (tokens && line.kind === 'del') painted.set(line, tokens);
  });
  after.forEach((line, at) => {
    const tokens = strip(now?.[at]);
    if (tokens) painted.set(line, tokens);
  });
  return painted;
}

import type { TimelineItem } from '@crewstead/core/protocol';
import { kindOf } from './tool-kinds.ts';
import type { TimelineEntry } from './timeline-entries.ts';

type LineEntry = Extract<TimelineEntry, { kind: 'item' | 'explored' }>;
/** What the timeline draws, with tool lines that follow each other as one block. */
export type TimelineBlock =
  | Exclude<TimelineEntry, { kind: 'explored' }>
  | { kind: 'lines'; id: string; entries: LineEntry[] };

/** A call shown as one line that opens, not as a card; `asking`: it waits for the owner's answer. */
export function isToolLine(item: TimelineItem, asking: boolean) {
  const kind = kindOf(item.toolName);
  return (
    (kind === 'read' && !item.approvalId) || ((kind === 'chat' || kind === 'command') && !asking)
  );
}

export const entryId = (entry: TimelineBlock | LineEntry) =>
  entry.kind === 'item' ? entry.item.id : entry.id;

/** The message or call is in this block. */
export function holds(block: TimelineBlock | LineEntry, id: string): boolean {
  if (block.kind === 'item') return block.item.id === id;
  if (block.kind === 'explored') return block.items.some((item) => item.id === id);
  return block.kind === 'lines' && block.entries.some((entry) => holds(entry, id));
}

/**
 * Joins tool lines that follow each other. `own`: a tool drawn its own way (a question, a module's
 * card), so not as a line.
 */
export function joinLines(
  entries: TimelineEntry[],
  own: (item: TimelineItem) => boolean,
): TimelineBlock[] {
  const blocks: TimelineBlock[] = [];
  for (const entry of entries) {
    const line =
      entry.kind === 'explored' ||
      (entry.kind === 'item' &&
        entry.item.role === 'tool' &&
        !own(entry.item) &&
        isToolLine(
          entry.item,
          entry.item.status === 'pending' && !!entry.item.approvalId && !entry.item.answered,
        ));
    if (!line) {
      blocks.push(entry as TimelineBlock);
      continue;
    }
    const last = blocks.at(-1);
    if (last?.kind === 'lines') last.entries.push(entry as LineEntry);
    else
      blocks.push({
        kind: 'lines',
        id: `lines-${entryId(entry as LineEntry)}`,
        entries: [entry as LineEntry],
      });
  }
  return blocks;
}

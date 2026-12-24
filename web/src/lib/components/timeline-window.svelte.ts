/**
 * Which of a long chat's entries are drawn: a run of them, up to the chat's end, or after a jump to a
 * message further up, up to a little below it. Drawing hundreds of replies at once took seconds.
 */
import { entryId, type TimelineBlock } from './timeline-lines.ts';

/** Entries drawn as a chat opens or goes back to its end. */
const FIRST = 40;
/** Entries drawn above and below a message jumped to. */
const ABOVE = 5;
const BELOW = 20;

export class DrawnWindow {
  /** Entries drawn, counted up from the last one drawn. */
  size = $state(FIRST);
  /** The last entry drawn while it is not the chat's last: after a jump up the chat. */
  until = $state<string>();

  constructor(private entries: () => TimelineBlock[]) {}

  /** Just past the last entry drawn. */
  get end() {
    const list = this.entries();
    const at = this.until ? list.findIndex((entry) => entryId(entry) === this.until) : -1;
    return at < 0 ? list.length : at + 1;
  }

  get start() {
    return Math.max(0, this.end - this.size);
  }

  /** Draws `count` more below, up to the chat's end. */
  down(count: number) {
    const list = this.entries();
    const end = this.end;
    const next = Math.min(list.length, end + count);
    this.size += next - end;
    this.until = next < list.length ? entryId(list[next - 1]!) : undefined;
  }

  /** Draws entry `at` with a few above it and some below, unless it is drawn already. */
  around(at: number) {
    if (at >= this.start && at < this.end) return;
    const list = this.entries();
    const end = Math.min(list.length, at + BELOW);
    this.until = end < list.length ? entryId(list[end - 1]!) : undefined;
    this.size = end - at + ABOVE;
  }

  /** Keeps what is drawn as it is while entries are added after the last one. */
  hold() {
    const last = this.entries().at(-1);
    if (last) this.until = entryId(last);
  }

  /** Back to the chat's latest entries. */
  latest() {
    this.until = undefined;
    this.size = FIRST;
  }
}

/** Calls `draw` as `node` comes within `margin` of what shows of `root`; returns what stops it. */
export function near(
  root: HTMLElement,
  node: HTMLElement | undefined,
  margin: string,
  draw: () => void,
) {
  if (!node) return;
  const watcher = new IntersectionObserver(
    (seen) => seen.some((entry) => entry.isIntersecting) && draw(),
    { root, rootMargin: margin },
  );
  watcher.observe(node);
  return () => watcher.disconnect();
}

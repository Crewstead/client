import { tick, untrack } from 'svelte';
import type { TimelineItem } from '@crewstead/core/protocol';
import { holds, type TimelineBlock } from './timeline-lines.ts';
import { showItem } from './timeline-scroll.ts';
import type { DrawnWindow } from './timeline-window.svelte.ts';

/** What the chat holds now, read on every change. */
export interface Seek {
  /** The message asked for, and what makes each ask new (the same pin can be gone to again). */
  target: string | undefined;
  key: string;
  items: TimelineItem[];
  entries: TimelineBlock[];
  /** Messages not loaded before and after the loaded ones. */
  earlier: number;
  later: boolean;
  loadEarlier?: ((count?: number) => Promise<void>) | undefined;
  loadAround?: ((id: string) => Promise<void>) | undefined;
}

export interface SeekParts {
  drawn: DrawnWindow;
  viewport: () => HTMLElement | undefined;
  /** Stops the chat following its end. */
  release: () => void;
}

/**
 * Shows a message asked for (a pin, a search hit): draws it with what follows it, scrolls to it and
 * marks it. One not loaded loads as a piece around it where the chat can (`loadAround`); else earlier
 * messages load a page at a time.
 */
export function seekMessage(state: () => Seek, parts: SeekParts) {
  let seeking = $state(false);
  // What was loaded for: a load that did not bring the message is not asked for again.
  let sought = '';
  // The message the window was last drawn around, and scrolled to: once, so the reader can scroll away.
  let placed = '';
  let focused = '';
  $effect(() => {
    const { target, key, items, entries, earlier, later, loadAround, loadEarlier } = state();
    if (!target) return;
    if ((earlier || later) && !items.some((item) => item.id === target)) {
      // A piece around the message loads once for each ask: after the reader leaves it, the message
      // is not loaded again. Without pieces, earlier pages load one after another until it comes.
      const from = loadAround ? key : `${key}:${items[0]?.id}`;
      const load = loadAround ? () => loadAround(target) : loadEarlier && (() => loadEarlier(200));
      // A newer piece replaces one still loading (its load is dropped); earlier pages load one at a time.
      if (!load || sought === from || (seeking && !loadAround)) return;
      sought = from;
      seeking = true;
      void load().finally(() => (seeking = false));
      return;
    }
    const at = placed === key ? -1 : entries.findIndex((entry) => holds(entry, target));
    if (at < 0) return;
    placed = key;
    untrack(() => parts.drawn.around(at));
  });
  $effect(() => {
    const { target, key, items } = state();
    if (!target || focused === key || !items.some((item) => item.id === target)) return;
    focused = key;
    // Once the window is drawn around it.
    void tick().then(() => {
      const viewport = parts.viewport();
      const node = viewport?.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(target)}"]`);
      if (!viewport || !node) return;
      // The reader asked for this message: the chat stops following to show it.
      parts.release();
      showItem(viewport, node);
      // A message's own bubble is marked, not the whole row; a tool's row is its card.
      const marked = node.classList.contains('tool-row')
        ? node
        : (node.querySelector<HTMLElement>('.message-content, summary') ?? node);
      marked.classList.add('found-item');
      setTimeout(() => marked.classList.remove('found-item'), 2_400);
    });
  });
}

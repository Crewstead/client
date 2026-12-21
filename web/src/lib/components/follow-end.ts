/** The rules for following the end of the chat (follow-end.svelte.ts), kept apart to be tested. */

export type ScrollState = { top: number; height: number; view: number };
/** Within this many px of the end counts as at the end. */
export const END = 48;
/** How recent the reader's input must be for a move up to count as theirs. */
export const INPUT_MS = 500;

/**
 * What one scroll means for following. A move up lets go only when the reader gave input just before
 * and the chat did not shrink: the page's own moves (scroll anchoring as entries above are drawn, earlier
 * entries loading, a part collapsing) never let go.
 */
export function scrolled(
  before: ScrollState,
  now: ScrollState,
  input: boolean,
): 'release' | 'follow' | 'keep' {
  if (input && now.top < before.top - 1 && now.height >= before.height) return 'release';
  if (now.top >= before.top && now.height - now.top - now.view <= END) return 'follow';
  return 'keep';
}

/** The button's way back: a glide within three screens, at once beyond that or with reduced motion. */
export function jumpKind(distance: number, view: number, reduced: boolean): 'smooth' | 'instant' {
  return !reduced && distance <= 3 * view ? 'smooth' : 'instant';
}

import { describe, expect, it } from 'vitest';
import { jumpKind, scrolled } from '../../web/src/lib/components/follow-end.ts';

// A chat 2000px tall in a 500px view, at its end.
const end = { top: 1500, height: 2000, view: 500 };

describe('following the end of the chat', () => {
  it('lets go when the reader moves up', () => {
    expect(scrolled(end, { ...end, top: 1498 }, true)).toBe('release');
  });
  it('keeps following when the page moved up by itself', () => {
    expect(scrolled(end, { ...end, top: 1400 }, false)).not.toBe('release');
  });
  it('ignores a move up from the chat shrinking', () => {
    expect(scrolled(end, { top: 1300, height: 1800, view: 500 }, true)).not.toBe('release');
  });
  it('ignores a rounding move of a pixel', () => {
    expect(scrolled(end, { ...end, top: 1499 }, true)).not.toBe('release');
  });
  it('follows again on scrolling down to within 48px of the end', () => {
    const above = { ...end, top: 1000 };
    expect(scrolled(above, { ...end, top: 1452 }, true)).toBe('follow');
    expect(scrolled(above, { ...end, top: 1451 }, true)).toBe('keep');
  });
  it('follows when pinned to the end after growing', () => {
    expect(scrolled(end, { top: 1700, height: 2200, view: 500 }, false)).toBe('follow');
    expect(scrolled(end, end, false)).toBe('follow');
  });
  it('glides back within three screens and jumps beyond them', () => {
    expect(jumpKind(1500, 500, false)).toBe('smooth');
    expect(jumpKind(1501, 500, false)).toBe('instant');
    expect(jumpKind(100, 500, true)).toBe('instant');
  });
});

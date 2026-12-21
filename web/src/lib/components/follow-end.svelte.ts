/**
 * The chat follows its end while the reader is there: as a reply grows, the newest output stays in view.
 * Any move up by the reader lets go at once, and nothing pulls them back; scrolling down to the end, the
 * "Latest messages" button or sending follows again.
 */
import { INPUT_MS, jumpKind, scrolled, type ScrollState } from './follow-end.ts';

export class FollowEnd {
  /** The chat keeps its end in view as it grows. */
  following = $state(true);
  /** Messages changed below while the reader was away from the end (set by the timeline). */
  unseen = $state(false);
  #last: ScrollState;
  #inputAt = 0;
  #pressed = false;

  constructor(
    private viewport: HTMLElement,
    private content: HTMLElement,
    start: boolean,
  ) {
    this.following = start;
    this.#last = this.#read();
  }

  #read(): ScrollState {
    const { scrollTop, scrollHeight, clientHeight } = this.viewport;
    return { top: scrollTop, height: scrollHeight, view: clientHeight };
  }

  /** Keeps the end in view; runs where sizes change, after layout and before paint. */
  #pin = () => {
    if (this.following && !this.#pressed) this.viewport.scrollTop = this.viewport.scrollHeight;
    this.#last = this.#read();
  };

  follow(smooth = false) {
    this.following = true;
    this.unseen = false;
    const { scrollHeight, scrollTop, clientHeight } = this.viewport;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const kind = smooth
      ? jumpKind(scrollHeight - scrollTop - clientHeight, clientHeight, reduced)
      : 'instant';
    if (kind === 'smooth') this.viewport.scrollTo({ top: scrollHeight, behavior: 'smooth' });
    else this.viewport.scrollTop = scrollHeight;
    this.#last = this.#read();
  }

  release() {
    this.following = false;
  }

  /** Starts listening; returns what stops it. */
  attach() {
    const { viewport, content } = this;
    const input = () => (this.#inputAt = performance.now());
    const wheel = (event: WheelEvent) => {
      input();
      if (event.deltaY < 0 && viewport.scrollTop > 0) this.release();
    };
    const scroll = () => {
      const now = this.#read();
      const recent = performance.now() - this.#inputAt < INPUT_MS;
      const meant = scrolled(this.#last, now, recent);
      if (meant === 'release') this.release();
      else if (meant === 'follow') {
        this.following = true;
        this.unseen = false;
      }
      this.#last = now;
    };
    // A press in the chat (selecting text) holds it still; it catches up on release.
    const press = (event: PointerEvent) => {
      if (event.button === 0) this.#pressed = true;
    };
    const lift = () => {
      if (!this.#pressed) return;
      this.#pressed = false;
      this.#pin();
    };
    // Opening a thought, a tool's output or a summary is reading it: the chat stops moving.
    const toggle = (event: Event) => {
      const target = event.target;
      if (
        target instanceof HTMLDetailsElement &&
        target.open &&
        performance.now() - this.#inputAt < INPUT_MS
      )
        this.release();
    };
    const passive = { passive: true } as const;
    viewport.addEventListener('wheel', wheel, passive);
    for (const name of ['touchstart', 'touchmove', 'keydown', 'pointerdown'] as const)
      viewport.addEventListener(name, input, passive);
    viewport.addEventListener('scroll', scroll, passive);
    content.addEventListener('pointerdown', press, passive);
    window.addEventListener('pointerup', lift, passive);
    window.addEventListener('pointercancel', lift, passive);
    content.addEventListener('toggle', toggle, true);
    const sizes = new ResizeObserver(this.#pin);
    sizes.observe(content);
    sizes.observe(viewport);
    this.#pin();
    return () => {
      sizes.disconnect();
      viewport.removeEventListener('wheel', wheel);
      for (const name of ['touchstart', 'touchmove', 'keydown', 'pointerdown'] as const)
        viewport.removeEventListener(name, input);
      viewport.removeEventListener('scroll', scroll);
      content.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', lift);
      window.removeEventListener('pointercancel', lift);
      content.removeEventListener('toggle', toggle, true);
    };
  }
}

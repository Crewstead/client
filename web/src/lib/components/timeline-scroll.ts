/**
 * The wheel over something drawn on top of the chat (its "Latest messages" button) scrolls the chat,
 * as if the button were not there.
 */
export function passWheel(
  event: WheelEvent,
  viewport: HTMLElement,
  wheel: (e: WheelEvent) => void,
) {
  wheel(event);
  const line = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
  const page = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? viewport.clientHeight : 1;
  viewport.scrollBy({ top: event.deltaY * line * page });
}

/**
 * Temporary, to find why a chat ending in questions sometimes jumps up and down every frame: the
 * chat's last few hundred scrolls and size changes, with what the pointer is over. When the scroll
 * turns back and forth six times within a second, or the chat changes size twenty times, they are
 * kept in this browser's storage under `crewstead:scroll-log` (once a minute at most). Nothing leaves
 * the computer.
 */
const KEY = 'crewstead:scroll-log';
const describe = (node: Element | null | undefined) =>
  node ? `${node.tagName.toLowerCase()}.${[...node.classList].join('.')}` : '-';

export function scrollLog(viewport: HTMLElement, content: HTMLElement) {
  const events: string[] = [];
  let lastTop = viewport.scrollTop;
  let direction = 0;
  let turns: number[] = [];
  let resizes: number[] = [];
  let saved = -Infinity;
  const recent = (times: number[], now: number) => [...times.filter((at) => now - at < 1000), now];
  function note(what: string) {
    const hovered = [...document.querySelectorAll(':hover')].at(-1);
    events.push(
      `${Math.round(performance.now())} ${what} top=${viewport.scrollTop} height=${viewport.scrollHeight} ` +
        `view=${viewport.clientHeight} over=${describe(hovered)}`,
    );
    if (events.length > 300) events.shift();
  }
  function keep(reason: string) {
    const now = performance.now();
    if (now - saved < 60_000) return;
    saved = now;
    try {
      const at = new Date().toISOString();
      localStorage.setItem(KEY, JSON.stringify({ at, reason, agent: navigator.userAgent, events }));
    } catch {
      // Storage full or blocked: nothing kept.
    }
  }
  const scrolled = () => {
    note('scroll');
    const step = Math.sign(viewport.scrollTop - lastTop);
    lastTop = viewport.scrollTop;
    if (!step) return;
    if (direction && step !== direction) {
      turns = recent(turns, performance.now());
      if (turns.length >= 6) keep('scroll turns back and forth');
    }
    direction = step;
  };
  const watcher = new ResizeObserver((entries) => {
    note(
      `resize ${entries.map((entry) => `${describe(entry.target)}:${Math.round(entry.contentRect.height)}`).join(' ')}`,
    );
    resizes = recent(resizes, performance.now());
    if (resizes.length >= 20) keep('sizes keep changing');
  });
  watcher.observe(viewport);
  watcher.observe(content);
  viewport.addEventListener('scroll', scrolled, { passive: true });
  return () => {
    watcher.disconnect();
    viewport.removeEventListener('scroll', scrolled);
  };
}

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

/**
 * Scrolls the chat to a message: one taller than what shows of the chat from its start, a shorter one
 * in the middle. What shows is the chat between the pinned bar and the message box, which both cover
 * its edges. Messages off screen stand at a guessed height until drawn: as those the jump passes are
 * drawn the message moves, so it is put back until it stays.
 */
export function showItem(viewport: HTMLElement, node: HTMLElement) {
  const shown = () => {
    const view = viewport.getBoundingClientRect();
    const bar = document.querySelector('.pinned-bar')?.getBoundingClientRect();
    const box = document.querySelector('.composer-frame')?.getBoundingClientRect();
    const top = bar && bar.bottom > view.top && bar.top < view.bottom ? bar.bottom : view.top;
    const bottom = box && box.top > top && box.top < view.bottom ? box.top : view.bottom;
    return { top: top + 12, bottom: bottom - 12 };
  };
  const place = () => {
    const { top, bottom } = shown();
    const at = node.getBoundingClientRect();
    viewport.scrollTop +=
      at.height > bottom - top ? at.top - top : at.top + at.height / 2 - (top + bottom) / 2;
  };
  place();
  let last = node.getBoundingClientRect().top;
  let frames = 0;
  const settle = () => {
    if (Math.abs(node.getBoundingClientRect().top - last) > 1) place();
    last = node.getBoundingClientRect().top;
    if (++frames < 20) requestAnimationFrame(settle);
  };
  requestAnimationFrame(settle);
}

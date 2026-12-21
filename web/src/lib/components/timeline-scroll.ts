/**
 * Scrolls the chat to a message: one taller than what shows of the chat from its start, a shorter one
 * in the middle. What shows is the chat between the pinned bar and the message box, which both cover
 * its edges. Messages off screen stand at a guessed height until drawn: as those the jump passes are
 * drawn the message moves, so it is put back until it stays.
 */
export function showItem(viewport: HTMLElement, node: HTMLElement) {
  const shown = () => {
    const { top, bottom } = shownArea(viewport);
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

/** What shows of the chat, on screen: between the pinned bar and the message box. */
export function shownArea(viewport: HTMLElement) {
  const view = viewport.getBoundingClientRect();
  const bar = document.querySelector('.pinned-bar')?.getBoundingClientRect();
  const box = document.querySelector('.composer-frame')?.getBoundingClientRect();
  const top = bar && bar.bottom > view.top && bar.top < view.bottom ? bar.bottom : view.top;
  const bottom = box && box.top > top && box.top < view.bottom ? box.top : view.bottom;
  return { top, bottom };
}

/**
 * The pin the pinned bar shows: the nearest above what shows of the chat, by its message's top. A pin
 * not drawn is above what is drawn unless `below` says so. With none above, the newest.
 */
export function pinAbove(viewport: HTMLElement, ids: string[], below: (id: string) => boolean) {
  const { top } = shownArea(viewport);
  for (let at = ids.length - 1; at >= 0; at--) {
    const node = viewport.querySelector(`[data-item-id="${CSS.escape(ids[at]!)}"]`);
    if (node ? node.getBoundingClientRect().top < top : !below(ids[at]!)) return at;
  }
  return ids.length - 1;
}

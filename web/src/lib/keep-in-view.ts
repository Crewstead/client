/** Window edge gap for menus, matching the page's narrow-screen gutter. */
const GAP = 12;
/** Between the trigger and its panel. */
const OFFSET = 6;

/**
 * Places a menu shown over everything (`position: fixed` at `--panel-top` and `--panel-left`) at
 * `anchor`: below it (above it when `up`, or for lack of room), lined up with its start or `end`, and
 * shifted sideways rather than past the window's edge. `offset` is the gap from the anchor.
 */
export function placeAt(
  menu: HTMLElement,
  anchor: DOMRect,
  { up = false, end = false, offset = OFFSET }: { up?: boolean; end?: boolean; offset?: number },
) {
  const { width, height } = menu.getBoundingClientRect();
  const room = { above: anchor.top, below: window.innerHeight - anchor.bottom };
  const fits = (space: number) => height + offset + GAP <= space;
  const above = up
    ? fits(room.above) || room.above >= room.below
    : !fits(room.below) && room.above > room.below;
  const top = above ? anchor.top - offset - height : anchor.bottom + offset;
  const start = end ? anchor.right - width : anchor.left;
  const left = Math.max(GAP, Math.min(start, window.innerWidth - GAP - width));
  menu.style.setProperty('--panel-top', `${Math.max(GAP, top)}px`);
  menu.style.setProperty('--panel-left', `${left}px`);
}

/**
 * Shows a dropdown's panel over everything, in the page's top layer (a popover), so a dialog or a
 * scrolling box around it neither clips it nor grows a scrollbar for it. It is placed at its trigger:
 * below it (above it when asked, `up`, or for lack of room), lined up with its start or `end`, and
 * shifted sideways rather than past the window's edge. Attach to the `<details>` element; the panel is
 * its `.dropdown-panel` child with `popover="manual"`.
 */
export function keepInView(details: HTMLDetailsElement) {
  const panel = () => details.querySelector<HTMLElement>(':scope > .dropdown-panel');
  const place = () => {
    const menu = panel();
    if (!menu || !details.open) return;
    const trigger = details.getBoundingClientRect();
    menu.style.setProperty('--trigger-width', `${trigger.width}px`);
    placeAt(menu, trigger, {
      up: menu.classList.contains('up'),
      end: menu.classList.contains('end'),
    });
  };
  const toggle = () => {
    const menu = panel();
    if (!menu?.showPopover) return;
    if (details.open && !menu.matches(':popover-open')) menu.showPopover();
    if (!details.open && menu.matches(':popover-open')) menu.hidePopover();
    place();
  };
  // Kept at its trigger while the page or a box around it scrolls, or the window or panel resizes.
  const resized = new ResizeObserver(place);
  details.addEventListener('toggle', toggle);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, { capture: true, passive: true });
  const menu = panel();
  if (menu) resized.observe(menu);
  return {
    destroy() {
      details.removeEventListener('toggle', toggle);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, { capture: true });
      resized.disconnect();
    },
  };
}

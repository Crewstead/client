/** The desktop app's Browser panel bridge (desktop/src/preload.cts), absent in an ordinary browser. */
interface PanelBridge {
  show(
    key: string,
    bounds: { x: number; y: number; width: number; height: number },
    tab?: string,
  ): Promise<boolean>;
  hide(): Promise<void>;
  watch(
    key: string,
    tab: string | undefined,
    width: number,
    frame: (data: Uint8Array, width: number, height: number) => void,
  ): Promise<(() => void) | undefined>;
}

const bridge = () =>
  (globalThis as { crewsteadDesktop?: { browserPanel?: PanelBridge } }).crewsteadDesktop
    ?.browserPanel;

/** Whether this window is the desktop app, which can show its own browser's tabs in place. */
export const canEmbed = () => !!bridge();

/** How often the tab is asked for again, as the model may switch to another tab meanwhile. */
const RECHECK_MS = 1_500;

/**
 * Keeps the app's tab of a browser (`key`, its `tab` or the current one) over `node` while it is
 * mounted: the app lays the real page on that spot. `shown` hears whether the app has that browser
 * (false: it is on another computer, and the page shows the stream instead). The tab steps aside
 * while a dialog is open over the page, since it would cover it.
 */
export function embedTab(
  node: HTMLElement,
  key: string,
  tab: string | undefined,
  shown: (on: boolean) => void,
) {
  const panel = bridge();
  if (!panel) return () => {};
  let stopped = false;
  let busy = false;
  let again = false;
  async function place() {
    if (stopped) return;
    if (busy) return void (again = true);
    busy = true;
    try {
      const box = node.getBoundingClientRect();
      const covered = !!document.querySelector('dialog[open]');
      if (covered || box.width < 2 || box.height < 2) await panel!.hide();
      else {
        const on = await panel!.show(
          key,
          { x: box.left, y: box.top, width: box.width, height: box.height },
          tab,
        );
        if (!stopped) shown(on);
      }
    } finally {
      busy = false;
      if (again) {
        again = false;
        void place();
      }
    }
  }
  // The spot is read every frame, so the tab moves with it at once: also when something above it
  // grows or shrinks, which neither resizes it nor scrolls. The app is asked only when it moved.
  let spot = '';
  let frame = 0;
  const follow = () => {
    const box = node.getBoundingClientRect();
    const now = `${box.left} ${box.top} ${box.width} ${box.height}`;
    if (now !== spot) {
      spot = now;
      void place();
    }
    frame = requestAnimationFrame(follow);
  };
  const dialogs = new MutationObserver(() => void place());
  dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  const timer = setInterval(() => void place(), RECHECK_MS);
  follow();
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    dialogs.disconnect();
    clearInterval(timer);
    void panel.hide();
  };
}

/**
 * A live picture of the app's tab of a browser (`key`, its `tab` or the current one), `width` page
 * pixels wide, sent by the app straight to this window: for a preview, which stays a picture that
 * keeps its frame and takes no clicks. `shown` hears false when the browser is on another computer.
 */
export function watchTab(
  key: string,
  tab: string | undefined,
  width: number,
  frame: (data: Uint8Array, width: number, height: number) => void,
  shown: (on: boolean) => void,
) {
  const panel = bridge();
  if (!panel) return () => {};
  let stop: (() => void) | undefined;
  let stopped = false;
  void panel
    .watch(key, tab, Math.round(width * devicePixelRatio), frame)
    .catch(() => undefined)
    .then((end) => {
      if (stopped) end?.();
      else {
        stop = end;
        shown(!!end);
      }
    });
  return () => {
    stopped = true;
    stop?.();
  };
}

import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { BrowserTabs } from './browser-tabs.ts';

/** About ten pictures a second; an unchanged page sends none. */
const FRAME_MS = 100;
/** How often the browser's current tab is asked for again, as the model may switch tabs. */
const RECHECK_MS = 1_500;
const MIN_WIDTH = 64;
const MAX_WIDTH = 1920;

/**
 * A small live picture of a tab of this computer's own browser, for the page's previews (the chat's
 * side panel): taken here and sent straight to the window, sharp and without the trip through the
 * hub. Being a picture, it keeps the preview's rounded frame and takes no clicks, unlike the real tab
 * laid over the page (browser-show), which the full view uses.
 */
export function servePreviews(
  fromHub: (event: IpcMainInvokeEvent) => boolean,
  tabs: () => BrowserTabs | undefined,
  currentTab: (key: string, tab: unknown) => Promise<string | undefined>,
) {
  const stops = new Map<number, () => void>();
  let last = 0;
  // Resolves the watch's id, or undefined when that browser is not on this computer.
  ipcMain.handle('browser-watch', async (event, key: unknown, tab: unknown, width: unknown) => {
    const list = tabs();
    if (!fromHub(event) || !list || typeof key !== 'string' || typeof width !== 'number')
      return undefined;
    let target = await currentTab(key, tab);
    if (!target) return undefined;
    const size = Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width)));
    const id = ++last;
    const sender = event.sender;
    let stopped = false;
    stops.set(id, () => (stopped = true));
    void (async () => {
      let sent: Buffer | undefined;
      let checked = Date.now();
      while (!stopped && !sender.isDestroyed()) {
        const started = Date.now();
        if (started - checked > RECHECK_MS) {
          checked = started;
          target = (await currentTab(key, tab)) ?? target;
        }
        const shot = await list.preview(target, size).catch(() => undefined);
        if (shot && !stopped && !sender.isDestroyed() && !sent?.equals(shot.data)) {
          sent = shot.data;
          sender.send('browser-frame', id, shot);
        }
        await new Promise((done) =>
          setTimeout(done, Math.max(0, FRAME_MS - (Date.now() - started))),
        );
      }
      stops.delete(id);
    })();
    return id;
  });
  ipcMain.handle('browser-unwatch', (event, id: unknown) => {
    if (fromHub(event) && typeof id === 'number') stops.get(id)?.();
  });
}

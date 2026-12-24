// The only bridge from page code to the app. The first-run page submits the hub's address with
// `connect` (accepted from that page only); the hub's own pages ask to add a project on this computer
// with `addProject`, which opens the system's folder picker, and follow and install the app's
// updates with `updates`, and hear whether the hub answers with `hub` (accepted from the connected hub
// only; the pages are the app's own interface shown at the hub's address).
// main.ts checks the sender of each.
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('crewsteadDesktop', {
  connect: (address: string) => ipcRenderer.invoke('connect-hub', address) as Promise<string>,
  /**
   * Adds a folder as a project of `workspace`, the one open in the page ("personal" or "org:<id>").
   * Resolves the project's id on this computer (a folder already a project there is that project),
   * 'cancelled', or why it could not be.
   */
  addProject: (workspace?: string) =>
    ipcRenderer.invoke('add-project', workspace) as Promise<{ project: string } | string>,
  /** Asks, in the app's own prompt, to let chats on this hub use this computer. */
  useComputer: () => ipcRenderer.invoke('use-computer') as Promise<void>,
  /** This computer's id at the hub, when the app's computer service is connected to it. */
  thisComputer: () => ipcRenderer.invoke('this-computer') as Promise<string | undefined>,
  /** Turns a whole-computer setting of this computer on or off; '' or why it could not. */
  computerSetting: (key: 'enabled' | 'commands' | 'browser' | 'terminals', on: boolean) =>
    ipcRenderer.invoke('computer-setting', key, on) as Promise<string>,
  /** Brings the app's window forward (shown, restored, focused), as a clicked notification does. */
  showWindow: () => ipcRenderer.invoke('show-window') as Promise<void>,
  /** Calls `listener` when this computer's link to the hub changes (e.g. 'connected'). */
  onComputerState: (listener: (state: string) => void) => {
    const forward = (_event: unknown, state: string) => listener(state);
    ipcRenderer.on('computer-state', forward);
    return () => void ipcRenderer.off('computer-state', forward);
  },
  /**
   * The Browser panel: shows a chat's browser (by its live key, "<computer>:<key>"; its `tab`, else the
   * current one) over `bounds`, in the page's coordinates; false when that browser is not on this
   * computer. `hide` takes it away.
   */
  browserPanel: {
    show: (
      key: string,
      bounds: { x: number; y: number; width: number; height: number },
      tab?: string,
    ) => ipcRenderer.invoke('browser-show', key, bounds, tab) as Promise<boolean>,
    hide: () => ipcRenderer.invoke('browser-hide') as Promise<void>,
    /**
     * A live picture of that browser instead, `width` pixels wide at most: `frame` hears each JPEG
     * and the page's size. Resolves a stop, or undefined when that browser is not on this computer.
     */
    watch: async (
      key: string,
      tab: string | undefined,
      width: number,
      frame: (data: Uint8Array, width: number, height: number) => void,
    ) => {
      const id = (await ipcRenderer.invoke('browser-watch', key, tab, width)) as number | undefined;
      if (id === undefined) return undefined;
      const forward = (
        _event: unknown,
        from: number,
        shot: { data: Uint8Array; width: number; height: number },
      ) => {
        if (from === id) frame(shot.data, shot.width, shot.height);
      };
      ipcRenderer.on('browser-frame', forward);
      return () => {
        ipcRenderer.off('browser-frame', forward);
        void ipcRenderer.invoke('browser-unwatch', id);
      };
    },
  },
  /**
   * Settings → Browser: the browser's sites (`kept`, `remove`), and importing chosen sites' cookies
   * from another browser on this computer (`sources`, `sites`, `import`, which asks first).
   */
  siteData: (op: 'kept' | 'remove' | 'sources' | 'sites' | 'import', args?: unknown) =>
    ipcRenderer.invoke('site-data', op, args) as Promise<unknown>,
  /** Opens this computer's return page for an MCP sign-in (oauth-return.ts): its port, or why not. */
  oauthReturn: () => ipcRenderer.invoke('oauth-return') as Promise<number | string>,
  /** The same for a provider sign-in (Sign in with ChatGPT), whose answer the app hands to the hub. */
  signInReturn: () => ipcRenderer.invoke('sign-in-return') as Promise<number | string>,
  /** Whether the hub answers ('online' or 'offline'; unknown before the first request), and changes. */
  hub: {
    state: () => ipcRenderer.invoke('hub-state') as Promise<string | undefined>,
    onChange: (listener: (state: string) => void) => {
      const forward = (_event: unknown, state: string) => listener(state);
      ipcRenderer.on('hub-state', forward);
      return () => void ipcRenderer.off('hub-state', forward);
    },
  },
  /**
   * Starting with the computer: whether it is on (undefined where this build cannot), or set it and
   * hear the result.
   */
  autostart: (on?: boolean) => ipcRenderer.invoke('autostart', on) as Promise<boolean | undefined>,
  /** The app's updates: what is known, a check now, the restart that installs one, and changes. */
  updates: {
    state: () => ipcRenderer.invoke('update-state') as Promise<unknown>,
    check: () => ipcRenderer.invoke('update-check') as Promise<unknown>,
    restart: () => ipcRenderer.invoke('update-restart') as Promise<void>,
    onChange: (listener: (state: unknown) => void) => {
      const forward = (_event: unknown, state: unknown) => listener(state);
      ipcRenderer.on('update-state', forward);
      return () => void ipcRenderer.off('update-state', forward);
    },
  },
});

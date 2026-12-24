// First: a portable build moves the app's folders before anything uses them.
import { portable } from './portable.ts';
import { app, dialog, ipcMain, Notification, type BrowserWindow, type Rectangle } from 'electron';
import { join } from 'node:path';
import { computerSettings } from '../../daemon/src/computer.ts';
import { machineHome, readConfig } from '../../daemon/src/config.ts';
import { autostartOn, autostartSupported, chooseAutostart, setAutostart } from './autostart.ts';
import { addToLauncher } from './launcher.ts';
import { terminalPath } from './shell-path.ts';
import {
  check,
  checkNow,
  keepUpdated,
  onUpdateState,
  restartToUpdate,
  updateState,
} from './updates.ts';
import { Computer } from './computer.ts';
import { hubOrigin, readSettings, writeSettings } from './settings.ts';
import { serveInterface } from './local-interface.ts';
import { createTray } from './tray.ts';
import { createWindow, stayOn } from './window.ts';
import { BrowserTabs } from './browser-tabs.ts';
import { servePreviews } from './browser-preview.ts';
import { SiteData } from './site-data/index.ts';
import { handOver, openReturn, PORT } from './oauth-return.ts';
import { addProject } from './add-project.ts';

// One app per person: a second start shows the first one's window and ends at once. `quit` would let
// it reach `ready`, where it stopped the first one's computer service as a leftover.
const first = app.requestSingleInstanceLock();
// Windows shows an app's notifications only under the id its Start menu shortcut carries (the
// installer gives it the build's appId); without it they never appear.
if (process.platform === 'win32') app.setAppUserModelId('app.crewstead.desktop');
if (!first) app.exit(0);
// The browser's tabs (browser-tabs.ts) are driven by this computer's service through Chromium's
// DevTools endpoint: on this computer only, at a port Chromium picks and names in a file in the app's
// folder. Tabs not on screen keep working meanwhile.
app.commandLine.appendSwitch('remote-debugging-port', '0');
app.commandLine.appendSwitch('remote-debugging-address', '127.0.0.1');
for (const name of [
  'disable-renderer-backgrounding',
  'disable-backgrounding-occluded-windows',
  'disable-background-timer-throttling',
])
  app.commandLine.appendSwitch(name);
// Being driven over DevTools sets navigator.webdriver, which sites read as a bot; same as fresh.ts.
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');
// On Linux (seen with NVIDIA under Wayland) repainting only the changed part of a tile left pieces of
// old text on screen: a finished "Working" line under "Worked for", an option drawn twice. Changed
// tiles are drawn whole instead.
if (process.platform === 'linux') app.commandLine.appendSwitch('disable-partial-raster');

const assets = join(__dirname, '..', 'assets');
const icon = join(assets, 'icon.png');
const trayIcon = join(assets, 'tray.png');
let window: BrowserWindow;
let tabs: BrowserTabs | undefined;
let quitting = false;
let asked = false;
// The page hears when this computer connects, so it shows it online at once.
const computer = new Computer(
  () => {
    refreshTray();
    if (window && !window.isDestroyed()) window.webContents.send('computer-state', computer.state);
  },
  // The service's browser tools open and draw tabs here.
  async (op, args) => {
    if (!tabs) throw new Error('The Crewstead window is not ready yet.');
    if (op === 'browser-open') return tabs.open();
    if (op === 'browser-capture') {
      const { target, quality, clip } = args as {
        target: string;
        quality: number;
        clip?: Rectangle;
      };
      return (await tabs.capture(target, quality, clip)).toString('base64');
    }
    throw new Error(`Unknown request: ${op}`);
  },
);
let tray: ReturnType<typeof createTray> | undefined;
let reach: ReturnType<typeof serveInterface> | undefined;

const hub = () => readSettings().hub;
function refreshTray() {
  tray?.update(
    updateState().ready,
    computer.state,
    autostartOn(),
    computerSettings(machineHome()).enabled,
  );
}
function show() {
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}
function openHub() {
  const address = hub();
  if (address) void window.loadURL(address);
  else void window.loadFile(join(assets, 'setup.html'));
}

/**
 * Asks once, after the owner signed in, whether chats may use this computer; yes registers it with
 * the hub as that account and starts the service. Asked again only from the tray.
 */
async function offerComputer(force = false) {
  const address = hub();
  if (!address || (asked && !force)) return;
  if (computer.connectedHub() === address && computer.state !== 'removed') return;
  if (!force && readSettings().declined === address) return;
  const signedIn = await window.webContents.session.fetch(`${address}/api/auth/session`);
  if (!signedIn.ok) return;
  asked = true;
  const other = computer.connectedHub();
  const { response } = await dialog.showMessageBox(window, {
    type: 'question',
    buttons: ['Allow', 'Not now'],
    defaultId: 0,
    cancelId: 1,
    title: 'Use this computer',
    message: 'Let chats use this computer?',
    detail:
      `Chats on ${new URL(address).host} could then work in folders you allow here and use Claude ` +
      'Code signed in on this computer. They ask before changing anything.' +
      (other && other !== address ? `\n\nThis computer now works for ${other}; that ends.` : ''),
  });
  if (response !== 0) {
    writeSettings({ declined: address });
    return;
  }
  writeSettings({ declined: undefined });
  try {
    await computer.connect(address);
  } catch (error) {
    dialog.showErrorBox('Could not connect this computer', String((error as Error).message));
  }
}

/**
 * Adds a project on this computer from the folder its owner picks in the system's dialog. Asked by
 * the hub's Settings page; only the hub this computer is connected to may ask.
 */
ipcMain.handle('add-project', async (event, workspace: unknown) => {
  const address = hub();
  const from = event.senderFrame?.url;
  if (!address || !from || new URL(from).origin !== address) return 'Not allowed.';
  if (computer.connectedHub() !== address || computer.state === 'removed')
    return 'Let chats use this computer first (Crewstead asks when you sign in).';
  return addProject(window, computer, workspace);
});

// Updates, for the hub's pages in this window: what is known, a check now, and the restart.
const fromHub = (event: Electron.IpcMainInvokeEvent) => {
  const address = hub();
  const from = event.senderFrame?.url;
  return !!address && !!from && from.startsWith('http') && new URL(from).origin === address;
};
// An MCP sign-in through this computer: the return page the service sends the owner's browser to.
ipcMain.handle('oauth-return', async (event) => {
  const address = hub();
  if (!fromHub(event) || !address) return 'Not allowed.';
  try {
    return await openReturn(address);
  } catch {
    return `Port ${PORT} on this computer is taken by another program.`;
  }
});
// A provider sign-in through this computer: the hub's answer opens in this window.
ipcMain.handle('sign-in-return', async (event) => {
  const address = hub();
  if (!fromHub(event) || !address) return 'Not allowed.';
  const open = (url: string) => {
    void window.loadURL(url);
    show();
  };
  try {
    return await openReturn(address, handOver(window.webContents.session, address, open));
  } catch {
    return `Port ${PORT} on this computer is taken by another program.`;
  }
});
ipcMain.handle('hub-state', (event) => (fromHub(event) ? reach?.state() : undefined));
ipcMain.handle('update-state', (event) => (fromHub(event) ? updateState() : undefined));
ipcMain.handle('update-check', (event) => (fromHub(event) ? check() : undefined));
ipcMain.handle('update-restart', (event) => {
  if (fromHub(event)) restartToUpdate();
});
// Settings → Desktop app: starting with the computer, the same choice as in the tray's menu.
ipcMain.handle('autostart', (event, on: unknown) => {
  if (!fromHub(event) || !autostartSupported()) return undefined;
  if (typeof on === 'boolean') {
    chooseAutostart(on);
    refreshTray();
  }
  return autostartOn();
});

// Whole-computer settings of this computer, from its own window: turning them on happens at the
// computer, and this app is there. The page asks which computer this is, to offer it on its row.
ipcMain.handle('use-computer', (event) => (fromHub(event) ? offerComputer(true) : undefined));
// A notification of a chat's was clicked: the page opens the chat, the app brings its window forward.
ipcMain.handle('show-window', (event) => void (fromHub(event) && show()));
ipcMain.handle('this-computer', (event) =>
  fromHub(event) && computer.connectedHub() === hub()
    ? readConfig(machineHome())?.machineId
    : undefined,
);
ipcMain.handle('computer-setting', async (event, key: unknown, on: unknown) => {
  if (!fromHub(event) || typeof on !== 'boolean') return 'Not allowed.';
  if (key !== 'enabled' && key !== 'commands' && key !== 'browser' && key !== 'terminals')
    return 'Not allowed.';
  const value = on ? 'on' : 'off';
  try {
    if (key === 'terminals') await computer.command(['terminal', value]);
    else await computer.command(['computer', ...(key === 'enabled' ? [value] : [key, value])]);
    refreshTray();
    return '';
  } catch (error) {
    return (error as Error).message.split('\n').at(-1) || 'That did not work.';
  }
});

/**
 * The tab a chat's browser shows now (its `tab`, else its current one), when that browser is on this
 * computer: the hub names one "<computer>:<key on that computer>".
 */
async function currentTab(key: string, tab: unknown) {
  const here = readConfig(machineHome())?.machineId;
  if (!here || !key.startsWith(`${here}:`)) return undefined;
  const which = { key: key.slice(here.length + 1), tab: typeof tab === 'string' ? tab : undefined };
  const target = await computer.ask('browser-current', which).catch(() => undefined);
  return typeof target === 'string' ? target : undefined;
}
servePreviews(fromHub, () => tabs, currentTab);

// The Browser panel: the page leaves room for a chat's browser and asks for it there. The service says
// which tab is that browser's current one, when the browser is on this computer.
ipcMain.handle('browser-show', async (event, key: unknown, bounds: unknown, tab: unknown) => {
  if (!fromHub(event) || typeof key !== 'string' || !tabs) return false;
  const box = bounds as Rectangle;
  if (![box?.x, box?.y, box?.width, box?.height].every((value) => Number.isFinite(value)))
    return false;
  const target = await currentTab(key, tab);
  // The page measures in its own pixels; the window lays views out in its, which zoom changes.
  const zoom = window.webContents.getZoomFactor();
  const scaled = {
    x: box.x * zoom,
    y: box.y * zoom,
    width: box.width * zoom,
    height: box.height * zoom,
  };
  return tabs.show(target, scaled);
});
ipcMain.handle('browser-hide', (event) => {
  if (fromHub(event)) void tabs?.show(undefined);
});

// Settings → Browser: the browser's sites, and importing chosen sites' sign-ins from another
// browser here (site-data/). Answers stay in this window; an import asks its owner first.
const siteData = new SiteData(() => window);
ipcMain.handle('site-data', async (event, op: unknown, args: unknown) => {
  if (!fromHub(event)) throw new Error('Not allowed.');
  const { site, source, sites } = (args ?? {}) as {
    site?: unknown;
    source?: unknown;
    sites?: unknown;
  };
  if (op === 'kept') return siteData.kept();
  if (op === 'remove' && typeof site === 'string') return siteData.remove(site);
  if (op === 'sources') return siteData.sources();
  if (op === 'sites' && typeof source === 'string') return siteData.sites(source);
  if (op === 'import' && typeof source === 'string' && Array.isArray(sites))
    return siteData.import(
      source,
      sites.filter((entry) => typeof entry === 'string'),
    );
  throw new Error('Not allowed.');
});

// The first-run page's address; accepted from that page only, never from a hub page.
ipcMain.handle('connect-hub', async (event, input: string) => {
  if (!event.senderFrame?.url.startsWith('file:')) return 'Not allowed.';
  try {
    const origin = hubOrigin(String(input));
    const health = await fetch(`${origin}/api/health`).catch(() => undefined);
    if (!health?.ok) return `No Crewstead hub answers at ${origin}.`;
    writeSettings({ hub: origin, declined: undefined });
    asked = false;
    openHub();
    return '';
  } catch (error) {
    return (error as Error).message;
  }
});

void app.whenReady().then(() => {
  if (!first) return;
  // The computer service runs Claude Code and project commands as a terminal would find them.
  process.env.PATH = terminalPath();
  window = createWindow(icon);
  stayOn(window, hub);
  tabs = new BrowserTabs(window);
  // The interface is this app's own; only the API goes to the hub. The page hears when it cannot.
  reach = serveInterface(window.webContents.session, hub, (state) => {
    if (!window.isDestroyed()) window.webContents.send('hub-state', state);
  });
  // Closing the window keeps the app (and this computer's service) running in the tray.
  window.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    window.hide();
  });
  // After a load, and after the web app signs in, which only changes its route.
  window.webContents.on('did-finish-load', () => void offerComputer());
  window.webContents.on('did-navigate-in-page', () => void offerComputer());
  tray = createTray(trayIcon, {
    show,
    useComputer: () => void offerComputer(true),
    wholeComputer: (on) =>
      void computer.command(['computer', on ? 'on' : 'off']).then(refreshTray, refreshTray),
    // Windows asks for an administrator; the service then restarts to run commands as that user.
    sandbox: () =>
      void computer.command(['sandbox', 'setup']).then(
        () => {
          computer.restart();
          new Notification({ title: 'Crewstead', body: 'Commands now run in a sandbox.' }).show();
        },
        (error: Error) =>
          new Notification({ title: 'Crewstead', body: error.message.slice(0, 200) }).show(),
      ),
    autostart: chooseAutostart,
    changeHub: () => {
      writeSettings({ hub: undefined });
      openHub();
      show();
    },
    checkUpdates: () => void checkNow(),
    quit: () => app.quit(),
  });
  // A portable build leaves nothing on the computer: no start with it, no launcher entry.
  if (!portable) {
    // Applied again at each start: an AppImage's entry follows the file to its updated version.
    setAutostart(autostartOn());
    addToLauncher(join(assets, 'icon-256.png'));
  }
  openHub();
  // Only a connection made for this app's hub; a computer connected elsewhere is asked first.
  // After any service an earlier run left behind has stopped: one computer, one link to the hub.
  if (computer.connectedHub() === hub())
    void computer.stopLeftovers().then(() => computer.state === 'off' && computer.start());
  refreshTray();
  // The window and tray hear of every change: a bar in the window offers the restart.
  onUpdateState((state) => {
    window.webContents.send('update-state', state);
    refreshTray();
  });
  keepUpdated();
});
app.on('second-instance', show);
app.on('activate', () => window && show());
app.on('before-quit', () => {
  quitting = true;
  computer.stop();
});
// The tray keeps the app alive without windows (all platforms).
app.on('window-all-closed', () => undefined);

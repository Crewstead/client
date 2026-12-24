import { app } from 'electron';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { portable } from './portable.ts';
import { readSettings, writeSettings } from './settings.ts';

const desktopFile = () =>
  join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'autostart', 'crewstead.desktop');

/** Starts the app with the computer, hidden in the tray, so chats can use it while no window is open. */
export function setAutostart(on: boolean) {
  if (process.platform !== 'linux') {
    app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] });
    return;
  }
  // Linux: an autostart entry; only an AppImage has a stable path to start.
  const program = process.env.APPIMAGE;
  if (!on || !program) {
    if (existsSync(desktopFile())) rmSync(desktopFile());
    return;
  }
  mkdirSync(join(desktopFile(), '..'), { recursive: true });
  writeFileSync(
    desktopFile(),
    [
      '[Desktop Entry]',
      'Type=Application',
      'Name=Crewstead',
      `Exec="${program}" --hidden`,
      'Icon=crewstead',
      'X-GNOME-Autostart-enabled=true',
      '',
    ].join('\n'),
  );
}

/** Whether this build can start with the computer: not portable, and on Linux only an AppImage. */
export const autostartSupported = () =>
  !portable && (process.platform !== 'linux' || !!process.env.APPIMAGE);

/** Whether the app starts with the computer now, as the system has it. */
function registered() {
  return process.platform === 'linux'
    ? existsSync(desktopFile())
    : app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
}

/**
 * The owner's choice, off unless they turned it on. A version that started with the computer by
 * default saved nothing: what the system has then is kept as their choice, so an update changes nothing.
 */
export function autostartOn() {
  if (!autostartSupported()) return false;
  const saved = readSettings().autostart;
  if (saved !== undefined) return saved;
  const now = registered();
  writeSettings({ autostart: now });
  return now;
}

/** Saves the owner's choice and applies it. */
export function chooseAutostart(on: boolean) {
  writeSettings({ autostart: on });
  setAutostart(on);
}

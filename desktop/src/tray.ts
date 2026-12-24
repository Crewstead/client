import { app, Menu, Tray, type MenuItem, type MenuItemConstructorOptions } from 'electron';
import { autostartSupported } from './autostart.ts';
import type { ComputerState } from './computer.ts';

const states: Record<ComputerState, string> = {
  off: 'This computer: not used by chats',
  connecting: 'This computer: connecting…',
  connected: 'This computer: connected',
  removed: 'This computer: removed in the hub',
};

export interface TrayActions {
  show(): void;
  useComputer(): void;
  wholeComputer(on: boolean): void;
  /** Windows: run commands as a hidden sandbox user (asks for an administrator once). */
  sandbox(): void;
  autostart(on: boolean): void;
  checkUpdates(): void;
  changeHub(): void;
  quit(): void;
}

/** The tray icon: the app keeps running there, with the computer service, when its window closes. */
export function createTray(icon: string, actions: TrayActions) {
  const tray = new Tray(icon);
  tray.setToolTip('Crewstead');
  tray.on('click', actions.show);
  const update = (
    /** A downloaded version waiting for a restart. */
    ready: string | undefined,
    state: ComputerState,
    autostart: boolean,
    whole: boolean,
  ) => {
    const computer: MenuItemConstructorOptions[] =
      state === 'off' || state === 'removed'
        ? [{ label: 'Let chats use this computer…', click: actions.useComputer }]
        : [
            {
              label: 'Chats may use the whole computer',
              type: 'checkbox',
              checked: whole,
              click: (item) => actions.wholeComputer(item.checked),
            },
            ...(process.platform === 'win32'
              ? [{ label: 'Isolate commands in a sandbox…', click: actions.sandbox }]
              : []),
          ];
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Crewstead', click: actions.show },
        { type: 'separator' },
        { label: states[state], enabled: false },
        ...computer,
        { type: 'separator' },
        ...(!autostartSupported()
          ? []
          : [
              {
                label: 'Start with the computer',
                type: 'checkbox' as const,
                checked: autostart,
                click: (item: MenuItem) => actions.autostart(item.checked),
              },
            ]),
        { label: 'Use another hub…', click: actions.changeHub },
        {
          label: ready
            ? `Restart to update to ${ready}`
            : `Check for updates… (version ${app.getVersion()})`,
          click: actions.checkUpdates,
        },
        { label: 'Quit Crewstead', click: actions.quit },
      ]),
    );
  };
  return { tray, update };
}

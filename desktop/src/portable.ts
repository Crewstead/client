import { app } from 'electron';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * A portable build (a Windows `portable` .exe, or the AppImage built with `portable: true` in its
 * package.json) keeps everything in a folder beside its file: the app's settings and sign-ins and
 * the computer service's folder. It starts nothing with the computer, adds no launcher entry and
 * does not update itself, so deleting the file and that folder leaves nothing behind.
 */
function portableFolder() {
  // Set by the Windows portable build's launcher: the folder the .exe is in.
  const windows = process.env.PORTABLE_EXECUTABLE_DIR;
  if (windows) return windows;
  if (!process.env.APPIMAGE) return undefined;
  try {
    const meta = JSON.parse(readFileSync(join(app.getAppPath(), 'package.json'), 'utf8')) as {
      portable?: boolean;
    };
    return meta.portable ? dirname(process.env.APPIMAGE) : undefined;
  } catch {
    return undefined;
  }
}

const folder = portableFolder();
export const portable = !!folder;
const dataHome = process.env.XDG_DATA_HOME;

// Before anything reads them: the single-instance lock and Chromium's data use the app's folder, and
// the computer service (started with this process's environment) reads HUB_MACHINE_HOME.
if (folder) {
  const data = join(folder, 'Crewstead Data');
  app.setPath('userData', join(data, 'app'));
  process.env.HUB_MACHINE_HOME = join(data, 'computer');
  // Chromium keeps its certificate store under XDG_DATA_HOME (Linux), in the home folder otherwise.
  process.env.XDG_DATA_HOME = join(data, 'chromium');
}

/** This app's environment for the computer service, whose commands see the computer's own data folder. */
export function serviceEnv() {
  const env = { ...process.env };
  if (!portable) return env;
  if (dataHome === undefined) delete env.XDG_DATA_HOME;
  else env.XDG_DATA_HOME = dataHome;
  return env;
}

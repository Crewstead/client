import { createHash } from 'node:crypto';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import {
  PROJECT_ICON_MAX_BYTES,
  machineHelloAnswer,
  projectIconType,
  type MachineProject,
  type MachineProjectIcon,
  type ProjectIconType,
} from '@crewstead/core/protocol';

/**
 * A project's icon for the projects bar, found in its folder: the icon a JetBrains IDE shows for it
 * (`.idea/icon.svg`), else the shallowest favicon, icon or logo (a web app's is often a few folders
 * down, e.g. `web/static/favicon.svg`). Only regular files inside the folder (never through a link)
 * that are pictures by their bytes, up to 256 KB.
 */
const OWN = ['.idea/icon.svg', '.idea/icon.png'];
/** Preferred first at the same depth: drawings scale best, then the bigger pictures. */
const NAMES = [
  'favicon.svg',
  'icon.svg',
  'logo.svg',
  'favicon.png',
  'icon.png',
  'logo.png',
  'apple-touch-icon.png',
  'favicon.ico',
  'icon.ico',
];
/** Folders of tools, dependencies, builds and tests: their icons are someone else's. */
const SKIP = new Set(
  ['node_modules', 'vendor', 'dist', 'build', 'out', 'target', 'coverage', 'venv', 'Pods'].concat([
    'test',
    'tests',
    'fixtures',
    '__fixtures__',
    'examples',
    '__pycache__',
    'DerivedData',
  ]),
);
const DEPTH = 4;
/** Folders read at most in one search, so a huge folder costs no more than a small one. */
const FOLDERS = 2_000;
/** How long a search stands; the found file itself is checked for changes every time. */
const SEARCH_MS = 60_000;

export interface ProjectIcon {
  hash: string;
  type: ProjectIconType;
  data: Buffer;
}

async function search(root: string): Promise<string[]> {
  const found: string[] = OWN.map((name) => join(root, name));
  let level = [root];
  let read = 0;
  for (let depth = 0; depth < DEPTH && level.length; depth++) {
    const next: string[] = [];
    const here: { path: string; rank: number }[] = [];
    for (const folder of level) {
      if (++read > FOLDERS) break;
      const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
      for (const entry of entries) {
        const path = join(folder, entry.name);
        if (entry.isDirectory() && !entry.name.startsWith('.') && !SKIP.has(entry.name))
          next.push(path);
        const rank = NAMES.indexOf(entry.name.toLowerCase());
        if (entry.isFile() && rank >= 0) here.push({ path, rank });
      }
    }
    found.push(...here.sort((a, b) => a.rank - b.rank).map((entry) => entry.path));
    level = next;
  }
  return found;
}

async function load(path: string): Promise<ProjectIcon | undefined> {
  const data = await readFile(path).catch(() => undefined);
  const type = data && data.length <= PROJECT_ICON_MAX_BYTES ? projectIconType(data) : undefined;
  if (!data || !type) return undefined;
  return { hash: createHash('sha256').update(data).digest('hex').slice(0, 16), type, data };
}

export class ProjectIcons {
  private searches = new Map<string, { at: number; paths: Promise<string[]> }>();
  private files = new Map<string, { key: string; icon: Promise<ProjectIcon | undefined> }>();

  /** The project's icon now: its first candidate that is a picture. */
  async of(root: string): Promise<ProjectIcon | undefined> {
    let searched = this.searches.get(root);
    if (!searched || Date.now() - searched.at > SEARCH_MS) {
      searched = { at: Date.now(), paths: search(root) };
      this.searches.set(root, searched);
    }
    for (const path of await searched.paths) {
      // Never out of the folder, e.g. through a linked `.idea`.
      const real = await realpath(path).catch(() => '');
      if (!real.startsWith(root + sep)) continue;
      const info = await stat(real).catch(() => undefined);
      if (!info?.isFile() || info.size > PROJECT_ICON_MAX_BYTES) continue;
      const key = `${info.mtimeMs}:${info.size}`;
      let file = this.files.get(path);
      if (file?.key !== key) {
        file = { key, icon: load(real) };
        this.files.set(path, file);
      }
      const icon = await file.icon;
      if (icon) return icon;
    }
    return undefined;
  }

  /** The projects with their icons' versions, as a hello reports them. */
  async mark(projects: MachineProject[]): Promise<MachineProject[]> {
    return Promise.all(
      projects.map(async (project) => {
        const icon = await this.of(project.path).catch(() => undefined);
        return icon ? { ...project, icon: icon.hash } : project;
      }),
    );
  }
}

/**
 * Calls `changed` when a project's icon is no longer the one last reported (its file changed, or
 * another one was added or removed), checking every 10 seconds.
 */
export function watchIcons(
  icons: ProjectIcons,
  projects: () => MachineProject[],
  reported: () => Map<string, string | undefined>,
  changed: () => void,
) {
  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    void icons
      .mark(projects())
      .then((now) => {
        const last = reported();
        if (now.some((project) => last.get(project.id) !== project.icon)) changed();
      })
      .catch(() => {})
      .finally(() => (busy = false));
  }, 10_000);
  return () => clearInterval(timer);
}

/** Sends the icons the hub asked for in its answer to a hello. */
export async function sendIcons(
  icons: ProjectIcons,
  projects: MachineProject[],
  answer: unknown,
  post: (body: MachineProjectIcon) => Promise<unknown>,
) {
  const wanted = machineHelloAnswer.safeParse(answer).data?.icons ?? [];
  for (const id of wanted) {
    const project = projects.find((entry) => entry.id === id);
    const icon = project && (await icons.of(project.path).catch(() => undefined));
    if (icon)
      await post({ project: id, type: icon.type, data: icon.data.toString('base64') }).catch(
        () => {},
      );
  }
}

import type { GitFile } from '@crewstead/core/protocol';

/** A row of a change group: a folder (in tree view) or a file, at its depth. */
export type GitNode =
  | { kind: 'folder'; key: string; name: string; depth: number; paths: string[] }
  | { kind: 'file'; key: string; file: GitFile; depth: number; folder: string; name: string };

const split = (path: string) => {
  const at = path.lastIndexOf('/');
  return at < 0
    ? { name: path, folder: '' }
    : { name: path.slice(at + 1), folder: path.slice(0, at) };
};

/** As a list: every file at the top, its folder beside its name. */
export function listNodes(files: GitFile[]): GitNode[] {
  return files.map((file) => ({
    kind: 'file',
    key: file.path,
    file,
    depth: 0,
    ...split(file.path),
  }));
}

interface Folder {
  folders: Map<string, Folder>;
  files: GitFile[];
}

const pathsUnder = (folder: Folder): string[] => [
  ...[...folder.folders.values()].flatMap(pathsUnder),
  ...folder.files.map((file) => file.path),
];

/**
 * As a tree, as VS Code draws it: folders first, then files, each sorted by name; a folder holding only
 * one folder is shown joined with it ("src/lib"). Folders in `closed` (by path) hide what is in them.
 */
export function treeNodes(files: GitFile[], closed: Set<string>): GitNode[] {
  const root: Folder = { folders: new Map(), files: [] };
  for (const file of files) {
    let at = root;
    for (const part of file.path.split('/').slice(0, -1)) {
      if (!at.folders.has(part)) at.folders.set(part, { folders: new Map(), files: [] });
      at = at.folders.get(part)!;
    }
    at.files.push(file);
  }
  const nodes: GitNode[] = [];
  const walk = (folder: Folder, path: string, depth: number) => {
    for (const [first, inner] of [...folder.folders].sort(([a], [b]) => a.localeCompare(b))) {
      let name = first;
      let joined = inner;
      while (joined.folders.size === 1 && !joined.files.length) {
        const [next, deeper] = [...joined.folders][0]!;
        name = `${name}/${next}`;
        joined = deeper;
      }
      const key = path ? `${path}/${name}` : name;
      nodes.push({ kind: 'folder', key, name, depth, paths: pathsUnder(joined) });
      if (!closed.has(key)) walk(joined, key, depth + 1);
    }
    for (const file of [...folder.files].sort((a, b) => a.path.localeCompare(b.path)))
      nodes.push({
        kind: 'file',
        key: file.path,
        file,
        depth,
        name: split(file.path).name,
        folder: '',
      });
  };
  walk(root, '', 0);
  return nodes;
}

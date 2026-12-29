import { open, stat } from 'node:fs/promises';
import {
  INSTRUCTION_FILE_MAX,
  INSTRUCTION_FILES,
  type InstructionFile,
  type InstructionFilesAction,
} from '@crewstead/core/protocol';
import { openProject } from './projects.ts';
import { projectPath } from './tools/paths.ts';

/**
 * A project's instruction files (`AGENTS.md`, `CLAUDE.md`, …) for the hub, which tells the chat's model
 * what they say. Only those names in the project's folder, through the file tools' checks, so a link
 * cannot lead outside the project; a missing or unreadable file is left out.
 */
export async function instructionFiles(home: string, action: InstructionFilesAction) {
  const root = openProject(home, action.projectId).path;
  const read = await Promise.all(
    INSTRUCTION_FILES.map(({ file }) => readStart(root, file).catch(() => undefined)),
  );
  return { instructions: read.filter((entry) => entry !== undefined) };
}

/** The file's first 32 KB; undefined when it is not a file. */
async function readStart(root: string, file: string): Promise<InstructionFile | undefined> {
  const { real } = await projectPath(root, file);
  const info = await stat(real);
  if (!info.isFile()) return undefined;
  const handle = await open(real, 'r');
  try {
    const bytes = Buffer.alloc(Math.min(info.size, INSTRUCTION_FILE_MAX));
    await handle.read(bytes, 0, bytes.length, 0);
    // A character cut at the end is dropped rather than shown broken.
    const text = new TextDecoder().decode(bytes).replace(/�$/, '');
    return { file, text, ...(info.size > INSTRUCTION_FILE_MAX ? { cut: true } : {}) };
  } finally {
    await handle.close();
  }
}

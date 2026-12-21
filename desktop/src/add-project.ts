import { dialog, type BrowserWindow } from 'electron';
import type { Computer } from './computer.ts';

/** "org:<id>": an organisation workspace; anything else is refused, Personal is none. */
const ORGANISATION = /^org:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Adds a project on this computer from the folder its owner picks in the system's dialog, to the
 * workspace open in the page (each workspace has its own projects; one folder may be a project in
 * several). Resolves '' when added, 'cancelled', or why not.
 */
export async function addProject(window: BrowserWindow, computer: Computer, workspace: unknown) {
  const organisation = typeof workspace === 'string' && ORGANISATION.test(workspace);
  if (workspace !== undefined && workspace !== 'personal' && !organisation)
    return 'Not a workspace.';
  const picked = await dialog.showOpenDialog(window, {
    title: 'Add a project folder',
    buttonLabel: 'Add project',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (picked.canceled || !picked.filePaths[0]) return 'cancelled';
  try {
    await computer.command([
      'add',
      ...(organisation ? ['--workspace', workspace as string] : []),
      picked.filePaths[0],
    ]);
    return '';
  } catch (error) {
    return (error as Error).message.split('\n').at(-1) || 'Could not add that folder.';
  }
}

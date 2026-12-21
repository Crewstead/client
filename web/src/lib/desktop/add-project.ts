import type { Workspace } from '#lib/workspace.svelte.ts';

/** What the app answers: the project's id on that computer, 'cancelled', or why it could not. */
type Answer = { project: string } | string;
const bridge = () =>
  (globalThis as { crewsteadDesktop?: { addProject?: (workspace: string) => Promise<Answer> } })
    .crewsteadDesktop?.addProject;

/** Inside the Crewstead app, which can pick a folder on this computer; absent in a browser. */
export const canAddProject = () => !!bridge();

/** This workspace's projects, by id ("<machine id>:<project id>"). */
const listed = (workspace: Workspace) =>
  new Set((workspace.catalog?.projects ?? []).map((project) => project.id));

/**
 * Picks a folder on this computer in the app and makes it a project of the workspace open now (each
 * workspace has its own projects; one folder may be one in several). A folder already a project there
 * is that project, as reopening a folder opens it. Resolves the project once the hub lists it (the
 * computer reports it a moment later), 'cancelled', or `{ problem }`.
 */
export async function addProject(
  workspace: Workspace,
): Promise<{ id: string } | { problem: string } | 'cancelled'> {
  const add = bridge();
  if (!add) return { problem: 'Only in the Crewstead app.' };
  const before = listed(workspace);
  const answer = await add(workspace.context).catch(() => 'Could not add that folder.');
  if (answer === 'cancelled') return answer;
  if (typeof answer === 'string' && answer) return { problem: answer };
  // An app from before it said which project: the one that was not listed before.
  const found = (ids: Set<string>) =>
    typeof answer === 'string'
      ? [...ids].find((id) => !before.has(id))
      : [...ids].find((id) => id.endsWith(`:${answer.project}`));
  for (let attempt = 0; attempt < 12; attempt++) {
    const id = found(listed(workspace));
    if (id) return { id };
    await new Promise((done) => setTimeout(done, 500));
    await workspace.refresh();
  }
  return { problem: 'Added. It will show here once the computer reports it.' };
}

import type { Conversation } from './conversation.svelte.ts';
import type { Workspace } from './workspace.svelte.ts';
import { showError } from './notices.svelte.ts';

/** Pins a message of the open chat, or takes its pin off, and shows the pins the hub saved. */
export async function pinMessage(
  conversation: Conversation,
  workspace: Workspace,
  itemId: string,
  pinned: boolean,
) {
  const id = conversation.session?.id;
  if (!id) return;
  const pins = await workspace
    .pinMessage(id, itemId, pinned)
    .catch((error: unknown) => showError(error, 'The pin was not saved.'));
  if (pins && conversation.session?.id === id) conversation.session.pins = pins;
}

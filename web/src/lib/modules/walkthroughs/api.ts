import type { ContextId } from '@crewstead/core/protocol';
import { request, scoped } from '#lib/api.ts';

/** Deletes a walkthrough from its chat, for the owner and the model alike. */
export const deleteWalk = (chat: string, item: string, context: ContextId) =>
  request(scoped(`/sessions/${chat}/walkthroughs/${encodeURIComponent(item)}`, context), {
    method: 'DELETE',
  });

/** The menu item that deletes a walkthrough, asking again first. */
export const deleteItem = (run: () => unknown) => ({
  label: 'Delete',
  confirm: 'Delete? The model loses it too',
  run,
});

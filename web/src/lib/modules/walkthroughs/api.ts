import { walkthroughOf, type ContextId, type TimelineItem } from '@crewstead/core/protocol';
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

/** A walkthrough one of the workspace's chats shows, as Settings → Walkthroughs lists it. */
export interface WalkEntry {
  chat: string;
  chatTitle: string;
  item: string;
  title: string;
  steps: number;
  createdAt: string;
}

/** Every walkthrough of the workspace's chats, or of one `chat`, newest first. */
export const listWalks = async (context: ContextId, chat?: string) =>
  (
    await request<{ walkthroughs: WalkEntry[] }>(
      scoped('/walkthroughs', context) + (chat ? `&chat=${chat}` : ''),
    )
  ).walkthroughs;

/** One walkthrough's call arguments, to open it outside its chat. */
export const readWalk = async (chat: string, item: string, context: ContextId) =>
  (
    await request<{ arguments: string }>(
      scoped(`/sessions/${chat}/walkthroughs/${encodeURIComponent(item)}`, context),
    )
  ).arguments;

/** A chat's walkthrough card by its number, counted from the first (as `[walkthrough:n]` names it). */
export const walkByNumber = async (chat: string, number: string, context: ContextId) =>
  (
    await request<{ item: TimelineItem }>(
      scoped(`/sessions/${chat}/walkthroughs/number/${number}`, context),
    )
  ).item;

/** A listed walkthrough's content, to open it in the viewer; throws when it cannot be read. */
export async function loadWalk(entry: WalkEntry, context: ContextId) {
  const data = walkthroughOf(await readWalk(entry.chat, entry.item, context));
  if (!data) throw new Error('This walkthrough cannot be read.');
  return data;
}

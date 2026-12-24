import type { ContextId, TimelineItem } from '@crewstead/core/protocol';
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

/** Every walkthrough of the workspace's chats, newest first. */
export const listWalks = async (context: ContextId) =>
  (await request<{ walkthroughs: WalkEntry[] }>(scoped('/walkthroughs', context))).walkthroughs;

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

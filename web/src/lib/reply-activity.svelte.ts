import type { ReplyActivity } from '@crewstead/core/protocol';

/**
 * What the open chat's running reply is doing now (waiting, thinking, writing a call), from its live
 * stream. Never saved: it goes when the reply moves on or ends.
 */
export const replyActivity = $state<{
  chat: string;
  now: ReplyActivity | null;
  /** When this page got it, by this device's clock (the hub's may differ a little). */
  at: number;
}>({ chat: '', now: null, at: 0 });

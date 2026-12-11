import type { ChatBranch, TimelineItem } from '@crewstead/core/protocol';

/** What the owner can do with a chat's prompts and answers, from the timeline. */
export interface ChatActions {
  /** Nothing can be sent now: a reply is running, or the chat is not connected. */
  disabled: boolean;
  /** Sends a prompt (or the one an answer replied to) again as a new version, with new text to edit it. */
  again(itemId: string, text?: string): Promise<boolean>;
  /** Shows another version of the chat from a prompt on. */
  version(anchor: string, version: number): Promise<void>;
  /** Opens a new chat with the messages up to the end of this turn. */
  fork(itemId: string): Promise<void>;
  /** Sends the owner's answers to the model's questions, as their next message. */
  answer(text: string): Promise<boolean>;
  /** The messages pinned to the chat's top. */
  pinned: ReadonlySet<string>;
  /** Pins a message to the chat's top, or takes its pin off. */
  pin(itemId: string, pinned: boolean): Promise<void>;
}

/** Where a prompt's versions are kept, which is shown, and how many there are. */
export interface Versions {
  anchor: string;
  active: number;
  count: number;
}

/** Each prompt that has versions: the first prompt after where they are kept (notices come first). */
export function promptVersions(items: TimelineItem[], branches?: Record<string, ChatBranch>) {
  const found: Record<string, Versions> = {};
  for (const [anchor, branch] of Object.entries(branches ?? {})) {
    const start = anchor ? items.findIndex((item) => item.id === anchor) + 1 : 0;
    if (branch.versions.length < 2 || (anchor && !start)) continue;
    const prompt = items.find((item, at) => at >= start && item.role === 'user');
    if (prompt) found[prompt.id] = { anchor, active: branch.active, count: branch.versions.length };
  }
  return found;
}

/** Copies text; also on plain-HTTP addresses, where the clipboard API is missing. */
export async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}

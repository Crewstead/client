import type { PinnedMessage, Session } from '@crewstead/core/protocol';
import type { Conversation } from './conversation.svelte.ts';
import type { Workspace } from './workspace.svelte.ts';

/** As much of a pinned message's text as the hub keeps for the bar at the top. */
const SHOWN = 200;

/**
 * The chat's pins as the hub will make them once it saves a pin or its removal: shown at once, before
 * the hub answers, which in a long chat takes a while. Undefined when nothing changes.
 */
export function pinsAfter(session: Session, itemId: string, pinned: boolean) {
  const pins = session.pins ?? [];
  const had = pins.some((pin) => pin.id === itemId);
  if (!pinned) return had ? pins.filter((pin) => pin.id !== itemId) : undefined;
  if (had) return undefined;
  const item = session.items.find((entry) => entry.id === itemId);
  if (!item || (item.role !== 'user' && item.role !== 'assistant') || !item.text.trim()) return;
  const text = item.text.replace(/\s+/g, ' ').trim();
  const pin: PinnedMessage = {
    id: item.id,
    role: item.role,
    text: text.length > SHOWN ? `${text.slice(0, SHOWN - 1)}…` : text,
  };
  const at = (id: string) => {
    const index = session.items.findIndex((entry) => entry.id === id);
    return index < 0 ? Infinity : index;
  };
  return [...pins, pin].sort((a, b) => at(a.id) - at(b.id));
}

/** Pins a message of the open chat, or takes its pin off: shown at once, put back if not saved. */
export async function pinMessage(
  conversation: Conversation,
  workspace: Workspace,
  itemId: string,
  pinned: boolean,
) {
  const session = conversation.session;
  if (!session) return;
  const { id, pins: before } = session;
  const shown = pinsAfter(session, itemId, pinned);
  if (shown) session.pins = shown;
  const pins = await workspace.pinMessage(id, itemId, pinned).catch((error) => {
    conversation.error = error instanceof Error ? error.message : 'The pin was not saved.';
    if (shown && conversation.session?.id === id && conversation.session.pins === shown)
      conversation.session.pins = before;
  });
  if (pins && conversation.session?.id === id) conversation.session.pins = pins;
}

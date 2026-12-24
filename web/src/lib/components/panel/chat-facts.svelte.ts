import type { Session } from '@crewstead/core/protocol';
import { request, scoped } from '#lib/api.ts';
import { useWorkspace } from '#lib/workspace.svelte.ts';
import type { ChatFacts } from './chat-facts.types.ts';

/**
 * The whole chat's files, changes, browsers and counts. The hub sums them up from a few facts it
 * keeps with each message, so a long chat's messages are never sent for them. Read again as the
 * chat's end changes (a message added, a call finished), which is where the chat grows; only while
 * `wanted`.
 */
export function useChatFacts(chat: () => Session, wanted: () => boolean = () => true) {
  const workspace = useWorkspace();
  const state = $state<{ current?: ChatFacts }>({});
  let shown = '';
  const end = $derived.by(() => {
    const session = chat();
    const last = session.items.at(-1);
    return `${session.id}:${last?.id}:${last?.status}:${session.status}`;
  });
  $effect(() => {
    void end;
    if (!wanted()) return;
    const id = chat().id;
    if (id !== shown) state.current = undefined;
    shown = id;
    // While a reply streams its end changes often; the facts are read once it holds still.
    const timer = setTimeout(() => {
      void request<ChatFacts>(scoped(`/sessions/${id}/facts`, workspace.context))
        .then((facts) => {
          if (shown === id) state.current = facts;
        })
        .catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  });
  return state;
}

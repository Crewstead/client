import type { AccountEvent } from '@crewstead/core/protocol';
import { apiUrl, withAccount } from './auth/connection.ts';

type Listener = (event: AccountEvent | { type: 'reconnected' }) => void;

/**
 * The account's changes made anywhere (hub GET /api/events), one stream for the whole page, opened by
 * the first listener and closed after the last. The stream is live only: after it was lost, listeners
 * hear `reconnected` and read again what they show.
 */
const listeners = new Set<Listener>();
let source: EventSource | undefined;
let lost = false;

function open() {
  source = new EventSource(withAccount(apiUrl('/events')), { withCredentials: true });
  source.addEventListener('account', (message) => {
    const event = JSON.parse((message as MessageEvent<string>).data) as AccountEvent;
    for (const listener of listeners) listener(event);
  });
  source.onopen = () => {
    if (!lost) return;
    lost = false;
    for (const listener of listeners) listener({ type: 'reconnected' });
  };
  // The browser reconnects by itself.
  source.onerror = () => (lost = true);
}

/** Listens to the account's changes; returns how to stop. */
export function onAccountEvent(listener: Listener) {
  listeners.add(listener);
  if (!source) open();
  return () => {
    listeners.delete(listener);
    if (listeners.size || !source) return;
    source.close();
    source = undefined;
    lost = false;
  };
}

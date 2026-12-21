const KEY = 'crewstead:back-to-chat';

/** The chat open last in this tab, so "Back to chat" on other pages returns to it. */
let last = $state<string | null>(
  typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(KEY),
);

/** Called by the chat page each time a chat opens. */
export function rememberChat(id: string) {
  last = id;
  sessionStorage.setItem(KEY, id);
}

/** The app path "Back to chat" goes to: the chat open last, or a new chat when there was none. */
export const chatBack = () => (last ? `/sessions/${last}` : '/');

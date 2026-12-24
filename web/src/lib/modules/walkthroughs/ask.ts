import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import type { Workspace } from '#lib/workspace.svelte.ts';

/**
 * A question about a walkthrough opened away from its chat (Settings → Walkthroughs): it is added
 * to that chat's unsent message, and the chat opens at the walkthrough with its panel on the tab
 * that lists the chat's walkthroughs.
 */
export function askInChat(workspace: Workspace, chat: string, item: string, text: string) {
  const key = workspace.chatDraftKey(chat);
  try {
    const draft = sessionStorage.getItem(key)?.trimEnd() ?? '';
    sessionStorage.setItem(key, draft ? `${draft}\n\n${text}` : text);
  } catch {
    // The chat still opens, with its message box as it was.
  }
  const href = resolve('/sessions/[id]', { id: chat });
  // eslint-disable-next-line svelte/no-navigation-without-resolve -- built with resolve()
  void goto(`${href}?item=${encodeURIComponent(item)}&panel=chat`);
}

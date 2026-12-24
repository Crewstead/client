const key = 'crewstead-chat-panel';

/**
 * Whether a chat's details panel is open. The choice is remembered on this device; until one is made,
 * it opens on wide screens, where it fits beside the conversation.
 */
class ChatPanelSetting {
  open = $state(false);
  /** The tab a link asked for (?panel=chat, a question about a walkthrough), instead of the last one. */
  private asked: 'chat' | undefined;

  /** A link that asks for the panel opens it this time; what the owner chose stays remembered. */
  load(url: { searchParams: { get(name: string): string | null } }) {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(key);
    } catch {
      // Without storage the default applies.
    }
    this.open = saved === null ? window.matchMedia('(min-width: 1101px)').matches : saved === '1';
    this.asked = url.searchParams.get('panel') === 'chat' ? 'chat' : undefined;
    if (this.asked) this.open = true;
  }

  /** The tab the panel opens on this once, when a link asked for one. */
  takeTab() {
    const tab = this.asked;
    this.asked = undefined;
    return tab;
  }

  set(open: boolean) {
    this.open = open;
    try {
      localStorage.setItem(key, open ? '1' : '0');
    } catch {
      // Remembered for this page only.
    }
  }
}

export const chatPanel = new ChatPanelSetting();

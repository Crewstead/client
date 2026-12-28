import type { ChatBranch, ContextId, Session, TimelineItem } from '@crewstead/core/protocol';
import { getAround, getEarlier, getLater } from './api.ts';

/** Messages loaded on each side of the one jumped to. */
const AROUND = 30;
/** Messages loaded at a time as the reader scrolls the piece down. */
const PAGE = 200;

/** The chat a piece is cut from: its latest messages, and how many came before them. */
export interface PieceChat {
  session: Session | null;
  context: ContextId | undefined;
}
type Branches = Record<string, ChatBranch>;

/**
 * A piece of a long chat around a message far up (a pin, a search hit), shown instead of the latest
 * messages. Loading every message between them took a minute in a chat of tens of thousands. The
 * reader scrolls the piece up and down; once it reaches the latest messages it joins them.
 */
export class ChatPiece {
  /** The piece's messages; none while the chat shows its latest ones. */
  items = $state<TimelineItem[]>();
  /** How many messages come before the piece. */
  earlier = $state(0);
  branches = $state<Branches>({});
  /** The piece being loaded: a newer ask, or going back to the latest messages, drops it. */
  private loading?: AbortController;

  constructor(
    private chat: () => PieceChat,
    /** Puts messages that lead up to the latest ones in front of them, after `earlier` others. */
    private join: (items: TimelineItem[], branches: Branches, earlier: number) => void,
    private failed: (message: string) => void,
  ) {}

  /** Shows the piece around message `id`, or the latest messages when they hold it. */
  async show(id: string) {
    const { session, context } = this.chat();
    if (!session || !context) return;
    if (session.items.some((item) => item.id === id)) return this.leave();
    this.loading?.abort();
    const loading = (this.loading = new AbortController());
    try {
      const page = await getAround(session.id, context, id, AROUND, loading.signal);
      if (this.loading !== loading || this.chat().session?.id !== session.id) return;
      this.loading = undefined;
      this.earlier = page.earlier;
      this.branches = page.branches;
      this.items = page.items;
      this.meet(page.items, page.later);
    } catch (error) {
      if (loading.signal.aborted) return;
      this.failed(error instanceof Error ? error.message : 'Could not load that message');
    }
  }

  /** Loads up to `count` messages before the piece. */
  async loadEarlier(count = PAGE) {
    const { session, context } = this.chat();
    const first = this.items?.[0]?.id;
    if (!session || !context || !first || !this.earlier) return;
    const page = await getEarlier(session.id, context, first, count);
    if (this.items?.[0]?.id !== first) return;
    this.items.unshift(...page.items);
    this.branches = { ...page.branches, ...this.branches };
    this.earlier = page.earlier;
  }

  /** Loads messages after the piece; whether any came. */
  async loadLater() {
    const { session, context } = this.chat();
    const last = this.items?.at(-1)?.id;
    if (!session || !context || !last) return false;
    try {
      const page = await getLater(session.id, context, last, PAGE);
      if (this.items?.at(-1)?.id !== last) return false;
      this.branches = { ...this.branches, ...page.branches };
      this.meet(page.items, page.later);
      return true;
    } catch (error) {
      this.failed(error instanceof Error ? error.message : 'Could not load later messages');
      return false;
    }
  }

  /** Back to the latest messages. */
  leave() {
    this.loading?.abort();
    this.loading = undefined;
    this.items = undefined;
    this.branches = {};
    this.earlier = 0;
  }

  /**
   * Whether a pin not in the piece is below it: in the latest messages, or after the piece's last pin
   * (`pins` in the chat's order).
   */
  below(id: string, pins: string[]) {
    if (this.chat().session?.items.some((item) => item.id === id)) return true;
    const last = pins.findLastIndex((pin) => this.items?.some((item) => item.id === pin));
    return last >= 0 && pins.indexOf(id) > last;
  }

  /** Adds messages after the piece; where they reach the latest ones, the piece joins them. */
  private meet(added: TimelineItem[], later: number) {
    const latest = this.chat().session?.items ?? [];
    const piece = this.items!;
    // The latest messages hold the whole piece already (the chat panel loads them all).
    if (latest.some((item) => item.id === piece[0]?.id)) return this.leave();
    const fresh = added.filter((item) => !piece.some((known) => known.id === item.id));
    const joined = [...piece, ...fresh];
    const at = joined.findIndex((item) => item.id === latest[0]?.id);
    if (at < 0 && later > 0) {
      piece.push(...fresh);
      return;
    }
    this.join(at < 0 ? joined : joined.slice(0, at), this.branches, this.earlier);
    this.leave();
  }
}

/** What a chat's timeline shows: the piece while it is open, else the latest messages. */
export function shownPart(
  chat: { earlier: number; piece: ChatPiece; loadEarlier(count?: number): Promise<void> },
  session: Session,
) {
  const { piece } = chat;
  const open = !!piece.items;
  const last = session.items.at(-1);
  return {
    // The chat's own end, whatever part is shown: what is new there, not what loads around a pin.
    end: `${last?.id}:${last?.text.length ?? 0}:${last?.status}`,
    items: piece.items ?? session.items,
    earlier: open ? piece.earlier : chat.earlier,
    later: open,
    branches: { ...piece.branches, ...session.branches },
    loadEarlier: (count?: number) =>
      piece.items ? piece.loadEarlier(count) : chat.loadEarlier(count),
    loadLater: () => piece.loadLater(),
    loadAround: (id: string) => piece.show(id),
    leave: () => piece.leave(),
  };
}

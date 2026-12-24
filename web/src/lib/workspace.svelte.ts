import { getContext } from 'svelte';
import type { ApprovalMode, ContextId, Effort, Session } from '@crewstead/core/protocol';
import { SvelteMap } from 'svelte/reactivity';
import { request, scoped, type Catalog, type ChatSummary } from './api';
import type { ListView } from './components/list-view.ts';
import { newReply, notifier } from './notifications.svelte.ts';
import { effortSetting, type EffortChoice } from './effort.svelte.ts';

/** A chat whose reply is still going (working, or waiting for the owner). */
export const busy = (status: Session['status']) =>
  status === 'running' || status === 'awaiting_approval';

const CONTEXT_KEY = 'crewstead-context';

export class Workspace {
  context = $state<ContextId>('personal');
  catalog = $state<Catalog | null>(null);
  sessions = $state<ChatSummary[]>([]);
  /** Subagents' chats, which the left panel lists under their chat when it shows side chats. */
  sideChats = $state<ChatSummary[]>([]);
  /** Chats whose reply finished (or failed) while the owner was in another chat. */
  unseen = new SvelteMap<string, 'done' | 'failed'>();
  /** The chat open now; its own endings are seen as they happen. */
  private open = '';
  error = $state('');
  ready = $state(false);
  /** The workspaces this user belongs to; kept while another one loads, so its name shows at once. */
  contexts = $state<Catalog['contexts']>([]);
  /** Each workspace as last read, for switching back to it at once (not shown, so not reactive). */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- read only on a switch
  private kept = new Map<ContextId, { catalog: Catalog; sessions: ChatSummary[] }>();
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- loads in flight, never shown
  private warming = new Set<ContextId>();
  /** The list on screen is this workspace's latest, so endings are noted against it. */
  private settled = false;
  private generation = 0;
  private disposed = false;
  constructor(private scope: string) {}
  draftKey(value: string) {
    return `crewstead:draft:${this.scope}:${value}`;
  }
  /** Where a chat's unsent message is kept while it is not open. */
  chatDraftKey(chat: string) {
    return this.draftKey(`draft:${this.context}:${chat}`);
  }
  dispose() {
    this.disposed = true;
    this.generation++;
    this.sessions = [];
    this.catalog = null;
    this.ready = false;
  }

  /** How tool calls are approved in new chats; each chat keeps its own. */
  async setApprovalMode(mode: ApprovalMode) {
    const result = await request<Catalog['preferences']>('/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ approvalMode: mode, context: this.context }),
    });
    if (this.catalog) this.catalog.preferences = result;
  }

  /** The left panel's order of places in this workspace; shown at once, saved for every device. */
  async setPlaceOrder(ids: string[]) {
    if (this.catalog) this.catalog.preferences = { ...this.catalog.preferences, placeOrder: ids };
    const result = await request<Catalog['preferences']>('/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ placeOrder: ids, context: this.context }),
    });
    if (this.catalog) this.catalog.preferences = result;
  }

  /** How the left panel lists chats (its options menu); shown at once, saved for every device. */
  async setListView(view: ListView) {
    if (this.catalog) this.catalog.preferences = { ...this.catalog.preferences, listView: view };
    const result = await request<Catalog['preferences']>('/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ listView: view, context: this.context }),
    });
    if (this.catalog) this.catalog.preferences = result;
  }

  /**
   * Chats go to the list, subagents' chats beside it. Endings are noted against the list on screen,
   * not against one kept from an earlier visit to the workspace.
   */
  private listChats(all: ChatSummary[], note = true) {
    const chats = all.filter((chat) => !chat.parent);
    if (note) this.noteEndings(chats);
    this.sessions = chats;
    this.sideChats = all.filter((chat) => chat.parent);
  }

  /** The order of this workspace's pinned chats; shown at once, saved for every device. */
  async setPinnedOrder(ids: string[]) {
    if (this.catalog) this.catalog.preferences = { ...this.catalog.preferences, pinnedOrder: ids };
    const result = await request<Catalog['preferences']>('/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ pinnedOrder: ids, context: this.context }),
    });
    if (this.catalog) this.catalog.preferences = result;
  }

  /** A chat's effort from its next reply on; new chats start with the one picked last. */
  pickEffort(id: string, choice: EffortChoice) {
    effortSetting.set(choice);
    const effort = choice === 'auto' ? null : choice;
    void this.setPreferences(id, { effort }).catch(() => {});
  }

  /** Where `modelId` has chats summarized (`/autocompact`), in tokens; null for its usual share. */
  async autocompact(modelId: string, tokens: number | null) {
    await request('/autocompact', {
      method: 'PUT',
      body: JSON.stringify({ context: this.context, modelId, tokens }),
    });
    const preferences = this.catalog?.preferences;
    if (!preferences) return;
    const { [modelId]: _old, ...others } = preferences.autocompact ?? {};
    preferences.autocompact = tokens ? { ...others, [modelId]: tokens } : others;
  }

  async setPreferences(
    id: string,
    patch: Partial<Pick<Session, 'pinned' | 'archived' | 'title' | 'modelId' | 'approvalMode'>> & {
      reviewModelId?: string | null;
      compactModelId?: string | null;
      effort?: Effort | null;
      /** Pins one of the chat's messages, or takes its pin off. */
      pin?: { itemId: string; pinned: boolean };
    },
  ) {
    const context = this.context;
    // Shown at once (pinning, archiving, renaming), put back if the hub refuses.
    const before = this.sessions;
    const shown = (fields: Partial<ChatSummary>) =>
      (this.sessions = this.sessions.map((session) =>
        session.id === id ? { ...session, ...fields } : session,
      ));
    shown({
      ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}),
      ...(patch.archived !== undefined ? { archived: patch.archived } : {}),
      ...(patch.title ? { title: patch.title } : {}),
    });
    let updated: Omit<Session, 'items'>;
    try {
      updated = await request<Omit<Session, 'items'>>(scoped(`/sessions/${id}`, context), {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    } catch (error) {
      if (context === this.context) this.sessions = before;
      throw error;
    }
    if (context !== this.context) return;
    shown({
      pinned: updated.pinned,
      archived: updated.archived,
      title: updated.title,
      modelId: updated.modelId,
      ...(updated.approvalMode ? { approvalMode: updated.approvalMode } : {}),
    });
    // New chats start with the model and approval mode set last.
    if (this.catalog)
      this.catalog.preferences = {
        ...this.catalog.preferences,
        ...(patch.approvalMode ? { approvalMode: patch.approvalMode } : {}),
        ...(patch.modelId ? { lastModelId: patch.modelId } : {}),
      };
  }

  /** Pins one of a chat's messages, or takes its pin off; the hub answers with the chat's pins. */
  async pinMessage(id: string, itemId: string, pinned: boolean) {
    const updated = await request<Pick<Session, 'pins'>>(scoped(`/sessions/${id}`, this.context), {
      method: 'PATCH',
      body: JSON.stringify({ pin: { itemId, pinned } }),
    });
    return updated.pins ?? [];
  }

  /** A chat open here got a new name (written by its model): the list shows it at once. */
  retitle(id: string, title: string) {
    if (this.sessions.some((session) => session.id === id && session.title !== title))
      this.sessions = this.sessions.map((session) =>
        session.id === id ? { ...session, title } : session,
      );
  }

  /** The open chat's status as it streams in, so its row shows it at once. */
  setStatus(id: string, status: Session['status']) {
    const before = this.sessions.find((session) => session.id === id);
    if (before && before.status !== status)
      notifier.changed({ ...before, status }, before, this.context, this.open);
    // A reply that ended reported the plan's limits on its way: show them now, not at the next check.
    if (before && busy(before.status) && !busy(status)) void this.refreshCatalog();
    if (this.sessions.some((session) => session.id === id && session.status !== status))
      this.sessions = this.sessions.map((session) =>
        session.id === id ? { ...session, status } : session,
      );
  }

  /** Reloads only the chat list (cheap), noting replies that ended in chats not open now. */
  async refreshChats() {
    if (this.disposed) return;
    const context = this.context;
    const all = await request<ChatSummary[]>(`${scoped('/sessions', context)}&side=1`).catch(
      () => undefined,
    );
    if (!all || context !== this.context) return;
    this.listChats(all);
  }

  /** Replies that ended while their chat was not open: marked until it is opened, and notified. */
  private noteEndings(next: ChatSummary[]) {
    for (const session of next) {
      const before = this.sessions.find((entry) => entry.id === session.id);
      // A chat that appeared since the list was first read started idle (e.g. one a model made).
      const previous =
        before ??
        (this.sessions.length
          ? { ...session, status: 'idle' as const, updatedAt: session.createdAt }
          : undefined);
      const since = previous ? notifier.changed(session, previous, this.context, this.open) : 0;
      if (!before || !busy(before.status) || busy(session.status) || session.id === this.open)
        continue;
      if (session.status !== 'idle') {
        this.unseen.set(session.id, 'failed');
        continue;
      }
      // Marked only when there is a reply to read: a scheduled run with nothing new leaves none.
      const context = this.context;
      void newReply(session.id, context, since).then((reply) => {
        if (reply !== undefined && session.id !== this.open && context === this.context)
          this.unseen.set(session.id, 'done');
      });
    }
  }

  /** Opening a chat sees how its last reply ended. */
  seen(id: string) {
    this.open = id;
    this.unseen.delete(id);
  }

  async move(id: string, projectId: string | null) {
    const context = this.context;
    const moved = await request<Omit<Session, 'items'>>(scoped(`/sessions/${id}/move`, context), {
      method: 'POST',
      body: JSON.stringify({ projectId }),
    });
    if (context !== this.context) return moved;
    this.sessions = this.sessions.map((session) => {
      if (session.id !== id) return session;
      const { projectId: _project, projectName: _name, ...rest } = session;
      return moved.projectId
        ? { ...rest, projectId: moved.projectId, projectName: moved.projectName ?? '' }
        : rest;
    });
    return moved;
  }

  /** Deletes one archived chat, or every archived chat when no id is given. */
  async deleteArchived(id?: string) {
    const context = this.context;
    await request(scoped(id ? `/sessions/${id}` : '/sessions/archived', context), {
      method: 'DELETE',
    });
    if (context === this.context)
      this.sessions = this.sessions.filter((session) =>
        id ? session.id !== id : !session.archived,
      );
  }

  private read = (context: ContextId) =>
    Promise.all([
      request<Catalog>(scoped('/catalog', context)),
      request<ChatSummary[]>(`${scoped('/sessions', context)}&side=1`),
    ]);

  async refresh() {
    if (this.disposed) return;
    const generation = ++this.generation;
    const context = this.context;
    const note = this.settled;
    try {
      const [catalog, sessions] = await this.read(context);
      if (generation !== this.generation) return;
      this.kept.set(context, { catalog, sessions });
      this.catalog = catalog;
      this.contexts = catalog.contexts;
      this.listChats(sessions, note);
      this.settled = true;
      this.error = '';
      this.ready = true;
    } catch (error) {
      if (generation !== this.generation) return;
      this.error = error instanceof Error ? error.message : 'Could not connect to the server';
    }
  }

  /**
   * Re-reads the catalog (models, projects, computers), so a computer that comes online or goes
   * offline shows without a reload. Quiet: a failed check keeps what is shown.
   */
  async refreshCatalog() {
    if (this.disposed || !this.catalog) return;
    const generation = this.generation;
    const context = this.context;
    try {
      const catalog = await request<Catalog>(scoped('/catalog', context));
      if (generation === this.generation && context === this.context) this.catalog = catalog;
    } catch {
      // Offline for a moment: the next check tries again.
    }
  }

  /** The active workspace entry (Personal or an organisation, with the caller's role). */
  get current() {
    return this.contexts.find((context) => context.id === this.context);
  }

  /** A workspace seen before shows as it was at once, and is brought up to date behind it. */
  async changeContext(context: ContextId) {
    this.generation++;
    this.context = context;
    const seen = this.kept.get(context);
    this.catalog = seen?.catalog ?? null;
    this.sessions = [];
    this.listChats(seen?.sessions ?? [], false);
    this.ready = !!seen;
    this.settled = false;
    localStorage.setItem(CONTEXT_KEY, context);
    await this.refresh();
  }

  /** Reads a workspace about to be opened (a pointer on it in the menu), so it opens at once. */
  warm(context: ContextId) {
    if (context === this.context || this.kept.has(context) || this.warming.has(context)) return;
    this.warming.add(context);
    void this.read(context)
      .then(([catalog, sessions]) => {
        if (!this.kept.has(context)) this.kept.set(context, { catalog, sessions });
      })
      .catch(() => {})
      .finally(() => this.warming.delete(context));
  }

  /** Restores the last workspace if the user still belongs to it; otherwise Personal. */
  async initialize() {
    const saved = localStorage.getItem(CONTEXT_KEY);
    if (saved?.startsWith('org:')) {
      try {
        // Shared workspaces come from modules; the catalog lists the ones this user still belongs to.
        const { contexts } = await request<Catalog>(scoped('/catalog', 'personal'));
        if (contexts.some((context) => context.id === saved)) this.context = saved;
        else localStorage.removeItem(CONTEXT_KEY);
      } catch {
        /* fall back to Personal */
      }
    }
    await this.refresh();
  }
}

export const useWorkspace = () => getContext<Workspace>('workspace');

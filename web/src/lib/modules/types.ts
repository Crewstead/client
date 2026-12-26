import type { Component } from 'svelte';
import type { ContextId, Session, TimelineItem } from '@crewstead/core/protocol';

/** Lazily imported module UI, so a turned-off module's code is never loaded. */
export type Lazy<Props extends Record<string, unknown>> = () => Promise<{
  default: Component<Props>;
}>;

/** Props each UI slot passes to the panels modules contribute to it. */
export interface SlotProps {
  /** Settings → Models: the user's own models and how to set them up. `note` explains where they apply. */
  'personal-models': { note: string };
  /** Inside the Personal models list, after provider connections (e.g. Claude Code on a computer). */
  'personal-providers': { changed: () => Promise<void> };
  /** Settings → Models, after the model sections (e.g. development tools). */
  models: Record<string, never>;
  /** A shared workspace's settings page, below its members. */
  workspace: { context: ContextId; name: string; canManage: boolean };
  /** Settings → Built-in tools: each panel renders one `<li>` row (name, status, control) in the shared card. */
  tools: Record<string, never>;
  /**
   * A chat's side panel, above the core sections (e.g. the skills in use). `full`: shown in a view of
   * its own (the experimental activity bar), so nothing is cut short.
   */
  'chat-panel': { session: Session; full?: boolean };
  /**
   * A chat's header, before its own buttons: one compact button each (skills, scheduled tasks).
   * `extras`: what the modules' server parts added to the chat as it opened, by key.
   */
  'chat-header': { session: Session; extras: Record<string, unknown> };
  /** The plans page (/plans): a project's plans, or one plan when `plan` names its folder. */
  'plan-page': { project: string; plan?: string };
  /** Over a chat's prompt box, beside its queued messages (a workflow's run). */
  'composer-above': { session: Session };
  /** The left panel, above the account: something to act on wherever the owner is (a sign-in ending). */
  'sidebar-notices': Record<string, never>;
}
export type SlotName = keyof SlotProps;

/** Where a section sits in the Settings list (docs/plan/29-settings-design.md in the server repository). */
export type SettingsGroup = 'general' | 'chats' | 'tools' | 'account' | 'developer';

export interface SettingsTab {
  id: string;
  label: string;
  group: SettingsGroup;
  /** Position inside its group. */
  order: number;
  load: Lazy<Record<string, never>>;
}
export type SettingsPanel = {
  [Slot in SlotName]: {
    slot: Slot;
    order: number;
    load: Lazy<SlotProps[Slot]>;
    /** A chat-panel part that takes an icon of its own in the experimental activity bar. */
    view?: ChatView;
  };
}[SlotName];

/** An icon in a chat's activity bar and the view it opens, as VS Code's side bar views. */
export interface ChatView {
  id: string;
  label: string;
  icon: Component<{ size?: number }>;
  /** Shown in the view while it holds nothing. */
  empty: string;
  /** Only in chats on a project folder, not the cloud or the whole computer. */
  project?: boolean;
}

/** A page at /settings/<section>/<id>, e.g. one organisation. */
export interface SettingsPage {
  section: string;
  load: Lazy<{ id: string }>;
}
/** An extra choice in "Connect a provider" (Personal only) that opens the module's own setup. */
export interface ConnectOption {
  id: string;
  label: string;
  hint: string;
  /** Shown when chosen, before Continue. */
  description: string;
  /** `opened` runs once the option's own dialog shows, so the provider list stays until then. */
  load: Lazy<{ close: () => void; opened?: () => void }>;
}
/** A link in the workspace menu; `href` is an app path such as "/settings?tab=organisations". */
export interface WorkspaceAction {
  label: string;
  href: string;
}

/** A link in the sidebar, under Live browsers; `href` is an app path such as "/settings?tab=scheduled". */
export interface SidebarLink {
  label: string;
  href: string;
  icon: Component<{ size?: number }>;
}

/** An action in a project's menu (right click on its tile); `confirm` asks again, as RowMenu's do. */
export interface ProjectAction {
  label: string;
  confirm?: string;
  /** `project` is the hub's id, "<machine id>:<project id>". */
  run: (project: string) => Promise<unknown>;
}

/** Something the user can mention as "@name" in a message, e.g. a skill. */
export interface Mention {
  name: string;
  hint: string;
}

/**
 * A client module: the UI one server module contributes. Core reads these descriptors and never
 * imports module internals; a module shows only while the hub reports that module as on.
 */
export interface ClientModule {
  id: string;
  tabs?: SettingsTab[];
  panels?: SettingsPanel[];
  pages?: SettingsPage[];
  connectOptions?: ConnectOption[];
  workspaceActions?: WorkspaceAction[];
  sidebarLinks?: SidebarLink[];
  projectActions?: ProjectAction[];
  /** How a chat shows calls of this module's own tools, by tool name, instead of the plain tool row. */
  toolViews?: Record<string, Lazy<{ item: TimelineItem; chat?: string }>>;
  /**
   * What a reply can place on a line of its own as `[kind:ref]`, by kind: e.g. `[walkthrough:2]`
   * shows the chat's second walkthrough card there. `chat` is the chat shown.
   */
  embeds?: Record<string, Lazy<{ ref: string; chat: string }>>;
  /** Names offered after "@" in the prompt box. */
  mentions?: () => Promise<Mention[]>;
  /**
   * API path of browser sessions this module can show live: GET it to list them, GET
   * `<path>/<key>/stream` to watch one, POST `<path>/<key>/<control>` to steer it.
   */
  liveBrowsers?: string;
}

<script lang="ts">
  import { untrack } from 'svelte';
  import {
    Bot,
    GitBranch,
    Globe,
    List,
    ListTree,
    Plus,
    Radar,
    RefreshCw,
    SquareTerminal,
    X,
  } from '@lucide/svelte';
  import type { Project, Session } from '@crewstead/core/protocol';
  import ResizeHandle from '../ResizeHandle.svelte';
  import { chatPanelWidth } from '#lib/panel-widths.svelte.ts';
  import ModuleSlot from '#lib/modules/ModuleSlot.svelte';
  import { activeModules, panelsFor } from '#lib/modules/registry.ts';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import ActivityBar, { savedView, type ActivityView } from './ActivityBar.svelte';
  import PanelBrowsers from './PanelBrowsers.svelte';
  import PanelSubagents from './PanelSubagents.svelte';
  import PanelTerminals from './PanelTerminals.svelte';
  import PanelWatches from './PanelWatches.svelte';
  import GitView from './GitView.svelte';
  import { useTerminals } from '#lib/terminals/terminals.svelte.ts';
  import { GitChanges } from './git-changes.svelte.ts';
  import '@crewstead/ui/chat-panel.css';
  import '@crewstead/ui/panel-tabs.css';
  import '@crewstead/ui/activity-bar.css';
  let {
    session,
    project,
    close,
    usedBrowser = false,
  }: {
    session: Session;
    /** The chat's project, while its computer is online. */
    project?: Project | undefined;
    close: () => void;
    /** The chat used a browser, so its section stays once they have closed. */
    usedBrowser?: boolean;
  } = $props();
  let picked = $state(savedView());
  // Source control and plans belong to a project folder, not the cloud or the whole computer.
  const place = $derived(
    session.projectId && !session.projectId.endsWith(':computer') ? session.projectId : undefined,
  );
  const git = new GitChanges();
  /** How often Source Control is read again while a reply changes files. */
  const RUNNING_READ_MS = 5_000;
  const terminals = useTerminals();
  const workspace = useWorkspace();
  // Modules' own views (Plans, Walkthroughs), in their order.
  const moduleViews = $derived(
    panelsFor(activeModules(workspace.catalog?.modules), 'chat-panel').flatMap((panel) =>
      panel.view && (place || !panel.view.project) ? [panel.view] : [],
    ),
  );
  const views = $derived([
    { id: 'subagents' as const, label: 'Subagents', icon: Bot },
    { id: 'watches' as const, label: 'Watches', icon: Radar },
    { id: 'terminals' as const, label: 'Terminals', icon: SquareTerminal },
    { id: 'browsers' as const, label: 'Browsers', icon: Globe },
    ...(place
      ? [{ id: 'git' as const, label: 'Source Control', icon: GitBranch, badge: git.count }]
      : []),
    ...moduleViews,
  ]);
  const view = $derived<ActivityView>(
    views.some((entry) => entry.id === picked) ? picked : 'subagents',
  );
  // Read when the project comes online, Source Control is opened or the chat settles; while a reply
  // runs, at most every few seconds and never over a read still under way.
  let readAt = 0;
  $effect(() => {
    if (!place || !project) return;
    const running = session.status === 'running' || session.status === 'awaiting_approval';
    void session.updatedAt;
    void (view === 'git');
    untrack(() => {
      if (running && (git.loading || (git.repos && Date.now() - readAt < RUNNING_READ_MS))) return;
      readAt = Date.now();
      void git.load(place);
    });
  });
  const empty = $derived<Record<ActivityView, string>>({
    ...Object.fromEntries(moduleViews.map((entry) => [entry.id, entry.empty])),
    subagents: 'No subagents in this chat.',
    watches: 'No watches.',
    terminals: 'No terminals.',
    browsers: 'No browsers open.',
    git: '',
  });
</script>

<!-- Experimental (Appearance): the details panel as VS Code's side bar, one view per icon. -->
<aside class="chat-panel activity-layout" aria-label="Chat details">
  <ResizeHandle panel={chatPanelWidth} edge="left" label="Resize the details panel" />
  <ActivityBar {views} bind:current={() => view, (to) => (picked = to)} />
  <header class="chat-panel-header">
    <h2 class="activity-title">{views.find((entry) => entry.id === view)?.label}</h2>
    {#if view === 'git' && place && git.repos?.length}<button
        type="button"
        class="icon-button"
        aria-label={git.tree ? 'View as List' : 'View as Tree'}
        title={git.tree ? 'View as List' : 'View as Tree'}
        onclick={() => git.setTree(!git.tree)}
        >{#if git.tree}<List size={16} />{:else}<ListTree size={16} />{/if}</button
      ><button
        type="button"
        class="icon-button"
        aria-label="Refresh"
        title="Refresh"
        disabled={git.loading}
        onclick={() => void git.load(place)}
        ><RefreshCw size={15} class={git.loading ? 'spin' : ''} /></button
      >{/if}
    {#if view === 'terminals' && terminals?.typing}<button
        type="button"
        class="icon-button"
        aria-label="New terminal"
        title="New terminal"
        onclick={() => terminals.open({ cols: 120, rows: 30 })}><Plus size={16} /></button
      >{/if}
    <button class="icon-button" aria-label="Close details" onclick={close}><X size={16} /></button>
  </header>
  <!-- Every view stays mounted, so what runs keeps updating (and its dot shows) while another is open. -->
  <div class="chat-panel-body">
    {#each views as entry (entry.id)}
      <div
        class="panel-pane"
        role="tabpanel"
        id={`activity-pane-${entry.id}`}
        aria-labelledby={`activity-tab-${entry.id}`}
        hidden={view !== entry.id}
      >
        {#if entry.id === 'subagents'}<PanelSubagents {session} full /><ModuleSlot
            slot="chat-panel"
            props={{ session, full: true }}
            view={null}
          />
        {:else if entry.id === 'watches'}<PanelWatches {session} />
        {:else if entry.id === 'terminals'}<PanelTerminals />
        {:else if entry.id === 'browsers'}<PanelBrowsers {session} used={usedBrowser} />
        {:else if entry.id === 'git'}<GitView {git} sessionId={session.id} online={!!project} />
        {:else}<ModuleSlot slot="chat-panel" props={{ session, full: true }} view={entry.id} />{/if}
        {#if empty[entry.id]}<p class="panel-empty panel-pane-empty">{empty[entry.id]}</p>{/if}
      </div>
    {/each}
  </div>
</aside>

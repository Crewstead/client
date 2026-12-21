<script lang="ts">
  import { untrack } from 'svelte';
  import {
    Bot,
    GitBranch,
    Globe,
    List,
    ListChecks,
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
  }: {
    session: Session;
    /** The chat's project, while its computer is online. */
    project?: Project | undefined;
    close: () => void;
  } = $props();
  let picked = $state(savedView());
  let collapsed = $state(false);
  // Source control and plans belong to a project folder, not the cloud or the whole computer.
  const place = $derived(
    session.projectId && !session.projectId.endsWith(':computer') ? session.projectId : undefined,
  );
  const git = new GitChanges();
  const terminals = useTerminals();
  const views = $derived([
    { id: 'subagents' as const, label: 'Subagents', icon: Bot },
    { id: 'watches' as const, label: 'Watches', icon: Radar },
    { id: 'terminals' as const, label: 'Terminals', icon: SquareTerminal },
    { id: 'browsers' as const, label: 'Browsers', icon: Globe },
    // Always there, as in VS Code; a chat with no project folder says so in it.
    { id: 'git' as const, label: 'Source Control', icon: GitBranch, badge: place ? git.count : 0 },
    ...(place ? [{ id: 'plans' as const, label: 'Plans', icon: ListChecks }] : []),
  ]);
  const view = $derived<ActivityView>(
    views.some((entry) => entry.id === picked) ? picked : 'subagents',
  );
  // Read again when the chat settles, the project comes online, or Source Control is opened.
  $effect(() => {
    if (!place || !project) return;
    if (session.status === 'running' || session.status === 'awaiting_approval') return;
    void session.updatedAt;
    void (view === 'git');
    untrack(() => void git.load(place));
  });
  const empty = $derived<Record<ActivityView, string>>({
    subagents: 'No subagents in this chat.',
    watches: 'No watches.',
    terminals: 'No terminals.',
    browsers: 'No browsers open.',
    git: place ? '' : 'No project folder in this chat.',
    plans: 'No plans in this project.',
  });
</script>

<!-- Experimental (Appearance): the details panel as VS Code's side bar, one view per icon. -->
<aside class="chat-panel activity-layout" class:collapsed aria-label="Chat details">
  {#if !collapsed}<ResizeHandle
      panel={chatPanelWidth}
      edge="left"
      label="Resize the details panel"
    />{/if}
  <ActivityBar {views} bind:current={() => view, (to) => (picked = to)} bind:collapsed />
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
        {#if entry.id === 'subagents'}<PanelSubagents {session} full />
        {:else if entry.id === 'watches'}<PanelWatches {session} />
        {:else if entry.id === 'terminals'}<PanelTerminals />
        {:else if entry.id === 'browsers'}<PanelBrowsers {session} />
        {:else if entry.id === 'git' && place}<GitView
            {git}
            sessionId={session.id}
            online={!!project}
          />
        {:else if entry.id === 'plans'}<ModuleSlot
            slot="chat-panel"
            props={{ session, full: true }}
          />{/if}
        {#if empty[entry.id]}<p class="panel-empty panel-pane-empty">{empty[entry.id]}</p>{/if}
      </div>
    {/each}
  </div>
</aside>

<script lang="ts">
  import { addProject, canAddProject } from '#lib/desktop/add-project.ts';
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import EmptyState from '#lib/components/EmptyState.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import { onMount } from 'svelte';
  import { Monitor, Plus } from '@lucide/svelte';
  import type { MachineView } from '@crewstead/core/protocol';
  import { computerProjects, machines, machineState } from './api.ts';
  import ProjectRow from './ProjectRow.svelte';
  import WholeComputerRow from './WholeComputerRow.svelte';
  import TerminalsRow from './TerminalsRow.svelte';
  import AddComputer from './AddComputer.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { notices, showError } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/settings-cards.css';
  import '@crewstead/ui/providers.css';
  import '@crewstead/ui/projects.css';
  let list = $state<MachineView[]>([]);
  /** The workspace each project was added to, by "<machine id>:<project id>". */
  let placed = $state<Record<string, string>>({});
  // The hub's own Claude Code service runs only Claude Code: no projects, terminals or whole computer.
  const computers = $derived(list.filter((machine) => !machine.hosted));
  let loaded = $state(false);
  /** The list is polled: a failure shows once, not again on every try until it works. */
  let loadFailed = false;
  const workspace = useWorkspace();
  let adding = $state(false);
  let connecting = $state(false);
  async function add() {
    adding = true;
    // To the workspace open now, like + under the projects on the left.
    const result = await addProject(workspace);
    adding = false;
    if (result === 'cancelled') return;
    if ('problem' in result) notices.show(result.problem);
    await load();
  }
  async function load() {
    try {
      // A hub from before projects had workspaces has none to say: all are Personal.
      [list, placed] = await Promise.all([
        machines.list(),
        computerProjects.workspaces().catch(() => ({})),
      ]);
      loadFailed = false;
    } catch (cause) {
      if (!loadFailed) showError(cause, 'Could not load your computers.');
      loadFailed = true;
    } finally {
      loaded = true;
    }
  }
  /** After a change: reload. */
  const changed = () => void load();
  onMount(() => {
    void load();
    // Projects change when they are added on a computer, or it goes on- or offline.
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  });
</script>

<section class="settings-section" aria-label="Projects">
  <SettingsHeading page title="Projects">
    Folders and computers chats can work in.
    {#snippet action()}<button class="button subtle small" onclick={() => (connecting = true)}
        ><Monitor size={14} aria-hidden="true" />Connect a computer</button
      >{#if canAddProject()}<button class="button subtle small" disabled={adding} onclick={add}
          ><Plus size={14} aria-hidden="true" />Add project</button
        >{/if}{/snippet}
  </SettingsHeading>
  {#if !loaded}
    <div class="settings-card"><LoadingRows label="Loading your computers" rows={3} /></div>
  {/if}
  <div class="computer-list">
    {#each computers as machine (machine.id)}
      <div
        class="settings-card provider-groups computer-card"
        role="group"
        aria-label={`Computer ${machine.name}`}
      >
        <div class="provider-group">
          <div class="provider-head">
            <Monitor size={18} aria-hidden="true" />
            <span class="project-text">
              <span class="row-name">{machine.name}</span>
              <span class="row-status" role="status"
                ><span class="status-dot" class:online={machine.online}></span>{machineState(
                  machine,
                )}</span
              >
            </span>
          </div>
          <ul aria-label={`Project folders on ${machine.name}`}>
            {#if !machine.online}
              <li class="provider-empty">
                Crewstead is not running there or cannot reach this hub. Open the Crewstead app on {machine.name}
                to use it again; its projects come back as they were.
              </li>
            {/if}
            {#if machine.online}<WholeComputerRow {machine} {changed} /><TerminalsRow
                {machine}
                {changed}
              />{/if}
            {#each machine.projects as project (project.id)}
              <ProjectRow
                machineId={machine.id}
                {project}
                sandbox={machine.sandbox}
                browser={machine.browser}
                online={machine.online}
                workspace={placed[`${machine.id}:${project.id}`]}
                {changed}
              />
            {:else}
              <li class="provider-empty">
                No projects on this computer yet.{#if !canAddProject()}
                  Add one in the Crewstead app there, or run <code
                    >crewstead add &lt;folder&gt;</code
                  >
                  in a terminal there.{/if}
              </li>
            {/each}
            {#if machine.projects.length && !machine.sandbox}<li class="provider-empty">
                No sandbox here: commands run as you, each one approved. {#each (machine.sandboxProblem ?? 'Install bubblewrap (`bwrap`) to isolate them.').split('`') as part, index (index)}{#if index % 2}<code
                      >{part}</code
                    >{:else}{part}{/if}{/each}
              </li>{/if}
            {#if machine.projects.length && machine.online && !machine.browser}<li
                class="provider-empty"
              >
                No browser here yet: run <code>crewstead install-browser</code> on that computer.
              </li>{/if}
          </ul>
        </div>
      </div>
    {/each}
  </div>
  {#if loaded && !computers.length}
    <EmptyState
      text="No computers yet. Sign in to this hub in the Crewstead app on a computer and let chats use it, or connect one here."
    />
  {/if}
  {#if loaded && computers.length}
    <p class="settings-footnote">
      {#if canAddProject()}
        Add project picks a folder on this computer; to add one on another computer, open Crewstead
        there.
      {:else}
        Projects are added on the computer itself: in the Crewstead app there, or with
        <code>crewstead add &lt;folder&gt;</code> in a terminal there.
      {/if}
      Whole-computer chats are turned on there with <code>crewstead computer on</code>. Removing a
      project never touches its files.
    </p>
  {/if}
</section>
{#if connecting}<AddComputer
    close={() => {
      connecting = false;
      void load();
    }}
  />{/if}

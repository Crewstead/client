<script lang="ts">
  import { closeOutside } from '#lib/close-outside.ts';
  import { resolve } from '$app/paths';
  import { LoaderCircle, Plus } from '@lucide/svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import '@crewstead/ui/dialogs.css';
  import '@crewstead/ui/place-dialog.css';
  import '@crewstead/ui/add-project.css';
  let {
    added,
    problem,
    close,
    tile = false,
  }: {
    /** A project was added and the hub lists it: open it. */
    added: (id: string) => void;
    /** What went wrong, or '' once it is fine again. */
    problem: (text: string) => void;
    /** Closes the panel on a phone, when a link leaves it. */
    close: () => void;
    /** Shown as a tile at the foot of the projects bar. */
    tile?: boolean;
  } = $props();
  const workspace = useWorkspace();
  /** Inside the Crewstead app, which can pick a folder on this computer; absent in a browser. */
  const desktop = (
    globalThis as { crewsteadDesktop?: { addProject?: (workspace: string) => Promise<string> } }
  ).crewsteadDesktop;
  let adding = $state(false);
  let explaining = $state(false);
  let dialog = $state<HTMLDialogElement>();

  /** This workspace's projects, by id. */
  const listed = () => new Set((workspace.catalog?.projects ?? []).map((project) => project.id));

  /**
   * In the app: picks a folder on this computer and adds it as a project of this workspace (each
   * workspace has its own projects; the same folder may be one in several), then opens it.
   */
  async function add() {
    // Projects are on the owner's own computers, which an organisation may not allow.
    if (workspace.context !== 'personal' && !workspace.catalog?.policy.allowPersonal) {
      problem('This organisation does not allow members’ own computers.');
      return;
    }
    if (!desktop?.addProject) {
      explaining = true;
      return;
    }
    adding = true;
    problem('');
    const before = listed();
    const answer = await desktop.addProject(workspace.context).catch(() => 'Could not add it.');
    if (answer) {
      if (answer !== 'cancelled') problem(answer);
      adding = false;
      return;
    }
    // The computer tells the hub about it a moment later.
    for (let attempt = 0; attempt < 12; attempt++) {
      await workspace.refresh();
      const found = [...listed()].find((id) => !before.has(id));
      if (found) {
        adding = false;
        return added(found);
      }
      await new Promise((done) => setTimeout(done, 500));
    }
    adding = false;
    problem('Added. It will show here once the computer reports it.');
  }
</script>

<button
  class={tile ? 'rail-tile plain' : 'new-session'}
  aria-label="Add project"
  title={desktop?.addProject ? 'Add project: pick a folder on this computer' : 'Add project'}
  disabled={adding}
  onclick={add}
  >{#if adding}<LoaderCircle size={16} class="place-spin" />{:else}<Plus size={16} />{/if}</button
>

{#if explaining}
  <!-- In a browser: projects are folders on a computer, so they are added there. -->
  <dialog
    {@attach closeOutside}
    class="dialog-content add-project-dialog"
    aria-labelledby="add-project-title"
    bind:this={dialog}
    {@attach (node) => node.showModal()}
    onclose={() => (explaining = false)}
  >
    <h2 class="dialog-title" id="add-project-title">Add a project</h2>
    <p class="dialog-description">
      A project is a folder on one of your computers, so it is added there. Open the Crewstead app
      on that computer and press <strong>+</strong> under the projects on the left to pick a folder.
    </p>
    <p class="muted-text">Or, in a terminal on that computer:</p>
    <pre><code
        >crewstead add {workspace.context === 'personal'
          ? ''
          : `--workspace ${workspace.context} `}&lt;folder&gt; [name]</code
      ></pre>
    <div class="dialog-actions">
      <a
        class="button subtle"
        href="https://github.com/Crewstead/client/releases/latest"
        target="_blank"
        rel="noreferrer">Get the app</a
      >
      <a
        class="button subtle"
        href={resolve('/settings?tab=projects')}
        onclick={() => {
          dialog?.close();
          close();
        }}>Project settings</a
      >
      <button class="button" onclick={() => dialog?.close()}>OK</button>
    </div>
  </dialog>
{/if}

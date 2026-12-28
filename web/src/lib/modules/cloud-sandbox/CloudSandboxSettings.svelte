<script lang="ts">
  import type { CloudSandboxView } from '@crewstead/core/protocol';
  import { request } from '#lib/api.ts';
  import { showError } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/settings-cards.css';
  import '@crewstead/ui/providers.css';
  import '@crewstead/ui/switch.css';
  import '@crewstead/ui/projects.css';
  let view = $state<CloudSandboxView>();
  let busy = $state(false);
  /** Its state could not be read: the row stops waiting for it. */
  let failed = $state(false);
  $effect(() => {
    void request<CloudSandboxView>('/cloud-sandbox')
      .then((value) => (view = value))
      .catch((cause) => {
        failed = true;
        showError(cause, 'Could not load.');
      });
  });
  async function set(enabled: boolean) {
    busy = true;
    try {
      view = await request<CloudSandboxView>('/cloud-sandbox', {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
    } catch (cause) {
      showError(cause, 'That did not work.');
    } finally {
      busy = false;
    }
  }
</script>

<!-- Drawn at once, so the row never appears late; its state fills in when it arrives. -->
{#if !view}
  <li aria-label="Code sandbox on the server" aria-busy={!failed}>
    <span class="project-text">
      <span class="row-name">Code sandbox</span>
      <span class="row-status"
        ><span class="status-dot"></span>{failed ? 'Unknown' : 'Checking…'}</span
      >
    </span>
    {#if !failed}<span class="loading-bar control" aria-hidden="true"></span>{/if}
  </li>
{:else}
  <li aria-label="Code sandbox on the server">
    <span class="project-text">
      <span
        class="row-name"
        title="A throwaway Linux sandbox per chat without a project, to write files and run code: no access to the hub’s data or your computers, public websites only. Deleted after a day unused; turning it off deletes them all."
        >Code sandbox</span
      >
      <span class="row-status"
        ><span class="status-dot" class:online={view.enabled && !view.missing.length}></span>{view
          .missing.length
          ? `Not available on this hub: it needs ${view.missing.join(', ')}`
          : busy && !view.enabled
            ? 'Setting up (the first time downloads gVisor)'
            : view.enabled
              ? `On · ${view.sandboxes} of ${view.limit} in use · for chats without a project`
              : 'Off · for chats without a project'}</span
      >
    </span>
    <input
      type="checkbox"
      class="switch"
      aria-label="Code sandbox on the server"
      checked={view.enabled && !view.missing.length}
      disabled={!view.canManage || busy || view.missing.length > 0}
      onchange={(event) => set(event.currentTarget.checked)}
    />
  </li>
{/if}

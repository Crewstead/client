<script lang="ts">
  import type { ServerBrowserView } from '@crewstead/core/protocol';
  import { request } from '#lib/api.ts';
  import { showError } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/settings-cards.css';
  import '@crewstead/ui/switch.css';
  import '@crewstead/ui/providers.css';
  import '@crewstead/ui/projects.css';
  let view = $state<ServerBrowserView>();
  let busy = $state(false);
  /** Its state could not be read: the row stops waiting for it. */
  let failed = $state(false);
  $effect(() => {
    void request<ServerBrowserView>('/server-browser')
      .then((value) => (view = value))
      .catch((cause) => {
        failed = true;
        showError(cause, 'Could not load.');
      });
  });
  async function set(enabled: boolean) {
    busy = true;
    try {
      view = await request<ServerBrowserView>('/server-browser', {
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
  <li aria-label="Browser on the server" aria-busy={!failed}>
    <span class="project-text">
      <span class="row-name">Browser on the server</span>
      <span class="row-status"
        ><span class="status-dot"></span>{failed ? 'Unknown' : 'Checking…'}</span
      >
    </span>
    {#if !failed}<span class="loading-bar control" aria-hidden="true"></span>{/if}
  </li>
{:else}
  <li aria-label="Browser on the server">
    <span class="project-text">
      <span
        class="row-name"
        title="A chat with a project uses its computer’s browser; any other chat gets its own browser on this hub. Public websites only, never this server or private networks. Opening pages and clicking still ask."
        >Browser on the server</span
      >
      <span class="row-status"
        ><span class="status-dot" class:online={view.enabled && view.installed}
        ></span>{!view.installed
          ? 'Not installed: run pnpm install-browser on the server'
          : view.enabled
            ? `On · ${view.sessions} of ${view.limit} in use`
            : 'Off'} · for chats without a project</span
      >
    </span>
    <input
      type="checkbox"
      class="switch"
      aria-label="Browser on the server"
      checked={view.enabled}
      disabled={!view.canManage || busy || !view.installed}
      onchange={(event) => set(event.currentTarget.checked)}
    />
  </li>
{/if}

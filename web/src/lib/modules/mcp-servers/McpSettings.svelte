<script lang="ts">
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import EmptyState from '#lib/components/EmptyState.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import { Plus } from '@lucide/svelte';
  import type { McpServer } from '@crewstead/core/protocol';
  import { mcpServers } from './api.ts';
  import McpAddDialog from './McpAddDialog.svelte';
  import McpServerDialog from './McpServerDialog.svelte';
  import McpServerRow from './McpServerRow.svelte';
  import { McpSignIn } from './sign-in.svelte.ts';
  import { showError } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/switch.css';
  import '@crewstead/ui/skills.css';
  import '@crewstead/ui/mcp.css';
  let list = $state<McpServer[]>();
  let failed = $state(false);
  let editing = $state<{ server?: McpServer }>();
  let adding = $state(false);
  async function refresh() {
    try {
      list = await mcpServers.list();
      failed = false;
    } catch (cause) {
      failed = true;
      showError(cause, 'Could not load MCP servers.');
    }
  }
  $effect(() => void refresh());
  const signIn = new McpSignIn();
  $effect(() => () => signIn.stop());
  function startSignIn(id: string) {
    signIn
      .start(id, () => !!list?.find((server) => server.id === id)?.signIn?.signedIn, refresh)
      .catch((cause: unknown) => showError(cause, 'Could not start the sign-in.'));
  }
  async function act(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (cause) {
      showError(cause, 'That did not work.');
    }
    await refresh();
  }
</script>

<section class="settings-section" aria-label="MCP servers">
  <SettingsHeading page title="MCP servers">
    Tools from other services. Each call asks first unless you allow it.
    {#snippet action()}<button class="button subtle small" onclick={() => (adding = true)}
        ><Plus size={14} aria-hidden="true" />Add server</button
      >{/snippet}
  </SettingsHeading>
  {#if list?.length}
    <ul class="settings-card skill-list" aria-label="Your MCP servers">
      {#each list as server (server.id)}
        <McpServerRow
          {server}
          {act}
          edit={() => (editing = { server })}
          signIn={() => startSignIn(server.id)}
          waiting={signIn.waiting === server.id}
          link={signIn.waiting === server.id ? signIn.link : ''}
        />
      {/each}
    </ul>
  {:else if list}
    <EmptyState text="No MCP servers yet." />
  {:else if !failed}
    <div class="settings-card"><LoadingRows label="Loading MCP servers" /></div>
  {/if}
</section>
{#if adding}<McpAddDialog
    taken={list?.map((server) => server.name) ?? []}
    custom={() => (editing = {})}
    close={(added, needsSignIn) => {
      adding = false;
      if (!added) return;
      void refresh();
      if (needsSignIn) startSignIn(added.id);
    }}
  />{/if}
{#if editing}<McpServerDialog
    {...editing.server ? { server: editing.server } : {}}
    close={(saved) => {
      editing = undefined;
      if (saved) void refresh();
    }}
  />{/if}

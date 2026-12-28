<script lang="ts">
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import EmptyState from '#lib/components/EmptyState.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import type { ScheduledTask } from '@crewstead/core/protocol';
  import { tasks } from './api.ts';
  import TaskDialog from './TaskDialog.svelte';
  import TaskList from './TaskList.svelte';
  import { showError } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/settings-cards.css';
  let list = $state<ScheduledTask[]>();
  let failed = $state(false);
  let editing = $state<ScheduledTask>();
  async function refresh() {
    try {
      list = await tasks.list();
      failed = false;
    } catch (cause) {
      failed = true;
      showError(cause, 'Could not load scheduled tasks.');
    }
  }
  $effect(() => void refresh());
  $effect(() => void tasks.saveZone());
</script>

<section class="settings-section" aria-label="Scheduled">
  <SettingsHeading page title="Scheduled tasks">
    Prompts sent at set times. A run posts in its chat only when it has something to say.
  </SettingsHeading>
  {#if list?.length}
    <div class="settings-card">
      <TaskList {list} showChat edit={(task) => (editing = task)} changed={() => void refresh()} />
    </div>
  {:else if list}
    <EmptyState text="No scheduled tasks yet. Ask a chat to schedule something." />
  {:else if !failed}
    <div class="settings-card"><LoadingRows label="Loading scheduled tasks" /></div>
  {/if}
</section>
{#if editing}<TaskDialog
    chatId={editing.chatId}
    task={editing}
    close={(saved) => {
      editing = undefined;
      if (saved) void refresh();
    }}
  />{/if}

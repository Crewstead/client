<script lang="ts">
  import { resolve } from '$app/paths';
  import { List, Play, Workflow as WorkflowIcon } from '@lucide/svelte';
  import type { Session, Workflow } from '@crewstead/core/protocol';
  import HeaderPopover from '#lib/components/HeaderPopover.svelte';
  import { workflows } from './api.ts';
  import { runState } from './run-state.svelte.ts';
  let { session }: { session: Session; extras: Record<string, unknown> } = $props();
  let open = $state(false);
  let list = $state<Workflow[]>();
  let chosen = $state<Workflow>();
  let input = $state('');
  let busy = $state(false);
  let error = $state('');
  $effect(() => {
    if (!open) return;
    chosen = undefined;
    error = '';
    workflows
      .list()
      .then((read) => (list = read))
      .catch(() => (list = []));
  });
  const running = $derived(
    ['running', 'waiting', 'paused'].includes(runState.runs[session.id]?.status ?? ''),
  );
  async function start() {
    if (!chosen) return;
    busy = true;
    error = '';
    try {
      runState.runs[session.id] = await workflows.start(chosen.id, session.id, input);
      input = '';
      open = false;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not start';
    } finally {
      busy = false;
    }
  }
</script>

<HeaderPopover bind:open label="Workflows" heading="Run a workflow" title="Workflows">
  {#snippet button()}<WorkflowIcon size={17} />{/snippet}
  <div class="popover-body">
    {#if chosen}
      <form
        class="wf-start"
        onsubmit={(event) => {
          event.preventDefault();
          void start();
        }}
      >
        <strong>{chosen.name}</strong>
        <textarea
          rows="5"
          aria-label="Workflow input"
          placeholder="Input: the {'{{input}}'} of its steps"
          bind:value={input}></textarea>
        <span class="wf-start-actions">
          <button type="button" class="button subtle small" onclick={() => (chosen = undefined)}
            >Back</button
          >
          <button type="submit" class="button primary small" disabled={busy || running}
            ><Play size={13} />Start</button
          >
        </span>
      </form>
    {:else if list?.length}
      <ul class="wf-pick">
        {#each list as workflow (workflow.id)}<li>
            <button type="button" disabled={running} onclick={() => (chosen = workflow)}
              >{workflow.name}</button
            >
          </li>{/each}
      </ul>
    {:else if list}<p class="popover-empty">No workflows yet.</p>{/if}
    {#if running}<p class="popover-empty">A workflow is running here.</p>{/if}
    {#if error}<p class="popover-empty failed" role="alert">{error}</p>{/if}
  </div>
  <div class="popover-foot">
    <a href={resolve('/settings?tab=workflows')} onclick={() => (open = false)}
      ><List size={14} />All workflows</a
    >
  </div>
</HeaderPopover>

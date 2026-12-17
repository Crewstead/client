<script lang="ts">
  import { LoaderCircle, Play, Square, Workflow as WorkflowIcon } from '@lucide/svelte';
  import type { Session, WorkflowRun } from '@crewstead/core/protocol';
  import { runs } from './api.ts';
  import { runState, watchRun } from './run-state.svelte.ts';
  import '@crewstead/ui/workflows.css';
  let { session }: { session: Session } = $props();
  let error = $state('');
  let busy = $state(false);
  // Read again as the chat changes: each step's message and reply move the run.
  const moves = $derived(
    `${session.id}:${session.status}:${session.items.length}:${session.items.at(-1)?.status ?? ''}`,
  );
  $effect(() => {
    void moves;
    void watchRun(session.id);
  });
  const run = $derived(runState.runs[session.id]);
  // Fresh steps work in subagents, which this chat does not show: read the run now and then.
  $effect(() => {
    if (run?.status !== 'running') return;
    const timer = setInterval(() => void watchRun(session.id), 2_500);
    return () => clearInterval(timer);
  });
  const live = $derived(
    run && (run.status === 'running' || run.status === 'waiting' || run.status === 'paused'),
  );
  const at = $derived(run?.graph.nodes.find((node) => node.id === run.node));
  const title = $derived(at && 'title' in at ? at.title : '');
  async function act(action: () => Promise<WorkflowRun>) {
    busy = true;
    error = '';
    try {
      runState.runs[session.id] = await action();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'That did not work';
    } finally {
      busy = false;
    }
  }
</script>

<!-- The workflow running in this chat: where it is, and what it waits for. -->
{#if run && live}
  <section class="queued wf-run" aria-label="Workflow">
    <header>
      <span class="wf-run-where"
        >{#if run.status === 'running'}<LoaderCircle size={13} class="spin" />{:else}<WorkflowIcon
            size={13}
          />{/if}<strong>{run.name}</strong><span>·</span><span class="wf-run-step">{title}</span
        >{#if run.attempt > 1}<span class="pill">try {run.attempt}</span>{/if}<small
          title="Steps sent, of the run's limit">{run.steps}/{run.graph.maxSteps ?? 30}</small
        ></span
      >
      <span class="wf-run-actions">
        {#if run.status === 'paused'}<button
            type="button"
            class="button subtle small"
            disabled={busy}
            onclick={() => act(() => runs.resume(run.id))}><Play size={13} />Continue</button
          >{/if}
        <button
          type="button"
          class="icon-button"
          aria-label="Stop the workflow"
          title="Stop the workflow"
          disabled={busy}
          onclick={() => act(() => runs.stop(run.id))}><Square size={12} /></button
        >
      </span>
    </header>
    {#if run.status === 'waiting' && at?.kind === 'wait'}
      <p class="wf-run-ask">{run.ask ?? at.prompt}</p>
      {#if at.outcomes?.length}<div class="wf-run-buttons">
          {#each at.outcomes as outcome (outcome)}<button
              type="button"
              class="button subtle small"
              disabled={busy}
              onclick={() => act(() => runs.answer(run.id, outcome))}>{outcome}</button
            >{/each}
        </div>{/if}
    {:else if run.status === 'paused' && run.reason}<p class="wf-run-ask">{run.reason}</p>{/if}
    {#if error}<p class="wf-run-ask failed" role="alert">{error}</p>{/if}
  </section>
{/if}

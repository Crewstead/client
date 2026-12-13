<script lang="ts">
  import { ChevronRight, Circle, CircleCheck, CircleDot, ListChecks, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import type { PlanStep } from '@crewstead/core/protocol';
  import { closeOutside } from '#lib/close-outside.ts';
  import '@crewstead/ui/dialogs.css';
  import '@crewstead/ui/plan-steps.css';
  let {
    steps,
    docked = false,
  }: {
    steps: PlanStep[];
    /** Above the prompt box while its turn runs; it moves to the end of the turn when that ends. */
    docked?: boolean;
  } = $props();
  const done = $derived(steps.filter((step) => step.status === 'completed').length);
  // Folded at the end of a turn with every step done; open while there is something to follow.
  const finished = $derived(!docked && done === steps.length);
  // Once the turn ended nothing is in progress any more: a step left so shows as not done.
  const status = (step: PlanStep) =>
    !docked && step.status === 'in_progress' ? 'pending' : step.status;
  // A long list above the prompt box takes one line, its current step; all of it opens in a dialog.
  const LONG = 4;
  const short = $derived(docked && steps.length > LONG);
  const current = $derived(
    steps.find((step) => step.status === 'in_progress') ??
      steps.find((step) => step.status !== 'completed') ??
      steps.at(-1)!,
  );
  let shown = $state(false);
  const id = $props.id();
</script>

{#snippet list()}
  <ol aria-label="Steps">
    {#each steps as step, index (index)}
      <li data-status={status(step)} class:live={docked && step.status === 'in_progress'}>
        {#if step.status === 'completed'}<CircleCheck size={14} aria-label="Done" />
        {:else if status(step) === 'in_progress'}<CircleDot size={14} aria-label="In progress" />
        {:else}<Circle size={14} aria-label="Not started" />{/if}
        <span>{step.step}</span>
      </li>
    {/each}
  </ol>
{/snippet}

<!-- The model's step list for this turn, as it last kept it with plan_update. -->
{#if short}
  <button
    type="button"
    class="plan-steps docked plan-line"
    data-status={current.status}
    onclick={() => (shown = true)}
    title="All steps"
    >{#if current.status === 'in_progress'}<CircleDot
        size={14}
        class="plan-live"
        aria-label="In progress"
      />
    {:else}<ListChecks size={14} aria-hidden="true" />{/if}<span class="plan-line-step"
      >{current.step}</span
    ><span class="plan-count">{done} of {steps.length} done</span><ChevronRight
      size={13}
      class="plan-chevron"
      aria-hidden="true"
    /></button
  >
  {#if shown}<dialog
      {@attach closeOutside}
      {@attach (node) => node.showModal()}
      class="dialog-content plan-dialog"
      aria-labelledby={`${id}-title`}
      onclose={() => (shown = false)}
    >
      <header class="plan-dialog-head">
        <h2 id={`${id}-title`} class="dialog-title">
          <ListChecks size={18} aria-hidden="true" />Steps
        </h2>
        <button class="icon-button" aria-label="Close" onclick={() => (shown = false)}
          ><X size={16} /></button
        >
      </header>
      <div class="plan-progress">
        <span class="plan-count">{done} of {steps.length} done</span>
        <div class="plan-bar" aria-hidden="true">
          <span style:width={`${(done / steps.length) * 100}%`}></span>
        </div>
      </div>
      <div class="plan-steps">{@render list()}</div>
    </dialog>{/if}
{:else}
  <!-- Open or folded only at first: after that it stays as the owner left it, as the chat goes on. -->
  <details
    class="plan-steps"
    class:docked
    {@attach (node) => {
      node.open = untrack(() => !finished);
    }}
  >
    <summary
      ><ListChecks size={14} aria-hidden="true" /><span>Steps</span><span class="plan-count"
        >{done} of {steps.length} done</span
      ><ChevronRight size={13} class="plan-chevron" aria-hidden="true" /></summary
    >
    {@render list()}
  </details>
{/if}

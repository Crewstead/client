<script lang="ts">
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import LoadingRows from '#lib/components/LoadingRows.svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { ChevronRight, FileUp, Plus } from '@lucide/svelte';
  import type { Workflow } from '@crewstead/core/protocol';
  import { blankGraph, readWorkflowFile, workflows, type WorkflowFields } from './api.ts';
  import '@crewstead/ui/connections.css';
  import '@crewstead/ui/settings-cards.css';
  let list = $state<Workflow[]>([]);
  let loaded = $state(false);
  let busy = $state(false);
  let error = $state('');
  let picker = $state<HTMLInputElement>();
  const steps = (workflow: Workflow) =>
    workflow.graph.nodes.filter((node) => node.kind === 'step' || node.kind === 'wait').length;
  async function create(fields: () => Promise<WorkflowFields>) {
    busy = true;
    error = '';
    try {
      const made = await workflows.create(await fields());
      await goto(resolve('/settings/[section]/[id]', { section: 'workflows', id: made.id }));
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not create a workflow';
      busy = false;
    }
  }
  onMount(async () => {
    try {
      list = await workflows.list();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not load workflows';
    } finally {
      loaded = true;
    }
  });
</script>

<section class="settings-section" aria-label="Workflows">
  <SettingsHeading page title="Workflows">
    Steps the hub sends into a chat one by one, checking each before the next.
    {#snippet action()}<button
        class="button subtle small"
        disabled={busy}
        onclick={() => picker?.click()}><FileUp size={14} aria-hidden="true" />Import</button
      ><button
        class="button subtle small"
        disabled={busy}
        onclick={() => create(async () => ({ name: 'New workflow', graph: blankGraph() }))}
        ><Plus size={14} aria-hidden="true" />New workflow</button
      >{/snippet}
  </SettingsHeading>
  <input
    bind:this={picker}
    type="file"
    accept=".json,application/json"
    hidden
    onchange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void create(async () => readWorkflowFile(await file.text()));
    }}
  />
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  <div class="settings-card">
    {#if !loaded}<LoadingRows label="Loading workflows" rows={2} />{/if}
    <ul aria-label="Your workflows">
      {#each list as workflow (workflow.id)}
        <li class="link-row">
          <a href={resolve('/settings/[section]/[id]', { section: 'workflows', id: workflow.id })}>
            <span class="row-name">{workflow.name}</span>
            <span class="row-meta"
              ><span>{steps(workflow)} {steps(workflow) === 1 ? 'step' : 'steps'}</span></span
            >
            <ChevronRight size={16} aria-hidden="true" />
          </a>
        </li>
      {:else}
        {#if loaded}<li class="provider-empty">No workflows yet.</li>{/if}
      {/each}
    </ul>
  </div>
</section>

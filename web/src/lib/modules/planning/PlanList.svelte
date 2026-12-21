<script lang="ts">
  import { ArrowLeft, ChevronRight, FileUp, TriangleAlert } from '@lucide/svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { chatBack } from '#lib/chat-back.svelte.ts';
  import { importPlan, plansHref, type PlanSummary } from './api.ts';
  import '@crewstead/ui/plans.css';
  let {
    project,
    name,
    plans,
    offline = false,
  }: { project: string; name: string; plans: PlanSummary[]; offline?: boolean } = $props();
  const words = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');
  let picker = $state<HTMLInputElement>();
  let busy = $state(false);
  let error = $state('');
  async function load(file: File) {
    busy = true;
    error = '';
    try {
      const { folder } = await importPlan(project, await file.text());
      await goto(resolve(plansHref(project, folder) as '/'));
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not import the plan.';
      busy = false;
    }
  }
  const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });
</script>

<div class="page-container plan-page">
  <a class="back-link" href={resolve(chatBack() as '/')}><ArrowLeft size={15} /> Back to chat</a>
  <header class="plan-head with-action">
    <div>
      <h1>Plans</h1>
      <p class="plan-sub">{name}</p>
    </div>
    <button class="button subtle small" disabled={busy} onclick={() => picker?.click()}
      ><FileUp size={14} />Import</button
    >
  </header>
  <input
    bind:this={picker}
    type="file"
    accept=".yaml,.yml,application/yaml,text/yaml,text/plain"
    hidden
    onchange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void load(file);
    }}
  />
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  {#if offline}<p class="plan-note" role="status">
      The computer is offline. These are the versions read last.
    </p>{/if}
  {#if plans.length}<ul class="plan-list" aria-label="Plans">
      {#each plans as plan (plan.folder)}
        <li>
          <a href={resolve(plansHref(project, plan.folder) as '/')}>
            <span class="plan-list-text"
              ><span class="plan-item-title">{plan.title}</span><span class="plan-short"
                >{plan.planId
                  ? `${words(plan.kind)} · ${words(plan.status).toLowerCase()} · ${day(plan.updated)}`
                  : `The file cannot be read · ${day(plan.updated)}`}</span
              ></span
            >
            {#if plan.errors}<span class="plan-badge" data-tone="bad"
                ><TriangleAlert size={12} /> Needs repair</span
              >{:else if plan.tasks}<span
                class="plan-badge"
                data-tone={plan.done === plan.tasks ? 'good' : 'muted'}
                >{plan.done} of {plan.tasks} tasks</span
              >{/if}
            <ChevronRight size={15} class="plan-list-go" />
          </a>
        </li>
      {/each}
    </ul>{:else}<p class="plan-empty">No plans in this project yet.</p>{/if}
</div>

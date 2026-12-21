<script lang="ts">
  import { LoaderCircle } from '@lucide/svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { readPlanDetail, type PlanDetail } from './api.ts';
  import { onPlansChanged, projectPlans } from './project-plans.svelte.ts';
  import PlanActions from './PlanActions.svelte';
  import PlanList from './PlanList.svelte';
  import PlanView from './PlanView.svelte';
  import '@crewstead/ui/plans.css';
  let { project, plan }: { project: string; plan?: string } = $props();
  const workspace = useWorkspace();
  const place = $derived(workspace.catalog?.projects.find((entry) => entry.id === project));
  const list = $derived(projectPlans(project));
  let detail = $state<PlanDetail>();
  let error = $state('');
  let problem = $state('');
  const readDetail = async () => {
    if (plan) detail = await readPlanDetail(project, plan);
  };
  const read = () => {
    error = '';
    // The list reads itself; an open plan reads again when the project's plans change.
    if (plan)
      readDetail().catch(
        (cause: unknown) =>
          (error = cause instanceof Error ? cause.message : 'Could not read the plan.'),
      );
  };
  $effect(() => {
    void plan;
    read();
    return onPlansChanged(project, read);
  });
</script>

{#if error || (!plan && list.error)}<div class="page-container">
    <p class="error-banner" role="alert">{error || list.error}</p>
  </div>
{:else if plan && detail?.plan}<PlanView {project} {detail} reload={readDetail} />
{:else if plan && detail}<div class="page-container">
    <p class="error-banner" role="alert">
      This plan cannot be read: {detail.row.errors?.join(' ')}
    </p>
    <PlanActions
      {project}
      {detail}
      openComments={0}
      reload={readDetail}
      report={(text) => (problem = text)}
    />
    {#if problem}<p class="error-banner" role="alert">{problem}</p>{/if}
  </div>
{:else if !plan && list.plans}<PlanList
    {project}
    name={place ? `${place.name}${place.machine ? ` on ${place.machine}` : ''}` : project}
    plans={list.plans}
    offline={list.offline}
  />
{:else}<div class="page-container">
    <p class="plan-loading" role="status" aria-label="Loading plans"><LoaderCircle size={18} /></p>
  </div>{/if}

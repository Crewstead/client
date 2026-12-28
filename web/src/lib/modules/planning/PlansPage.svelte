<script lang="ts">
  import { ArrowLeft, LoaderCircle } from '@lucide/svelte';
  import { resolve } from '$app/paths';
  import { chatBack } from '#lib/chat-back.svelte.ts';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { plansHref, readPlanDetail, type PlanDetail } from './api.ts';
  import { onPlansChanged, projectPlans } from './project-plans.svelte.ts';
  import PlanActions from './PlanActions.svelte';
  import PlanList from './PlanList.svelte';
  import PlanView from './PlanView.svelte';
  import { showError } from '#lib/notices.svelte.ts';
  import '@crewstead/ui/plans.css';
  let { project, plan }: { project: string; plan?: string } = $props();
  const workspace = useWorkspace();
  const place = $derived(workspace.catalog?.projects.find((entry) => entry.id === project));
  const list = $derived(projectPlans(project));
  let detail = $state<PlanDetail>();
  let failed = $state(false);
  const readDetail = async () => {
    if (plan) detail = await readPlanDetail(project, plan);
  };
  const read = () => {
    failed = false;
    // The list reads itself; an open plan reads again when the project's plans change.
    if (plan)
      readDetail().catch((cause: unknown) => {
        failed = true;
        showError(cause, 'Could not read the plan.');
      });
  };
  $effect(() => {
    void plan;
    read();
    return onPlansChanged(project, read);
  });
</script>

{#if (plan && failed) || (!plan && !list.plans && list.failed)}<div class="page-container">
    <a class="back-link" href={resolve((plan ? plansHref(project) : chatBack()) as '/')}
      ><ArrowLeft size={15} /> {plan ? 'Plans' : 'Back to chat'}</a
    >
  </div>
{:else if plan && detail?.plan}<PlanView {project} {detail} reload={readDetail} />
{:else if plan && detail}<div class="page-container">
    <p class="error-banner" role="alert">
      This plan cannot be read: {detail.row.errors?.join(' ')}
    </p>
    <PlanActions {project} {detail} openComments={0} reload={readDetail} />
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

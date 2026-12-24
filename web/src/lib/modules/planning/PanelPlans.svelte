<script lang="ts">
  import { ListChecks, Play } from '@lucide/svelte';
  import { resolve } from '$app/paths';
  import type { Session } from '@crewstead/core/protocol';
  import PanelSection from '#lib/components/panel/PanelSection.svelte';
  import RowMenu from '#lib/components/RowMenu.svelte';
  import { deletePlan, plansHref, type PlanSummary } from './api.ts';
  import { projectPlans } from './project-plans.svelte.ts';
  let { session, full = false }: { session: Session; full?: boolean } = $props();
  // Plans live in projects on computers, not in the cloud or on the whole computer.
  const project = $derived(
    session.projectId && !session.projectId.endsWith(':computer') ? session.projectId : '',
  );
  // The project's one list, kept current by the hub's change events. Read apart from where it is made:
  // a reaction does not follow state it created itself.
  const store = $derived(project ? projectPlans(project) : undefined);
  const plans = $derived(store?.plans ?? []);
  let problem = $state('');
  /** Puts a request to carry out the plan in this chat's message box; the owner sends it. */
  function run(plan: PlanSummary) {
    window.dispatchEvent(
      new CustomEvent('crewstead:compose', { detail: `Carry out the plan "${plan.title}".` }),
    );
  }
  async function remove(plan: PlanSummary) {
    problem = '';
    try {
      await deletePlan(project, plan.folder);
      await store?.load();
    } catch (cause) {
      problem = cause instanceof Error ? cause.message : 'The plan was not deleted.';
    }
  }
</script>

<PanelSection
  id="plans"
  label="Plans in this project"
  title="Plans"
  icon={ListChecks}
  count={plans.length || undefined}
  empty={!plans.length}
>
  {#if problem}<p class="error-banner" role="alert">{problem}</p>{/if}
  <ul class="panel-list panel-subagents">
    {#each full ? plans : plans.slice(0, 6) as plan (plan.folder)}
      <li class="panel-plan-row">
        <a href={resolve(plansHref(project, plan.folder) as '/')} title={plan.title}>
          <span class="panel-subagent-text">
            <span class="panel-subagent-title">{plan.title}</span>
            <small
              >{plan.errors
                ? 'Needs repair'
                : plan.tasks
                  ? `${plan.done} of ${plan.tasks} tasks done`
                  : 'No tasks yet'}</small
            >
          </span>
        </a>
        <button
          type="button"
          class="icon-button"
          aria-label={`Run ${plan.title}`}
          title="Run in this chat"
          onclick={() => run(plan)}><Play size={14} /></button
        >
        <RowMenu
          label={`Settings for ${plan.title}`}
          title={plan.title}
          items={[
            { label: 'Delete', confirm: 'Delete? Its folder goes too', run: () => remove(plan) },
          ]}
        />
      </li>
    {/each}
  </ul>
  <a class="panel-link" href={resolve(plansHref(project) as '/')}
    >{plans.length > 6 && !full ? `All ${plans.length} plans` : 'All plans'}</a
  >
</PanelSection>

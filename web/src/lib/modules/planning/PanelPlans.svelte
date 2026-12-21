<script lang="ts">
  import { ListChecks } from '@lucide/svelte';
  import { resolve } from '$app/paths';
  import type { Session } from '@crewstead/core/protocol';
  import PanelSection from '#lib/components/panel/PanelSection.svelte';
  import { plansHref } from './api.ts';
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
</script>

<PanelSection
  id="plans"
  label="Plans in this project"
  title="Plans"
  icon={ListChecks}
  count={plans.length || undefined}
  empty={!plans.length}
>
  <ul class="panel-list panel-subagents">
    {#each full ? plans : plans.slice(0, 6) as plan (plan.folder)}
      <li>
        <a href={resolve(plansHref(project, plan.folder) as '/')}>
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
      </li>
    {/each}
  </ul>
  <a class="panel-link" href={resolve(plansHref(project) as '/')}
    >{plans.length > 6 && !full ? `All ${plans.length} plans` : 'All plans'}</a
  >
</PanelSection>

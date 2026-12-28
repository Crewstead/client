import { onAccountEvent } from '#lib/account-events.ts';
import { showError } from '#lib/notices.svelte.ts';
import { listPlans, type PlanSummary } from './api.ts';

/**
 * Each project's plans, one list for the whole page: every chat of the project, its panel and the
 * plans page show the same one. It is read once, then again whenever the hub says the project's plans
 * changed (a model made or edited one in any chat), so a chat opened later shows it at once.
 */
export class ProjectPlans {
  /** Undefined until first read. */
  plans = $state<PlanSummary[]>();
  offline = $state(false);
  /** The last read failed (its reason was shown as a notice). */
  failed = $state(false);
  private asked = 0;

  constructor(readonly project: string) {}

  async load() {
    const ask = ++this.asked;
    try {
      const listed = await listPlans(this.project);
      if (ask !== this.asked) return;
      this.plans = listed.plans;
      this.offline = !!listed.offline;
      this.failed = false;
    } catch (cause) {
      if (ask !== this.asked) return;
      this.failed = true;
      showError(cause, 'Could not read the plans.');
    }
  }
}

// Not reactive: each entry holds its own state, and one is added while a view is derived.
const projects: Record<string, ProjectPlans> = {};
let stop: (() => void) | undefined;

/** The project's plans, read the first time they are asked for. */
export function projectPlans(project: string) {
  let plans = projects[project];
  if (!plans) {
    plans = new ProjectPlans(project);
    projects[project] = plans;
    void plans.load();
  }
  stop ??= onAccountEvent((event) => {
    if (event.type === 'reconnected')
      for (const entry of Object.values(projects)) void entry.load();
    else if (event.type === 'plans.changed') void projects[event.projectId]?.load();
  });
  return plans;
}

/** Listens for one project's plan changes (an open plan reads itself again); returns how to stop. */
export function onPlansChanged(project: string, changed: () => void) {
  return onAccountEvent((event) => {
    if (
      event.type === 'reconnected' ||
      (event.type === 'plans.changed' && event.projectId === project)
    )
      changed();
  });
}

<script lang="ts" module>
  export type ActivityView = 'subagents' | 'watches' | 'terminals' | 'browsers' | 'git' | 'plans';
  const KEY = 'crewstead-activity-view';
  const VIEWS: ActivityView[] = ['subagents', 'watches', 'terminals', 'browsers', 'git', 'plans'];
  /** The view last opened on this device; browser storage may be off. */
  export function savedView(): ActivityView {
    try {
      const value = localStorage.getItem(KEY) as ActivityView | null;
      return value && VIEWS.includes(value) ? value : 'subagents';
    } catch {
      return 'subagents';
    }
  }
</script>

<script lang="ts">
  import type { Component } from 'svelte';
  let {
    views,
    current = $bindable(),
    collapsed = $bindable(),
  }: {
    views: {
      id: ActivityView;
      label: string;
      icon: Component<{ size?: number }>;
      /** A count on the icon, as VS Code shows changed files. */
      badge?: number;
    }[];
    current: ActivityView;
    /** Only the strip shows; picking the open view again folds or unfolds the panel. */
    collapsed: boolean;
  } = $props();
  function pick(view: ActivityView) {
    if (view === current) {
      collapsed = !collapsed;
      return;
    }
    current = view;
    collapsed = false;
    try {
      localStorage.setItem(KEY, view);
    } catch {
      // Not remembered this time.
    }
  }
  /** Up and down move along the icons, as in a vertical tab list. */
  function keydown(event: KeyboardEvent) {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const at = views.findIndex((view) => view.id === current);
    const next = views[(at + step + views.length) % views.length]!.id;
    pick(next);
    document.getElementById(`activity-tab-${next}`)?.focus();
  }
</script>

<!-- One icon per view, as VS Code's activity bar: the open one is marked on its edge, and a view where
     something works shows a dot (activity-bar.css). -->
<div class="activity-bar" role="tablist" aria-label="Details views" aria-orientation="vertical">
  {#each views as view (view.id)}
    <button
      type="button"
      role="tab"
      id={`activity-tab-${view.id}`}
      class="activity-item"
      aria-label={view.label}
      title={view.label}
      aria-selected={current === view.id && !collapsed}
      aria-controls={`activity-pane-${view.id}`}
      tabindex={current === view.id ? 0 : -1}
      onclick={() => pick(view.id)}
      onkeydown={keydown}
      ><view.icon size={22} />{#if view.badge}<span class="activity-badge"
          >{view.badge > 99 ? '99+' : view.badge}</span
        >{:else}<i class="activity-dot" aria-hidden="true"></i>{/if}</button
    >
  {/each}
</div>

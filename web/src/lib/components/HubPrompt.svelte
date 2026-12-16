<script lang="ts">
  import { Clock, Workflow } from '@lucide/svelte';
  import type { TimelineItem } from '@crewstead/core/protocol';
  import '@crewstead/ui/scheduled-run.css';
  /** A prompt the hub sent for the owner (a scheduled task's, a workflow's step): one line, opened to read it. */
  let { item }: { item: TimelineItem } = $props();
  const label = $derived(
    item.workflow
      ? `Step · ${item.workflow.title}`
      : `Scheduled task · ${item.scheduled?.title ?? ''}`,
  );
</script>

<details class="summary-divider scheduled-divider" data-item-id={item.id}>
  <summary
    >{#if item.workflow}<Workflow size={12} aria-hidden="true" />{:else}<Clock
        size={12}
        aria-hidden="true"
      />{/if}<span
      >{label}<small
        >{new Date(item.createdAt).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}</small
      ></span
    ></summary
  >
  <div class="summary-text scheduled-prompt">{item.text}</div>
</details>

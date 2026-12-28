<script lang="ts">
  import { SETTLE_MS } from './settle.ts';
  import PanelSection from './PanelSection.svelte';
  import { Bot } from '@lucide/svelte';
  import { resolve } from '$app/paths';
  import type { Session } from '@crewstead/core/protocol';
  import { request, scoped } from '#lib/api.ts';
  import { busy, useWorkspace } from '#lib/workspace.svelte.ts';
  import { modelLabel } from '#lib/model-label.ts';
  import '@crewstead/ui/chat-row.css';
  type Subagent = Omit<Session, 'items'> & { task: string; steps: number; latest: string };
  let {
    session,
    full = false,
  }: {
    session: Session;
    /** The whole tab is theirs (the side bar layout): every one shows, none folded away. */
    full?: boolean;
  } = $props();
  const workspace = useWorkspace();
  let subagents = $state<Subagent[]>([]);
  // The one that worked last first.
  async function load() {
    subagents = (
      await request<Subagent[]>(scoped(`/sessions/${session.id}/subagents`, workspace.context))
    ).toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  // Loaded again as this chat's `agent` calls start and end, and every few seconds while any
  // of them is working, so each one's state is current.
  const agentCalls = $derived(
    session.items
      .filter((item) => item.toolName === 'agent')
      .map((item) => item.status)
      .join(),
  );
  // Once a burst of updates settles (a chat catching up sends many), not for each of them.
  $effect(() => {
    void session.id;
    void agentCalls;
    void session.status;
    const timer = setTimeout(() => void load().catch(() => {}), SETTLE_MS);
    return () => clearTimeout(timer);
  });
  $effect(() => {
    if (!subagents.some((agent) => busy(agent.status)) && !busy(session.status)) return;
    const timer = setInterval(() => void load().catch(() => {}), 3_000);
    return () => clearInterval(timer);
  });
  const label = (id: string) => modelLabel(workspace.catalog?.models, id);
  // A long list shows those still working and the latest few that ended, like the chat's files.
  let all = $state(false);
  const shown = $derived.by(() => {
    if (full || all || subagents.length <= 6) return subagents;
    const latest = new Set(subagents.filter((agent) => !busy(agent.status)).slice(0, 4));
    return subagents.filter((agent) => busy(agent.status) || latest.has(agent));
  });
  const progress = (agent: Subagent) =>
    agent.status === 'running'
      ? 'Working'
      : agent.status === 'awaiting_approval'
        ? 'Waiting for your approval'
        : agent.status === 'idle'
          ? 'Done'
          : agent.status === 'failed'
            ? 'Failed'
            : 'Stopped';
</script>

<!-- Subagents this chat's model started: each its own chat, which belongs here rather than the chat list. -->
<PanelSection
  id="subagents"
  label="Subagents"
  icon={Bot}
  count={subagents.length || undefined}
  empty={!subagents.length}
>
  {#if !subagents.length}<p class="panel-empty">
      None yet. Ask for them in a message, like “use two subagents to compare these”.
    </p>{:else}
    <ul class="panel-list panel-subagents">
      {#each shown as agent (agent.id)}
        <li data-working={busy(agent.status) || undefined}>
          <a href={resolve('/sessions/[id]', { id: agent.id })} title={agent.task}>
            <span class="panel-subagent-text">
              <span class="panel-subagent-title">{agent.title}</span>
              <small>
                {progress(agent)} · {label(agent.modelId)}{agent.steps
                  ? ` · ${agent.steps} step${agent.steps === 1 ? '' : 's'}`
                  : ''}{agent.parent?.tools === 'all' ? ' · all tools' : ''}</small
              >
              {#if busy(agent.status)}<small class="panel-subagent-latest">{agent.latest}</small
                >{/if}
            </span>
            <i
              class="chat-state"
              class:working={agent.status === 'running'}
              class:waiting={agent.status === 'awaiting_approval'}
              class:done={agent.status === 'idle'}
              class:failed={agent.status === 'failed'}
            ></i>
          </a>
        </li>
      {/each}
    </ul>
    {#if !full && (shown.length < subagents.length || all)}<button
        class="change-more"
        aria-expanded={all}
        onclick={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${subagents.length}`}</button
      >{/if}{/if}
</PanelSection>

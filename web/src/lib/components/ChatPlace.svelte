<script lang="ts">
  import { resolve } from '$app/paths';
  import { Cloud, Folder, Laptop, Layers, MessageSquare, Monitor } from '@lucide/svelte';
  import type { Project, Session } from '@crewstead/core/protocol';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  let { session, projects }: { session: Session; projects: Project[] } = $props();
  const workspace = useWorkspace();
  const workspaceLabel = $derived(
    workspace.catalog?.contexts.find((context) => context.id === session.contextId)?.label ??
      'Workspace',
  );
</script>

<!-- Where a chat is: its workspace, then its computer and project (or the cloud), then its parent
     chat for a subagent. -->
<p class="chat-place" aria-label="Where this chat is">
  <Layers size={12} />{workspaceLabel}<span aria-hidden="true">/</span
  >{#if session.projectId}{@const place = projects.find(
      (entry) => entry.id === session.projectId,
    )}<Laptop size={12} />{place?.machine ?? 'Offline computer'}<span aria-hidden="true">/</span
    >{#if place?.kind === 'computer' || session.projectId.endsWith(':computer')}<Monitor
        size={12}
      />Whole computer{:else}<Folder size={12} />{place?.name ??
        session.projectName ??
        'Project'}{/if}{:else}<Cloud size={12} />Cloud{/if}{#if session.parent}<span
      aria-hidden="true">/</span
    ><a
      class="chat-parent"
      href={resolve('/sessions/[id]', { id: session.parent.id })}
      aria-label={`Subagent of ${session.parent.title}`}
      title={`Subagent of ${session.parent.title}`}
      ><MessageSquare size={12} /><span>{session.parent.title}</span></a
    >{/if}
</p>

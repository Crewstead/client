<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { Session } from '@crewstead/core/protocol';
  import { request, scoped } from '#lib/api.ts';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import Composer from './Composer.svelte';
  import { usageOf } from './plan-usage.ts';
  import ModelPicker from './ModelPicker.svelte';
  import PlacePicker from './PlacePicker.svelte';
  import { effortSetting } from '#lib/effort.svelte.ts';
  import { newId } from '#lib/ids.ts';
  import { CLOUD } from './sidebar-places.ts';
  import { chatBackgrounds } from '#lib/chat-backgrounds.svelte.ts';
  const workspace = useWorkspace();
  let model = $state('');
  const selected = $derived(workspace.catalog?.models.find((item) => item.id === model));
  // A new chat starts in the cloud, or in the project the left panel's + was for (?project=).
  // ?project=cloud keeps the left panel on the cloud's chats; the chat itself has no project.
  const asked = page.url.searchParams.get('project');
  let project = $state(asked && asked !== CLOUD ? asked : '');
  const projects = $derived(workspace.catalog?.projects ?? []);
  $effect(() => {
    if (project && workspace.catalog && !projects.some((item) => item.id === project)) project = '';
  });
  let sending = $state(false);
  let error = $state('');
  let pending = $state<{
    session: Session;
    text: string;
    attachments: string[];
    requestId: string;
  }>();
  let creation: { text: string; modelId: string; projectId: string; requestId: string } | undefined;
  $effect(() => {
    const models = workspace.catalog?.models ?? [];
    if (models.some((item) => item.id === model)) return;
    // The model chosen last (on any device), while it is still offered; else that of the chat used
    // last; else the first.
    const last = workspace.catalog?.preferences.lastModelId;
    const recent = [...workspace.sessions]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .find((session) => models.some((item) => item.id === session.modelId));
    model = models.some((item) => item.id === last)
      ? last!
      : (recent?.modelId ?? models[0]?.id ?? '');
  });
  async function send(text: string, attachments: string[]) {
    if (sending || !model) return false;
    if (pending && (pending.text !== text || pending.attachments.join() !== attachments.join())) {
      error = 'Retry the original message to confirm delivery, or open a new chat.';
      return false;
    }
    sending = true;
    error = '';
    try {
      if (!pending) {
        if (
          !creation ||
          creation.text !== text ||
          creation.modelId !== model ||
          creation.projectId !== project
        )
          creation = { text, modelId: model, projectId: project, requestId: newId() };
        const session = await request<Session>('/sessions', {
          method: 'POST',
          body: JSON.stringify({
            contextId: workspace.context,
            modelId: model,
            title: text.replace(/\s+/g, ' ').slice(0, 70) || 'Attached files',
            requestId: creation.requestId,
            ...(project ? { projectId: project } : {}),
          }),
        });
        pending = { session, text, attachments, requestId: newId() };
      }
      await request(scoped(`/sessions/${pending.session.id}/messages`, workspace.context), {
        method: 'POST',
        body: JSON.stringify({
          text: pending.text,
          requestId: pending.requestId,
          ...(pending.attachments.length ? { attachments: pending.attachments } : {}),
          ...(selected?.effort && effortSetting.forRequest()
            ? { effort: effortSetting.forRequest() }
            : {}),
        }),
      });
      await workspace.refresh();
      await goto(resolve('/sessions/[id]', { id: pending.session.id }));
      return true;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not start the chat';
      return false;
    } finally {
      sending = false;
    }
  }
</script>

<section class="new-conversation" aria-label="New chat" style={chatBackgrounds.style(model)}>
  <div class="new-conversation-content">
    <h1>What are we working on?</h1>
    <Composer
      draftKey={workspace.draftKey(`new:${workspace.context}`)}
      busy={false}
      connected={workspace.ready}
      enabled={!!model}
      images={!!selected?.images}
      {...usageOf(selected)}
      {sending}
      {send}
      stop={async () => {}}
    >
      {#snippet controls()}
        <ModelPicker
          models={workspace.catalog?.models ?? []}
          bind:value={model}
          effort={!!selected?.effort}
          bind:effortChoice={() => effortSetting.value, (choice) => effortSetting.set(choice)}
          disabled={sending || !!pending}
          loading={!workspace.ready}
        />
      {/snippet}
      {#snippet place()}
        <!-- Always shown: with no projects yet, it says the chat runs in the cloud. -->
        <PlacePicker {projects} bind:value={project} disabled={sending || !!pending} />
      {/snippet}
    </Composer>
    {#if error || workspace.error}<p class="error-banner" role="alert">
        {error || workspace.error}
      </p>{/if}
    {#if workspace.ready && !model}<a class="text-link" href={resolve('/settings')}
        >Turn on a model in Settings</a
      >{/if}
  </div>
</section>

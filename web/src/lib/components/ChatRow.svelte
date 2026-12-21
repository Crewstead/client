<script lang="ts">
  import { resolve } from '$app/paths';
  import {
    Pin,
    PinOff,
    Archive,
    FolderInput,
    Ellipsis,
    ChevronDown,
    ChevronRight,
  } from '@lucide/svelte';
  import PlaceDialog from './PlaceDialog.svelte';
  import ChatActionsSheet from './ChatActionsSheet.svelte';
  import { tick } from 'svelte';
  import type { Session } from '@crewstead/core/protocol';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import '@crewstead/ui/chat-row.css';
  let {
    session,
    selected,
    close,
    drag,
    reorder,
    meta,
    side = false,
    last = false,
    fold,
    sections,
  }: {
    session: Omit<Session, 'items'>;
    selected: boolean;
    close: () => void;
    /** Tells the list a drag of this chat started (true) or ended (false), to show where it can go. */
    drag?: (dragging: boolean) => void;
    /** A pinned chat: another dragged over it takes its place; Alt with the arrows moves it. */
    reorder?: { over: () => void; key: (event: KeyboardEvent) => void };
    /** A line under the title: its model and when (the list's Metadata). */
    meta?: string | undefined;
    /** A subagent's chat, under the chat that started it; `last` ends the line joining them. */
    side?: boolean;
    last?: boolean;
    /** This chat's side chats, shown under it or folded away. */
    fold?: { count: number; open: boolean; toggle: () => void } | undefined;
    /** The list's sections, for the touch screens' actions sheet. */
    sections?: { name: string; has: boolean; run: () => void }[];
  } = $props();
  let moving = $state(false);
  /** On touch screens the actions live behind one button, so titles keep the row's width. */
  let menu = $state(false);
  const workspace = useWorkspace();
  /** How its last reply ended, when that happened while another chat was open. */
  const ending = $derived(workspace.unseen.get(session.id));
  let busy = $state(false);
  let error = $state('');
  let pinButton = $state<HTMLButtonElement>();
  async function update(patch: Partial<Pick<Session, 'pinned' | 'archived'>>) {
    busy = true;
    error = '';
    try {
      await workspace.setPreferences(session.id, patch);
      busy = false;
      if (patch.pinned !== undefined) {
        await tick();
        pinButton?.focus();
      }
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not update chat';
    } finally {
      busy = false;
    }
  }
</script>

<div
  class="chat-row"
  class:selected
  class:side
  class:last-side={last}
  class:has-fold={!!fold}
  aria-label={session.title}
>
  <a
    class="chat-link"
    class:pinned={session.pinned}
    href={resolve('/sessions/[id]', { id: session.id })}
    onclick={close}
    title={session.title}
    aria-label={session.title}
    onkeydown={(event) => reorder?.key(event)}
    ondragover={(event) => {
      if (!reorder || !event.dataTransfer?.types.includes('application/x-crewstead-chat')) return;
      event.preventDefault();
      reorder.over();
    }}
    ondrop={(event) => reorder && event.preventDefault()}
    ondragstart={(event) => {
      event.dataTransfer?.setData('application/x-crewstead-chat', session.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      drag?.(true);
    }}
    ondragend={() => drag?.(false)}
  >
    <span
      >{session.title}{#if meta}<small class="chat-meta">{meta}</small>{/if}</span
    >
    <!-- The pin last, so it keeps to the edge whether or not the row has an arrow. -->
    {#if fold && !fold.open}<ChevronRight
        size={14}
        class="fold-marker"
        aria-label={`${fold.count} side chats hidden`}
      />{/if}
    {#if session.pinned}<Pin size={14} class="pin-marker" aria-label="Pinned" />{/if}
    {#if session.status === 'running'}<i class="chat-state working" title="Working"
        ><span class="sr-only">Working</span></i
      >{:else if session.status === 'awaiting_approval'}<i
        class="chat-state waiting"
        title="Waiting for your approval"><span class="sr-only">Waiting for your approval</span></i
      >{:else if ending}<i
        class="chat-state"
        class:done={ending === 'done'}
        class:failed={ending === 'failed'}
        title={ending === 'done' ? 'New reply' : 'The reply failed'}
        ><span class="sr-only">{ending === 'done' ? 'New reply' : 'The reply failed'}</span></i
      >{/if}
  </a>
  <div class="chat-actions">
    {#if fold}<button
        aria-expanded={fold.open}
        aria-label={fold.open ? 'Hide side chats' : `Show ${fold.count} side chats`}
        title={fold.open ? 'Hide side chats' : 'Show side chats'}
        onclick={fold.toggle}
        >{#if fold.open}<ChevronDown size={14} />{:else}<ChevronRight size={14} />{/if}</button
      >{/if}
    <!-- A subagent's chat goes with its parent: it is not pinned, moved or archived on its own. -->
    {#if !session.parent}<button
        bind:this={pinButton}
        aria-label={session.pinned ? 'Unpin chat' : 'Pin chat'}
        aria-pressed={session.pinned}
        title={session.pinned ? 'Unpin chat' : 'Pin chat'}
        disabled={busy}
        onclick={() => update({ pinned: !session.pinned })}
      >
        {#if session.pinned}<PinOff size={14} />{:else}<Pin size={14} />{/if}
      </button>
      <button
        aria-label="Move chat"
        title="Move to another project or the cloud"
        disabled={busy}
        onclick={() => (moving = true)}><FolderInput size={14} /></button
      >
      <button
        aria-label="Archive chat"
        title="Archive chat"
        disabled={busy}
        onclick={() => update({ archived: true })}><Archive size={14} /></button
      >
      <button
        class="chat-more"
        aria-label={`Actions for ${session.title}`}
        aria-haspopup="dialog"
        onclick={() => (menu = true)}><Ellipsis size={16} /></button
      >{/if}
  </div>
</div>
{#if menu}<ChatActionsSheet
    title={session.title}
    pinned={session.pinned}
    pin={() => void update({ pinned: !session.pinned })}
    move={() => (moving = true)}
    archive={() => void update({ archived: true })}
    {sections}
    {fold}
    close={() => (menu = false)}
  />{/if}
{#if error}<p class="chat-error" role="alert">{error}</p>{/if}
{#if moving}<PlaceDialog
    label={`Move “${session.title}”`}
    projects={workspace.catalog?.projects ?? []}
    value={session.projectId ?? ''}
    choose={(id) =>
      id === (session.projectId ?? '') ? undefined : workspace.move(session.id, id || null)}
    close={() => (moving = false)}
  />{/if}

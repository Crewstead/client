<script lang="ts">
  import { closeOutside } from '#lib/close-outside.ts';
  import { onMount } from 'svelte';
  import type { MachineView } from '@crewstead/core/protocol';
  import type { SlotProps } from '../types.ts';
  import { Plus } from '@lucide/svelte';
  import type { ClaudeAccount } from '@crewstead/core/protocol';
  import { machines, machineState } from './api.ts';
  import AccountDialog from './AccountDialog.svelte';
  import AccountRow from './AccountRow.svelte';
  import { programs, type Program } from './programs.ts';
  import '@crewstead/ui/dialogs.css';
  import '@crewstead/ui/projects.css';
  import '@crewstead/ui/claude-accounts.css';
  let { changed }: SlotProps['personal-providers'] = $props();
  const id = $props.id();
  let list = $state<MachineView[]>([]);
  // A program shows where its owner connected it (an account added, from Connect provider): never
  // just because a computer, or the hub's own service, is connected.
  const shown = $derived(
    programs.flatMap((program) =>
      list
        .filter((machine) => !!program.of(machine)?.accounts.length)
        .map((machine) => ({ program, machine })),
    ),
  );
  let error = $state('');
  let removing = $state<{ program: Program; machine: MachineView }>();
  let dialog = $state<HTMLDialogElement>();
  /** The account dialog: adding one on a computer, or renaming one. */
  let editing = $state<{ program: Program; machine: MachineView; account?: ClaudeAccount }>();
  async function act(action: () => Promise<unknown>) {
    try {
      await action();
      error = '';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'That did not work.';
    }
    await Promise.all([load(), changed()]);
  }
  async function load() {
    try {
      list = await machines.list();
      error = '';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not load computers';
    }
  }
  async function remove() {
    const target = removing;
    dialog?.close();
    if (!target) return;
    try {
      // Only the program is disconnected: its accounts there, never the computer and its projects.
      for (const account of target.program.of(target.machine)?.accounts ?? [])
        await target.program.api.remove(target.machine.id, account.id);
      await Promise.all([load(), changed()]);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not disconnect';
    }
  }
  const status = (program: Program, machine: MachineView) =>
    !machine.online
      ? machineState(machine)
      : program.of(machine)
        ? `Online · version ${program.of(machine)!.version.split(' ')[0]}`
        : `Online · ${program.name} not installed`;
  onMount(() => {
    void load();
    // Online state changes when Crewstead starts or stops on a computer; a sign-in in progress is
    // checked more often, so its models appear soon after it is finished.
    let ticks = 0;
    const timer = setInterval(() => {
      const waiting = list.some((machine) =>
        programs.some((program) =>
          program.of(machine)?.accounts.some((account) => account.signingIn),
        ),
      );
      if (waiting || ++ticks % 4 === 0)
        void load().then(() => {
          if (waiting) void changed();
        });
    }, 2_500);
    return () => clearInterval(timer);
  });
</script>

<!-- One group per program and computer, styled like the provider connections around it. -->
{#each shown as { program, machine } (`${program.key}:${machine.id}`)}
  {@const accounts = program.of(machine)?.accounts ?? []}
  <div class="provider-group" role="group" aria-label={`${program.name} on ${machine.name}`}>
    <div class="provider-head">
      <span class="key-mark" aria-hidden="true">{program.mark}</span>
      <span class="row-text"><strong>{program.name}</strong><small>on {machine.name}</small></span>
      <span class="row-meta"
        ><span class="status-dot" class:online={machine.online}></span>{status(
          program,
          machine,
        )}</span
      >
      <button
        class="link-button manage-link"
        aria-label={`Disconnect ${program.name} on ${machine.name}`}
        onclick={() => {
          removing = { program, machine };
          dialog?.showModal();
        }}>Disconnect</button
      >
    </div>
    <ul aria-label={`${program.service} accounts on ${machine.name}`}>
      {#if machine.online}
        {#each accounts as account (account.id)}
          <AccountRow
            {program}
            {machine}
            {account}
            {act}
            rename={() => (editing = { program, machine, account })}
          />
        {/each}
        <li class="claude-account-add">
          <button class="button subtle small" onclick={() => (editing = { program, machine })}
            ><Plus size={14} /> Add account</button
          >
        </li>
      {:else}
        <li class="provider-empty">Start Crewstead on this computer to use its {program.name}.</li>
      {/if}
    </ul>
  </div>
{/each}
{#if error}<p class="error-banner" role="alert">{error}</p>{/if}
{#if editing}<AccountDialog
    program={editing.program}
    machine={editing.machine}
    {...editing.account ? { account: editing.account } : {}}
    close={(saved) => {
      editing = undefined;
      if (saved) void Promise.all([load(), changed()]);
    }}
  />{/if}

<dialog
  {@attach closeOutside}
  bind:this={dialog}
  class="dialog-content"
  aria-labelledby={`${id}-remove`}
>
  <h2 id={`${id}-remove`} class="dialog-title">
    Disconnect {removing?.program.name} on {removing?.machine.name}?
  </h2>
  <p class="dialog-description">
    {removing?.machine.hosted || removing?.program.key === 'agy'
      ? `${removing?.program.name} is signed out and its models stop working here. Chats stay readable.`
      : `Its Claude Code models stop working here. Chats stay readable, and Claude Code stays signed in on ${removing?.machine.name}.`}
  </p>
  <div class="dialog-actions">
    <button class="button subtle" onclick={() => dialog?.close()}>Cancel</button>
    <button class="button danger" onclick={remove}>Disconnect</button>
  </div>
</dialog>

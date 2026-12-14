<script lang="ts">
  import { closeOutside } from '#lib/close-outside.ts';
  import type { ClaudeAccount, MachineView } from '@crewstead/core/protocol';
  import type { Program } from './programs.ts';
  import '@crewstead/ui/dialogs.css';
  import '@crewstead/ui/skills.css';
  import '@crewstead/ui/claude-accounts.css';
  let {
    program,
    machine,
    account,
    close,
  }: {
    program: Program;
    machine: MachineView;
    /** The account to rename; adding a new one when absent. */
    account?: ClaudeAccount;
    close: (saved: boolean) => void;
  } = $props();
  const id = $props.id();
  // The form starts from the name it opened with; later changes do not reset what was typed.
  const start = () => account?.name ?? '';
  let name = $state(start());
  let busy = $state(false);
  let error = $state('');
  let saved = false;
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      if (account) await program.api.rename(machine.id, account.id, name);
      else await program.api.add(machine.id, name);
      saved = true;
      (event.target as HTMLElement).closest('dialog')?.close();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'That did not work.';
    } finally {
      busy = false;
    }
  }
</script>

<dialog
  {@attach closeOutside}
  class="dialog-content claude-account-dialog"
  aria-labelledby={`${id}-title`}
  {@attach (node) => node.showModal()}
  onclose={() => close(saved)}
>
  <form onsubmit={submit}>
    <h2 id={`${id}-title`} class="dialog-title">
      {account ? `Rename ${account.name}` : `Add a ${program.service} account on ${machine.name}`}
    </h2>
    <label class="skill-field"
      >Name
      <input
        bind:value={name}
        required
        maxlength="40"
        placeholder="Work"
        autocomplete="off"
        disabled={busy}
      />
      <small
        >Shown with its models, e.g. “{program.key === 'agy' ? 'Gemini 4 Neon' : 'Claude Code Opus'} ·
        {name || 'Work'}”.</small
      >
    </label>
    {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
    <div class="dialog-actions">
      <button
        type="button"
        class="button subtle"
        disabled={busy}
        onclick={(event) => event.currentTarget.closest('dialog')?.close()}>Cancel</button
      >
      <button type="submit" class="button primary" disabled={busy}
        >{account ? 'Rename' : 'Add and sign in'}</button
      >
    </div>
  </form>
</dialog>

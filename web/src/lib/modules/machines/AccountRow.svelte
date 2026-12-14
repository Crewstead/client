<script lang="ts">
  import type { ClaudeAccount, MachineView } from '@crewstead/core/protocol';
  import RowMenu, { type MenuItem } from '#lib/components/RowMenu.svelte';
  import type { Program } from './programs.ts';
  let {
    program,
    machine,
    account,
    rename,
    act,
  }: {
    program: Program;
    machine: MachineView;
    account: ClaudeAccount;
    rename: () => void;
    /** Runs a change, then reloads the list (showing any error). */
    act: (action: () => Promise<unknown>) => Promise<void>;
  } = $props();
  const models = $derived(program.models(machine, account).join(', '));
  // Without a browser there (the hub's own service, or Antigravity anywhere), its sign-in page opens
  // here, and its code is pasted here.
  let code = $state('');
  let sending = $state(false);
  async function sendCode() {
    if (!code.trim()) return;
    sending = true;
    await act(() => program.api.code(machine.id, account.id, code.trim()));
    code = '';
    sending = false;
  }
  const detail = $derived(
    account.signingIn
      ? program.pastes(machine)
        ? 'Signing in'
        : `Waiting for the sign-in in the browser on ${machine.name}`
      : account.signedIn
        ? [account.email, account.plan && `${account.plan} plan`, models]
            .filter(Boolean)
            .join(' · ')
        : 'Not signed in: its models are not offered',
  );
  const items: MenuItem[] = $derived([
    {
      label: account.signedIn ? 'Sign in again' : 'Sign in',
      disabled: account.signingIn,
      run: () => act(() => program.api.login(machine.id, account.id)),
    },
    { label: 'Rename', run: rename },
    {
      label: 'Remove',
      confirm:
        account.usual && !machine.hosted
          ? 'Remove? Claude Code stays signed in'
          : 'Remove and sign out?',
      run: () => act(() => program.api.remove(machine.id, account.id)),
    },
  ]);
</script>

<li class="claude-account" data-signed-in={account.signedIn}>
  <span class="project-text">
    <span class="row-name">{account.name}</span>
    <span class="project-path" title={detail}
      >{#if account.signingIn}<span class="status-dot warning"
        ></span>{:else if !account.signedIn}<span class="status-dot failed"
        ></span>{/if}{detail}</span
    >
  </span>
  <RowMenu label={`Settings for ${account.name}`} title={account.name} {items} />
  {#if program.pastes(machine) && account.signingIn}
    <form
      class="claude-account-code"
      onsubmit={(event) => {
        event.preventDefault();
        void sendCode();
      }}
    >
      {#if account.signInLink}
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the provider's page -->
        <a href={account.signInLink} class="button subtle small" target="_blank" rel="noreferrer"
          >Open {program.service} sign-in</a
        >
      {:else}<span class="button subtle small" aria-disabled="true">Preparing the sign-in…</span
        >{/if}
      <input
        bind:value={code}
        aria-label={`Code from ${program.service}`}
        placeholder={`Paste the code from ${program.service}`}
        autocomplete="off"
        spellcheck="false"
        disabled={!account.signInLink || sending}
      />
      <button class="button small" disabled={!code.trim() || sending}>Connect</button>
    </form>
  {/if}
</li>

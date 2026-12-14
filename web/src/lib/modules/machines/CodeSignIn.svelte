<script lang="ts">
  import { onMount } from 'svelte';
  import type { MachineView } from '@crewstead/core/protocol';
  import type { Program } from './programs.ts';
  let {
    program,
    machine,
    begin,
    code = $bindable(''),
    sent = $bindable(false),
  }: {
    program: Program;
    /** Where it runs, as last listed (the dialog lists it again every 2 s). */
    machine: MachineView;
    /** Adds the account there and starts its sign-in, when none is added yet. */
    begin: () => Promise<unknown>;
    /** The code the sign-in page shows; the dialog's Connect sends it. */
    code?: string;
    /** A code was sent and the program is checking it. */
    sent?: boolean;
  } = $props();
  let error = $state('');
  /** The sign-in is being started; its page follows shortly. */
  let starting = $state(false);
  const account = $derived(program.of(machine)?.accounts[0]);
  /** Starts the program's sign-in there, which prints the provider's page for the owner. */
  async function start() {
    error = '';
    sent = false;
    starting = true;
    try {
      // Connecting adds its account (none is there until then), which signs it in.
      if (account) await program.api.login(machine.id, account.id);
      else await begin();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not start the sign-in.';
      starting = false;
    }
  }
  // Once the program says it is signing in (or done), the start is over.
  $effect(() => {
    if (account?.signingIn || account?.signedIn) starting = false;
  });
  /** Sends the pasted code to the waiting sign-in; Connect calls it. */
  export async function connect() {
    if (!account || !code.trim()) return;
    error = '';
    try {
      await program.api.code(machine.id, account.id, code.trim());
      code = '';
      sent = true;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not send the code.';
    }
  }
  // A sign-in that ended without signing in: that code did not work.
  $effect(() => {
    if (sent && account && !account.signingIn && !account.signedIn) {
      sent = false;
      error =
        account.signInError ??
        'That code did not work. Open the sign-in again and paste the new code.';
    }
  });
  onMount(() => {
    if (!account?.signedIn && !account?.signingIn) void start();
  });
</script>

{#if !machine.online}
  <p>
    {machine.hosted
      ? 'The hub’s service is starting. Try again in a minute.'
      : `${machine.name} is offline. Try again when Crewstead runs there.`}
  </p>
{:else if account?.signedIn}
  <p role="status">
    Signed in{account.email ? ` as ${account.email}` : ''}{account.plan
      ? ` · ${account.plan} plan`
      : ''}. Its models are in your list.
  </p>
{:else}
  <ol class="connect-steps">
    <li>
      <span>Sign in with your {program.service} account.</span>
      {#if account?.signInLink}
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the provider's page -->
        <a href={account.signInLink} class="button subtle small" target="_blank" rel="noreferrer"
          >Open {program.service} sign-in</a
        >{:else if account?.signingIn || starting}<span
          class="button subtle small"
          aria-disabled="true">Preparing the sign-in…</span
        >{:else}<button class="button subtle small" onclick={start}>Start the sign-in</button>{/if}
    </li>
    <li>
      <label for={`${program.key}-code`}>Paste the code from {program.service}</label>
      <input
        id={`${program.key}-code`}
        bind:value={code}
        autocomplete="off"
        spellcheck="false"
        disabled={sent || !account?.signInLink}
      />
    </li>
  </ol>
  {#if sent}<p role="status">Checking the code…</p>{/if}
{/if}
{#if error}<p class="error-banner" role="alert">{error}</p>{/if}

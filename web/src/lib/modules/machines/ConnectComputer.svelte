<script lang="ts">
  import { closeOutside } from '#lib/close-outside.ts';
  import { onMount } from 'svelte';
  import { Cloud, Monitor } from '@lucide/svelte';
  import type { MachineView } from '@crewstead/core/protocol';
  import { serverUrl } from '#lib/auth/connection.ts';
  import CopyLine from '#lib/components/CopyLine.svelte';
  import { claudeAccounts, machines } from './api.ts';
  import CodeSignIn from './CodeSignIn.svelte';
  import { claudeProgram, type Program } from './programs.ts';
  let {
    close,
    opened,
    program = claudeProgram,
  }: { close: () => void; opened?: () => void; program?: Program } = $props();
  const id = $props.id();
  /** The desktop app, when this page is in it. */
  const app = (
    globalThis as {
      crewsteadDesktop?: {
        useComputer?: () => Promise<void>;
        thisComputer?: () => Promise<string | undefined>;
      };
    }
  ).crewsteadDesktop;
  let dialog = $state<HTMLDialogElement>();
  /** Where it runs: the hub's own service (docs/plan/30), or a computer. */
  let where = $state<'hub' | 'computer'>('computer');
  /** The hub's own service, when this hub has one for its owner with this program. */
  let hub = $state<MachineView>();
  let codeSignIn = $state<ReturnType<typeof CodeSignIn>>();
  let code = $state('');
  let sent = $state(false);
  const hubSignedIn = $derived(!!(hub && program.of(hub)?.accounts[0]?.signedIn));
  /** The computer to use: this one when the app here is connected, else a connected one with the program. */
  let here = $state<MachineView>();
  // Crewstead's own sign-in there (its own folder); the terminal's `claude` sign-in is never used.
  const ownAccount = $derived(
    here ? program.of(here)?.accounts.find((account) => !account.usual) : undefined,
  );
  /** Signed in by pasting the code from the provider's page, here in the dialog. */
  const pasting = $derived(
    where === 'hub' ? !!hub : !!(here && program.of(here) && program.pastes(here)),
  );
  const signedIn = $derived(where === 'hub' ? hubSignedIn : !!ownAccount?.signedIn);
  const added = $derived(ownAccount?.signedIn ? ownAccount : undefined);
  const signing = $derived(!!ownAccount?.signingIn);
  /** A computer without the app (a server): connected with a command and a one-time token. */
  let manual = $state(false);
  let created = $state<{ machine: MachineView; token: string }>();
  let online = $state(false);
  let busy = $state(false);
  let error = $state('');
  const command = `Crewstead --headless connect ${serverUrl()}`;
  async function findHub(first = false) {
    hub = (await machines.list().catch(() => [])).find(
      (machine) => machine.hosted && !!program.of(machine),
    );
    if (first && hub) where = 'hub';
  }
  async function findHere() {
    const list = await machines.list().catch(() => []);
    const mine = await app?.thisComputer?.().catch(() => undefined);
    here =
      list.find((machine) => machine.id === mine) ??
      list.find((machine) => !machine.hosted && machine.online && !!program.of(machine));
  }
  /** The accounts each computer had before this dialog added one; see `leave`. */
  const before: Record<string, string[]> = {};
  function adding(machine: MachineView, add: () => Promise<unknown>) {
    before[machine.id] ??= program.of(machine)?.accounts.map((account) => account.id) ?? [];
    return add();
  }
  /** An account this dialog added that is not signed in is removed: closing gives it up. */
  async function leave() {
    // A pasted code still being checked is kept: it may yet sign in.
    if (!Object.keys(before).length || sent) return;
    const list = await machines.list().catch(() => []);
    for (const [machineId, had] of Object.entries(before)) {
      const machine = list.find((each) => each.id === machineId);
      for (const account of (machine && program.of(machine)?.accounts) || [])
        if (!had.includes(account.id) && !account.signedIn)
          await program.api.remove(machineId, account.id).catch(() => {});
    }
  }
  /** Signs Crewstead in to Claude Code there, apart from the terminal's: its page opens on that computer. */
  async function signIn() {
    if (!here) return;
    busy = true;
    error = '';
    try {
      if (ownAccount) await program.api.login(here.id, ownAccount.id);
      else await adding(here, () => program.api.add(here!.id, program.service));
      await findHere();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not start the sign-in.';
    } finally {
      busy = false;
    }
  }
  async function createToken() {
    busy = true;
    error = '';
    try {
      created = await machines.create('New computer');
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not create a token';
    } finally {
      busy = false;
    }
  }
  /** A token that was never used is removed, so no unused access is left behind. */
  async function finish() {
    void leave();
    if (created && !online) await machines.remove(created.machine.id).catch(() => {});
    close();
  }
  onMount(() => {
    // Shown once it knows where it can run, so it opens on the right choice, not jumping.
    void Promise.all([findHub(true), findHere()]).then(() => {
      dialog?.showModal();
      opened?.();
    });
    const timer = setInterval(async () => {
      if (where === 'hub') await findHub();
      if (where === 'computer') await findHere();
      if (!created || online) return;
      const found = (await machines.list().catch(() => [])).find(
        (machine) => machine.id === created!.machine.id,
      );
      if (found?.online) online = true;
    }, 2_000);
    return () => clearInterval(timer);
  });
</script>

<dialog
  {@attach closeOutside}
  bind:this={dialog}
  class="dialog-content wide-dialog"
  aria-labelledby={`${id}-title`}
  onclose={finish}
>
  <h2 id={`${id}-title`} class="dialog-title">Connect {program.name}</h2>
  <div class="runs-on-choices" role="radiogroup" aria-label={`Where ${program.name} runs`}>
    <button
      type="button"
      class="runs-on-choice"
      role="radio"
      aria-checked={where === 'hub'}
      disabled={!hub}
      onclick={() => (where = 'hub')}
      ><Cloud size={18} /><span
        ><strong>On the hub</strong><small
          >{hub ? 'Works when your computers are off' : 'Not set up on this hub'}</small
        ></span
      ></button
    >
    <button
      type="button"
      class="runs-on-choice"
      role="radio"
      aria-checked={where === 'computer'}
      onclick={() => (where = 'computer')}
      ><Monitor size={18} /><span
        ><strong>On a computer</strong><small>Where {program.name} is installed</small></span
      ></button
    >
  </div>
  <div class="runs-on-steps">
    {#if where === 'hub' && hub}
      <CodeSignIn
        bind:this={codeSignIn}
        {program}
        machine={hub}
        begin={() =>
          adding(hub!, () =>
            program.key === 'claude'
              ? claudeAccounts
                  .add(hub!.id, 'Hub', 'usual')
                  .then(() => claudeAccounts.login(hub!.id, 'default'))
              : program.api.add(hub!.id, program.service),
          )}
        bind:code
        bind:sent
      />
    {:else if here && pasting}
      <CodeSignIn
        bind:this={codeSignIn}
        {program}
        machine={here}
        begin={() => adding(here!, () => program.api.add(here!.id, program.service))}
        bind:code
        bind:sent
      />
    {:else if here}
      <p role={added ? 'status' : undefined}>
        {!program.of(here)
          ? program.install(here.name)
          : added
            ? `Claude Code on ${here.name} is connected${added.email ? ` as ${added.email}` : ''}. Its models are in your list.`
            : signing
              ? `Finish signing in on the Claude page that opened on ${here.name}.`
              : `Sign in to Claude on ${here.name}. The sign-in page opens there.`}
      </p>
    {:else if manual}
      <ol class="connect-steps">
        <li>
          <span>On that computer, run:</span>
          <CopyLine text={command} label="Copy command" />
        </li>
        <li>
          <span>When it asks, paste this token. It is shown only once.</span>
          {#if created}
            <CopyLine text={created.token} label="Copy token" />
          {:else}
            <button class="button subtle small" disabled={busy} onclick={createToken}
              >Show token</button
            >
          {/if}
        </li>
      </ol>
      {#if created}<p role="status">
          {online
            ? `Connected. Its ${program.name} models are in your list.`
            : 'Waiting for it to connect…'}
        </p>{/if}
    {:else if app?.useComputer}
      <p>The app asks before chats can use this computer.</p>
    {:else}
      <p>Open the Crewstead app on that computer; it offers to connect.</p>
    {/if}
  </div>
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  <div class="dialog-actions">
    {#if pasting}
      {#if signedIn}
        <button class="button primary" onclick={() => dialog?.close()}>Done</button>
      {:else}
        <button class="button subtle" onclick={() => dialog?.close()}>Cancel</button>
        <button
          class="button primary"
          disabled={!code.trim() || sent}
          onclick={() => void codeSignIn?.connect()}>{sent ? 'Connecting…' : 'Connect'}</button
        >
      {/if}
    {:else}
      {#if !here && !app?.useComputer}
        <button type="button" class="link-button dialog-back" onclick={() => (manual = !manual)}
          >{manual ? 'Use the app instead' : 'A server without the app'}</button
        >
      {/if}
      {#if here && program.of(here) && !added}
        <button class="button subtle" onclick={() => dialog?.close()}>Cancel</button>
        <button class="button primary" disabled={busy || signing} onclick={signIn}
          >{signing ? 'Signing in…' : 'Sign in'}</button
        >
      {:else if here || online}
        <button class="button primary" onclick={() => dialog?.close()}
          >{added ? 'Done' : 'Close'}</button
        >
      {:else}
        <button class="button subtle" onclick={() => dialog?.close()}>Cancel</button>
        {#if app?.useComputer}
          <button
            class="button primary"
            onclick={async () => {
              await app.useComputer?.();
              await findHere();
            }}>Use this computer</button
          >
        {:else if !manual}
          <a
            class="button primary"
            href="https://github.com/Crewstead/client/releases/latest"
            target="_blank"
            rel="noreferrer">Get the app</a
          >
        {/if}
      {/if}
    {/if}
  </div>
</dialog>

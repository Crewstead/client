<script lang="ts">
  import { closeOutside } from '#lib/close-outside.ts';
  import { onMount } from 'svelte';
  import type { MachineView } from '@crewstead/core/protocol';
  import { serverUrl } from '#lib/auth/connection.ts';
  import CopyLine from '#lib/components/CopyLine.svelte';
  import { machines } from './api.ts';
  import '@crewstead/ui/dialogs.css';
  /** Connects a computer with no window to sign in from (a server): a command and a one-time token. */
  let { close }: { close: () => void } = $props();
  const id = $props.id();
  const command = `Crewstead --headless connect ${serverUrl()}`;
  let created = $state<{ machine: MachineView; token: string }>();
  let online = $state(false);
  let error = $state('');
  onMount(() => {
    machines
      .create('New computer')
      .then((made) => (created = made))
      .catch(
        (cause) => (error = cause instanceof Error ? cause.message : 'Could not create a token'),
      );
    const timer = setInterval(async () => {
      if (!created || online) return;
      const list = await machines.list().catch(() => []);
      online = !!list.find((machine) => machine.id === created!.machine.id)?.online;
    }, 2000);
    return () => clearInterval(timer);
  });
  /** A token that was never used is removed, so no unused access is left behind. */
  async function finish() {
    if (created && !online) await machines.remove(created.machine.id).catch(() => {});
    close();
  }
</script>

<dialog
  {@attach closeOutside}
  {@attach (node) => node.showModal()}
  class="dialog-content wide-dialog"
  aria-labelledby={`${id}-title`}
  onclose={finish}
>
  <h2 id={`${id}-title`} class="dialog-title">Connect a computer</h2>
  <ol class="connect-steps">
    <li>
      <span>On that computer, run:</span>
      <CopyLine text={command} label="Copy command" />
    </li>
    <li>
      <span>When it asks, paste this token. It is shown only once.</span>
      {#if created}<CopyLine text={created.token} label="Copy token" />{/if}
    </li>
  </ol>
  {#if created}<p role="status">{online ? 'Connected.' : 'Waiting for it to connect…'}</p>{/if}
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  <div class="dialog-actions">
    <button
      class="button primary"
      onclick={(event) => event.currentTarget.closest('dialog')?.close()}
      >{online ? 'Done' : 'Close'}</button
    >
  </div>
</dialog>

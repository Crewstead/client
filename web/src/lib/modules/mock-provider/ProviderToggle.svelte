<script lang="ts">
  import Modal from '#lib/components/Modal.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { request } from '#lib/api.ts';
  import { showError } from '#lib/notices.svelte.ts';
  let { enabled }: { enabled: boolean } = $props();
  const workspace = useWorkspace();
  const id = $props.id();
  let dialog = $state<HTMLDialogElement>();
  let busy = $state(false);
  async function toggle() {
    busy = true;
    try {
      await request('/modules/mock-provider', {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !enabled }),
      });
      await workspace.refresh();
      dialog?.close();
    } catch (cause) {
      showError(cause, 'Could not change this setting');
    } finally {
      busy = false;
    }
  }
</script>

{#if enabled}
  <button class="button subtle small" onclick={() => dialog?.showModal()}>Turn off</button>
  <Modal
    shown={false}
    bind:dialog
    class="dialog-content"
    aria-labelledby={`${id}-title`}
    aria-describedby={`${id}-description`}
  >
    <h2 id={`${id}-title`} class="dialog-title">Turn off test replies?</h2>
    <p id={`${id}-description`} class="dialog-description">
      Any test reply in progress stops. Your chats stay readable.
    </p>
    <div class="dialog-actions">
      <button class="button subtle" onclick={() => dialog?.close()}>Cancel</button><button
        class="button danger"
        disabled={busy}
        onclick={toggle}>{busy ? 'Turning off…' : 'Turn off'}</button
      >
    </div>
  </Modal>
{:else}
  <button class="button subtle small" disabled={busy} onclick={toggle}
    >{busy ? 'Turning on…' : 'Turn on'}</button
  >
{/if}

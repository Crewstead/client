<script lang="ts">
  import Modal from '#lib/components/Modal.svelte';
  import '@crewstead/ui/dialogs.css';
  let {
    title,
    description,
    action,
    danger = false,
    confirm,
    close,
  }: {
    title: string;
    description?: string;
    /** The button that goes ahead, e.g. "Discard File". */
    action: string;
    danger?: boolean;
    confirm: () => void;
    close: () => void;
  } = $props();
  const id = $props.id();
</script>

<!-- Asks before a change that cannot be taken back. -->
<Modal class="dialog-content" aria-labelledby={`${id}-title`} onclose={close}>
  <h2 id={`${id}-title`} class="dialog-title">{title}</h2>
  {#if description}<p class="dialog-description">{description}</p>{/if}
  <div class="dialog-actions">
    <button class="button subtle" onclick={close}>Cancel</button>
    <button
      class={`button ${danger ? 'danger' : 'primary'}`}
      onclick={() => {
        confirm();
        close();
      }}>{action}</button
    >
  </div>
</Modal>

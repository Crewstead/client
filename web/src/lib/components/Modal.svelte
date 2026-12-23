<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { closeOutside } from '#lib/close-outside.ts';
  import Portal from './Portal.svelte';
  let {
    dialog = $bindable(),
    shown = true,
    outside = true,
    children,
    ...rest
  }: HTMLDialogAttributes & {
    /** The `<dialog>`, for one opened or closed from code (`dialog.showModal()`, `dialog.close()`). */
    dialog?: HTMLDialogElement;
    /** Opens as it appears; false for one kept closed until `dialog.showModal()`. */
    shown?: boolean;
    /** A click on the backdrop closes it, as Escape does. */
    outside?: boolean;
    children: Snippet;
  } = $props();
  const open = untrack(() => shown);
</script>

<!--
  The one modal dialog: at the end of the page, over everything, wherever the component asking for it
  sits, so it never takes part in that place's layout, styles or events.
-->
<Portal>
  <!-- Opened first, so a caller's own attachment (focusing a field) comes after showModal's focus. -->
  <dialog
    bind:this={dialog}
    {@attach (node) => {
      if (open) node.showModal();
    }}
    {@attach outside && closeOutside}
    {...rest}
  >
    {@render children()}
  </dialog>
</Portal>

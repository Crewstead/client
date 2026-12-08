<script lang="ts">
  import { closeOutside } from '#lib/close-outside.ts';
  import { chatBackgrounds, type Background } from '#lib/chat-backgrounds.svelte.ts';
  import BackdropSliders from './BackdropSliders.svelte';
  import '@crewstead/ui/dialogs.css';
  import '@crewstead/ui/backdrop-settings.css';
  let {
    name,
    background,
    replace,
    save,
    close,
  }: {
    /** What the picture is for: "All chats" or a model's name. */
    name: string;
    background: Background;
    /** Opens the file picker for another picture, keeping this dialog. */
    replace: () => void;
    save: (background: Background) => void;
    close: () => void;
  } = $props();
  const id = $props.id();
  // Starts from the picture's own settings; a new picture chosen here keeps what was set.
  // svelte-ignore state_referenced_locally
  let dim = $state(background.dim ?? 45);
  // svelte-ignore state_referenced_locally
  let blur = $state(Number(background.blur) || 0);
  const shown = $derived({ ...background, dim, blur });
</script>

<dialog
  {@attach closeOutside}
  {@attach (node) => node.showModal()}
  class="dialog-content backdrop-dialog"
  aria-labelledby={`${id}-title`}
  onclose={close}
>
  <h2 id={`${id}-title`} class="dialog-title">Background for {name}</h2>
  <div class="backdrop-preview" style={chatBackgrounds.styleOf(shown)} aria-label="Preview">
    <p class="preview-user">Is the build green?</p>
    <p class="preview-reply">Yes. All tests pass; two warnings are left in the linter.</p>
  </div>
  <BackdropSliders bind:dim bind:blur />
  <div class="dialog-actions">
    <button class="button subtle" onclick={replace}>Another picture</button>
    <button class="button subtle" onclick={close}>Cancel</button>
    <button class="button primary" onclick={() => save(shown)}>Save</button>
  </div>
</dialog>

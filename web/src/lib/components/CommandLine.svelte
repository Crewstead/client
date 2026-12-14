<script lang="ts">
  import { tick } from 'svelte';
  import CommandMenu from './CommandMenu.svelte';
  import type { CommandDraft } from '#lib/command-draft.svelte.ts';
  import type { MenuItem } from '#lib/commands.ts';
  let {
    draft,
    menuId,
    run,
    leave,
  }: {
    draft: CommandDraft;
    menuId: string;
    /** Runs the command with its options. */
    run: () => void;
    /** Takes the command away, back to plain text. */
    leave: () => void;
  } = $props();

  let active = $state(0);
  /** Escape hides the menu until something is typed or another field is filled in. */
  let hidden = $state(false);
  const menu = $derived(hidden ? { items: [] } : draft.menu);
  const inputs: HTMLInputElement[] = $state([]);
  let rest = $state<HTMLInputElement>();
  $effect(() => {
    void menu.items.length;
    active = Math.max(
      0,
      menu.items.findIndex((item) => item.current),
    );
  });
  // The field being filled in has the caret.
  $effect(() => {
    const target = draft.focus < 0 ? rest : inputs[draft.focus];
    void tick().then(() => target?.focus());
  });

  function pick(item: MenuItem) {
    draft.pick(item);
    hidden = false;
  }
  function keydown(event: KeyboardEvent, index: number) {
    if (event.isComposing) return;
    const items = menu.items;
    const field = draft.fields[index];
    const chosen = items[active];
    if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (items.length) hidden = true;
      else leave();
      return;
    }
    // A field already holding the choice runs on Enter rather than choosing it again.
    const settled = field && chosen?.name === field.value.trim();
    if (chosen && (event.key === 'Tab' || (event.key === 'Enter' && !settled))) {
      event.preventDefault();
      pick(chosen);
      return;
    }
    // With nothing to choose, Tab moves between the fields and stays in the command.
    if (event.key === 'Tab') {
      event.preventDefault();
      const count = draft.fields.length + 1;
      const at = index < 0 ? count - 1 : index;
      const next = (at + (event.shiftKey ? -1 : 1) + count) % count;
      draft.focus = next === count - 1 ? -1 : next;
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (draft.missing >= 0) draft.focus = draft.missing;
      else run();
      return;
    }
    const empty = field ? !field.value : !draft.typed;
    if (event.key === 'Backspace' && empty) {
      event.preventDefault();
      // An empty field goes, else the caret steps back into the field before; then the command goes.
      if (index >= 0 && draft.remove(index)) return;
      const before = index < 0 ? draft.fields.length - 1 : index - 1;
      if (before < 0) leave();
      else draft.focus = before;
    }
  }
</script>

<!-- The chosen command as a chip and its options as fields, as Discord shows them. -->
<div
  class="command-line"
  role="presentation"
  onpointerdown={(event) => {
    if (event.target === event.currentTarget) {
      event.preventDefault();
      draft.focus = -1;
    }
  }}
>
  {#if menu.items.length}<CommandMenu
      id={menuId}
      commands={menu.items}
      prefix=""
      header={menu.option}
      bind:active
      choose={pick}
    />{/if}
  <span class="command-chip">/{draft.command.name}</span>
  {#each draft.fields as field, index (field.option.name)}
    <label class="command-field" class:active={draft.focus === index}
      ><span>{field.option.name}</span><input
        bind:this={inputs[index]}
        bind:value={field.value}
        aria-label={field.option.hint}
        autocomplete="off"
        onfocus={() => (draft.focus = index)}
        oninput={() => (hidden = false)}
        onkeydown={(event) => keydown(event, index)}
      /></label
    >
  {/each}
  <input
    class="command-rest"
    bind:this={rest}
    bind:value={draft.typed}
    aria-label="Options"
    autocomplete="off"
    role="combobox"
    aria-expanded={menu.items.length > 0}
    aria-controls={menuId}
    onfocus={() => (draft.focus = -1)}
    oninput={() => (hidden = false)}
    onkeydown={(event) => keydown(event, -1)}
  />
</div>

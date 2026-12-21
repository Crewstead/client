<script lang="ts">
  import { X } from '@lucide/svelte';
  import SettingsHeading from '#lib/components/SettingsHeading.svelte';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { chatBackgrounds, type Background } from '#lib/chat-backgrounds.svelte.ts';
  import { panelLayout } from '#lib/panel-layout.svelte.ts';
  import BackgroundDialog from './BackgroundDialog.svelte';
  import '@crewstead/ui/settings-cards.css';
  import '@crewstead/ui/backdrop-settings.css';
  const workspace = useWorkspace();
  const models = $derived(workspace.catalog?.models ?? []);
  type Row = { id: string | undefined; name: string };
  const rows = $derived<Row[]>([
    { id: undefined, name: 'All chats' },
    ...models.map((model) => ({ id: model.id, name: model.label })),
  ]);
  const own = (row: Row) =>
    row.id ? chatBackgrounds.saved.models[row.id] : chatBackgrounds.saved.all;
  let picker: HTMLInputElement;
  // The row whose picture is being chosen, and the picture shown in the preview before it is saved.
  let target = $state<Row>();
  let editing = $state<{ row: Row; background: Background }>();
  let reading = $state(false);
  let error = $state('');
  function choose(row: Row) {
    target = row;
    picker.click();
  }
  async function picked(file: File | undefined) {
    if (!file || !target) return;
    reading = true;
    error = '';
    try {
      editing = { row: target, background: await chatBackgrounds.read(file) };
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not use this picture.';
    } finally {
      reading = false;
    }
  }
  function save(background: Background) {
    if (!editing) return;
    try {
      chatBackgrounds.save(editing.row.id, background);
      editing = undefined;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not keep this picture.';
      editing = undefined;
    }
  }
</script>

<section class="settings-section" aria-labelledby="appearance-title">
  <SettingsHeading page title="Appearance"
    >A picture behind your chats. Kept in this browser only for now.</SettingsHeading
  >
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  <input
    bind:this={picker}
    type="file"
    accept="image/*"
    hidden
    onchange={(event) => {
      void picked(event.currentTarget.files?.[0]);
      event.currentTarget.value = '';
    }}
  />
  <div class="settings-card">
    <ul aria-label="Chat backgrounds">
      {#each rows as row (row.id ?? '')}
        {@const background = own(row)}
        <li>
          <span
            class="backdrop-thumb"
            class:empty={!background}
            style:background-image={background ? `url(${background.image})` : undefined}
            >{#if background?.accent}<i style:background={background.accent}></i>{/if}</span
          >
          <span class="row-name">{row.name}</span>
          <button
            class="button subtle small"
            disabled={reading}
            onclick={() => (background ? (editing = { row, background }) : choose(row))}
            >{reading && target?.id === row.id
              ? 'Preparing…'
              : background
                ? 'Edit'
                : 'Choose picture'}</button
          >
          {#if background}<button
              class="icon-button"
              aria-label={`Remove the background for ${row.name}`}
              title="Remove"
              onclick={() => chatBackgrounds.clear(row.id)}><X size={16} /></button
            >{/if}
        </li>
      {/each}
    </ul>
  </div>
</section>

<section class="settings-section" aria-label="Experimental">
  <SettingsHeading title="Experimental" />
  <div class="settings-card">
    <ul aria-label="Experimental">
      <li>
        <span class="row-name">Activity bar in the details panel</span>
        <input
          type="checkbox"
          class="switch"
          aria-label="Activity bar in the details panel"
          checked={panelLayout.activityBar}
          onchange={(event) => panelLayout.set(event.currentTarget.checked)}
        />
      </li>
    </ul>
  </div>
</section>

{#if editing}
  <BackgroundDialog
    name={editing.row.name}
    background={editing.background}
    replace={() => choose(editing!.row)}
    {save}
    close={() => (editing = undefined)}
  />
{/if}

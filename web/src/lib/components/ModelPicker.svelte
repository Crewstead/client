<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import type { Model } from '@crewstead/core/protocol';
  import { effortsFor, type EffortChoice } from '#lib/effort.svelte.ts';
  import ModelDialog from './ModelDialog.svelte';
  import '@crewstead/ui/model-picker.css';
  import '@crewstead/ui/place-dialog.css';
  let {
    models,
    value = $bindable(),
    disabled = false,
    effort = false,
    effortChoice = $bindable('auto'),
    loading = false,
    label: name = 'Choose model',
  }: {
    models: Model[];
    value: string;
    disabled?: boolean;
    /** The chosen model accepts an effort setting; the dialog offers it below the models. */
    effort?: boolean;
    /** The effort picked: the chat's own, or for a new chat the one picked last. */
    effortChoice?: EffortChoice;
    /** The workspace's models have not arrived yet. */
    loading?: boolean;
    /** Its accessible name, e.g. for the voice input model beside the microphone. */
    label?: string;
  } = $props();
  const model = $derived(models.find((model) => model.id === value));
  const label = $derived(model?.label);
  // A level this model does not offer (Max on GPT) is not shown: the model gets its nearest.
  const effortLabel = $derived(effortsFor(model).find((option) => option.value === effortChoice));
  // Like Claude desktop, a non-default effort shows next to the model's name.
  const summary = $derived(
    effort && effortChoice !== 'auto' && effortLabel ? `${label} · ${effortLabel.label}` : label,
  );
  let open = $state(false);
  let trigger = $state<HTMLButtonElement>();
</script>

<!-- While a message sends it stays as it is, only not clickable, so nothing in the box jumps. -->
{#if loading && !models.length}
  <span class="model-label loading" role="status">Loading models…</span>
{:else if models.length > 1 || effort}
  <button
    type="button"
    bind:this={trigger}
    {disabled}
    class="place-trigger model-picker"
    aria-haspopup="dialog"
    aria-label={name}
    title={summary ?? name}
    onclick={() => (open = true)}
    ><span class="picker-label">{summary ?? name}</span><ChevronDown size={12} /></button
  >
{:else}
  <span class="model-label">{summary ?? 'No model available'}</span>
{/if}
{#if open}<ModelDialog
    {models}
    {value}
    {effort}
    {effortChoice}
    choose={(id) => (value = id)}
    chooseEffort={(choice) => (effortChoice = choice)}
    close={() => {
      open = false;
      trigger?.focus();
    }}
  />{/if}

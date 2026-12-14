<script lang="ts">
  import Dropdown from './Dropdown.svelte';
  import { Check, ChevronDown } from '@lucide/svelte';
  import { canSummarize, summarizerFor, type Model, type Session } from '@crewstead/core/protocol';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import '@crewstead/ui/model-picker.css';
  let {
    session,
    models,
  }: {
    session: Pick<Session, 'id' | 'modelId' | 'compactModelId' | 'contextUsed'>;
    models: Model[];
  } = $props();
  const workspace = useWorkspace();
  let error = $state('');
  /** Shown at once, until the chat's live updates say the same, or the hub refuses it. */
  let picked = $state<string | null>();
  $effect(() => {
    if (picked !== undefined && picked === (session.compactModelId ?? null)) picked = undefined;
  });
  const chosen = $derived(picked === undefined ? session.compactModelId : (picked ?? undefined));
  const able = $derived(models.filter((model) => canSummarize(model, session.contextUsed)));
  const usual = $derived(summarizerFor(models, session.modelId, undefined, session.contextUsed));
  const current = $derived(summarizerFor(models, session.modelId, chosen, session.contextUsed));
  const explicit = $derived(!!chosen && current?.id === chosen);
  async function choose(modelId: string | null, close: (focus?: boolean) => void) {
    close(true);
    if (modelId === (explicit ? chosen : null)) return;
    picked = modelId;
    error = '';
    try {
      await workspace.setPreferences(session.id, { compactModelId: modelId });
    } catch (cause) {
      picked = undefined;
      error = cause instanceof Error ? cause.message : 'Could not change the model';
    }
  }
</script>

<!-- Which model writes this chat's summaries: /compact and the automatic ones. -->
<p class="summarizer">
  <span>Summarized by</span>
  <Dropdown
    class="model-picker"
    role="menu"
    panelLabel="Model that summarizes"
    label={`Summarized by ${current?.label ?? 'no model'}`}
  >
    {#snippet trigger()}<span class="picker-label">{current?.label ?? 'Choose a model'}</span
      ><ChevronDown size={12} />{/snippet}
    {#snippet children(close)}
      <button
        type="button"
        class="menu-item"
        role="menuitemradio"
        aria-checked={!explicit}
        onclick={() => choose(null, close)}
        ><span class="menu-text"
          ><span>{usual?.id === session.modelId ? 'Same as chat' : 'Automatic'}</span></span
        >{#if usual && usual.id !== session.modelId}<span class="menu-value">{usual.label}</span
          >{/if}{#if !explicit}<Check class="menu-check" size={14} />{/if}</button
      >
      <hr class="menu-separator" />
      <div class="reviewer-models">
        {#each able as model (model.id)}
          <button
            type="button"
            class="menu-item"
            role="menuitemradio"
            aria-checked={explicit && current?.id === model.id}
            onclick={() => choose(model.id, close)}
            ><span class="menu-text"><span>{model.label}</span></span
            >{#if explicit && current?.id === model.id}<Check
                class="menu-check"
                size={14}
              />{/if}</button
          >
        {/each}
      </div>
    {/snippet}
  </Dropdown>
  {#if error}<span class="summarizer-error" role="alert">{error}</span>{/if}
</p>

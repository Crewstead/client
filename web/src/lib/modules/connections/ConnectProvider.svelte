<script lang="ts">
  import Modal from '#lib/components/Modal.svelte';
  import type { ConnectionView, ContextId, ProviderInfo } from '@crewstead/core/protocol';
  import type { ConnectOption } from '#lib/modules/types.ts';
  import ProviderPicker from './ProviderPicker.svelte';
  import { copyText } from '#lib/clipboard.ts';
  import { connections } from './api.ts';
  import ChooseModels, { type Choice } from './ChooseModels.svelte';
  import { isPriced } from './format.ts';
  import '@crewstead/ui/dialogs.css';
  import '@crewstead/ui/connections.css';
  import '@crewstead/ui/providers.css';
  let {
    context,
    providers,
    extra = [],
    pick = () => {},
    done,
    close,
  }: {
    context: ContextId;
    providers: ProviderInfo[];
    /** Choices other modules add, set up by their own dialog (`pick` hands over to it). */
    extra?: ConnectOption[];
    pick?: (option: ConnectOption) => void;
    /** Called after the provider is connected and the chosen models are on. */
    done: () => Promise<void>;
    close: () => void;
  } = $props();
  const id = $props.id();
  let dialog = $state<HTMLDialogElement>();
  /** Empty until one is picked in the first step. */
  let provider = $state('');
  let label = $state('');
  let apiKey = $state('');
  let address = $state('');
  let limit = $state(5);
  let view = $state<ConnectionView>();
  let choices = $state<Record<string, Choice>>({});
  let busy = $state(false);
  let error = $state('');
  const selected = $derived(providers.find((item) => item.id === provider));
  // Providers that offer sign-in lead with it; some (ChatGPT) cannot use an API key at all.
  let useKey = $state(false);
  const keyMode = $derived(!selected?.signIn || (useKey && selected.apiKey));
  const plan = $derived(selected?.billing === 'plan');
  /** The API's host, the default name for a connection made by address. */
  const host = $derived.by(() => {
    try {
      return new URL(address.trim()).host;
    } catch {
      return '';
    }
  });
  const fallbackName = $derived((selected?.address && host) || (selected?.label ?? provider));
  const signInOptions = () => ({
    context,
    provider,
    ...(label.trim() ? { label: label.trim() } : {}),
    ...(plan ? {} : { dailyLimitUsd: Number(limit) }),
  });
  /** The consent page's address, for another browser; it is copied and this dialog stays. */
  let copied = $state(false);
  async function copyLink() {
    error = '';
    try {
      await copyText((await connections.signInLink(signInOptions())).authorizeUrl);
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not copy the link';
    }
  }
  async function signIn() {
    busy = true;
    error = '';
    try {
      await connections.signIn(signInOptions());
      // In the app the consent screen is in the computer's browser, and this dialog stays.
      busy = false;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not start sign-in';
      busy = false;
    }
  }
  const chosen = $derived(
    Object.entries(choices).filter(([, choice]) => choice.on) as Array<[string, Choice]>,
  );
  async function connect(event: SubmitEvent) {
    event.preventDefault();
    busy = true;
    error = '';
    try {
      view = await connections.create(context, {
        provider,
        label: label.trim() || fallbackName,
        apiKey: apiKey.trim(),
        dailyLimitUsd: Number(limit),
        ...(selected?.address ? { address: address.trim() } : {}),
      });
      apiKey = '';
      // A connection for pictures only (Google) has no chat models to choose.
      if (!view.models.length) {
        await done();
        dialog?.close();
      }
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not connect';
    } finally {
      busy = false;
    }
  }
  async function finish(event: SubmitEvent) {
    event.preventDefault();
    if (!view) return;
    busy = true;
    error = '';
    try {
      for (const [modelId, choice] of chosen) {
        const model = view.models.find((entry) => entry.id === modelId)!;
        await connections.updateModel(view.id, modelId, {
          enabled: true,
          ...(isPriced(model) ? {} : choice.prices),
        });
      }
      await done();
      dialog?.close();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not turn the models on';
    } finally {
      busy = false;
    }
  }
</script>

<Modal
  bind:dialog
  class="dialog-content wide-dialog"
  aria-labelledby={`${id}-title`}
  onclose={() => (view ? void done() : close())}
>
  {#if !provider}
    <div class="provider-pick" aria-label="Choose a provider" role="group">
      <h2 id={`${id}-title`} class="dialog-title">Connect a provider</h2>
      <ProviderPicker
        {providers}
        {extra}
        choose={(value) => {
          const other = extra.find((option) => `extra:${option.id}` === value);
          if (other) pick(other);
          else provider = value;
        }}
      />
      <div class="dialog-actions">
        <button type="button" class="button subtle" onclick={() => dialog?.close()}>Cancel</button>
      </div>
    </div>
  {:else if !view}
    <form
      onsubmit={(event) => (keyMode ? connect(event) : (event.preventDefault(), void signIn()))}
      aria-label="Connect provider"
    >
      <h2 id={`${id}-title`} class="dialog-title">Connect {selected?.label}</h2>
      <p class="dialog-description">
        {#if keyMode && selected?.address}
          The hub lists the API’s models to check the address and key. The key is kept on this
          server only and never shown again.
        {:else if keyMode}
          Your API key is checked with the provider, then kept on this server only and never shown
          again. Use is billed to that provider account.
        {:else if plan}
          You sign in at {selected?.label} and approve access. It uses your plan and its limits; you won’t
          be charged extra.
        {:else}
          You sign in at {selected?.label} and approve access. Use is billed to your {selected?.label}
          account.
        {/if}
      </p>
      <div class="field-grid dialog-fields">
        {#if keyMode && selected?.address}<label for={`${id}-address`}>API address</label>
          <input
            id={`${id}-address`}
            type="url"
            bind:value={address}
            required
            maxlength="300"
            placeholder="https://example.com/v1"
            autocomplete="off"
            spellcheck="false"
            disabled={busy}
          />{/if}{#if keyMode}<label for={`${id}-key`}>API key</label>
          <input
            id={`${id}-key`}
            type="password"
            bind:value={apiKey}
            required
            minlength="8"
            maxlength="512"
            autocomplete="off"
            spellcheck="false"
            disabled={busy}
          />{/if}
        <label for={`${id}-label`}>Name</label>
        <input
          id={`${id}-label`}
          bind:value={label}
          maxlength="60"
          placeholder={fallbackName}
          disabled={busy}
        />
        {#if !plan}<label for={`${id}-limit`}>Daily spending limit ($)</label>
          <input
            id={`${id}-limit`}
            type="number"
            bind:value={limit}
            required
            min="0.01"
            max="1000"
            step="0.01"
            disabled={busy}
          />{/if}
      </div>
      {#if selected?.connectNote}<p class="form-note connect-note">
          {selected.connectNote}
        </p>{/if}
      {#if selected?.keyUrl && keyMode}
        <p class="form-note">
          <!-- External provider page, not an app route. -->
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
          <a href={selected.keyUrl} target="_blank" rel="noopener noreferrer"
            >Get your {selected.label} API key</a
          >
        </p>
      {/if}
      {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
      <div class="dialog-actions">
        <button
          type="button"
          class="link-button dialog-back"
          onclick={() => {
            provider = '';
            useKey = false;
            error = '';
          }}
          disabled={busy}>Back</button
        >
        {#if keyMode}
          {#if selected?.signIn}<button
              type="button"
              class="link-button dialog-switch"
              onclick={() => (useKey = false)}>Sign in instead</button
            >{/if}
          <button
            type="button"
            class="button subtle"
            onclick={() => dialog?.close()}
            disabled={busy}>Cancel</button
          >
          <button
            type="submit"
            class="button primary"
            disabled={busy || apiKey.trim().length < 8 || (!!selected?.address && !address.trim())}
            >{busy ? 'Checking…' : 'Continue'}</button
          >
        {:else}
          {#if selected?.apiKey}<button
              type="button"
              class="link-button dialog-switch"
              onclick={() => (useKey = true)}>Use an API key instead</button
            >{/if}
          <button
            type="button"
            class="button subtle"
            onclick={() => dialog?.close()}
            disabled={busy}>Cancel</button
          >
          <button type="button" class="button subtle" onclick={copyLink} disabled={busy}
            ><span class="same-width" class:copied><span>Copy link</span><span>Copied</span></span
            ></button
          >
          <button type="submit" class="button primary" disabled={busy}
            >{busy ? 'Opening…' : 'Sign in'}</button
          >
        {/if}
      </div>
    </form>
  {:else}
    <form onsubmit={finish} aria-label="Choose models">
      <h2 id={`${id}-title`} class="dialog-title">Choose {view.label} models</h2>
      <p class="dialog-description">
        Connected. Tick the models to use in chats; you can change this later. Prices are in US
        dollars per million tokens and count towards the daily spending limit.
      </p>
      <ChooseModels models={view.models} bind:choices disabled={busy} />
      {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
      <div class="dialog-actions">
        <button type="button" class="button subtle" onclick={() => dialog?.close()} disabled={busy}
          >Skip for now</button
        >
        <button type="submit" class="button primary" disabled={busy || !chosen.length}
          >{busy
            ? 'Turning on…'
            : `Turn on ${chosen.length || ''} model${chosen.length === 1 ? '' : 's'}`}</button
        >
      </div>
    </form>
  {/if}
</Modal>

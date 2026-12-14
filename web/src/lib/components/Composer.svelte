<script lang="ts">
  import { ArrowUp, ListEnd, MicOff, Paperclip, Square } from '@lucide/svelte';
  import { onMount, tick } from 'svelte';
  import type { Snippet } from 'svelte';
  import ApprovalPicker from './ApprovalPicker.svelte';
  import ComposerTabs from './ComposerTabs.svelte';
  import type { ApprovalMode, PlanLimits } from '@crewstead/core/protocol';
  import CommandLine from './CommandLine.svelte';
  import CommandMenu from './CommandMenu.svelte';
  import AttachmentTray from './attachments/AttachmentTray.svelte';
  import { matchCommand, required, runCommand, suggestCommands } from '#lib/commands.ts';
  import type { Command, MenuItem } from '#lib/commands.ts';
  import { CommandDraft } from '#lib/command-draft.svelte.ts';
  import { insertMention, marked, markMentions, mentionAt } from '#lib/mentions.ts';
  import { useMentions } from '#lib/mention-list.svelte.ts';
  import { PendingFiles } from '#lib/pending-files.svelte.ts';
  import '@crewstead/ui/composer.css';
  import '@crewstead/ui/mentions.css';
  let {
    draftKey,
    busy,
    connected,
    enabled,
    sending,
    send,
    stop,
    controls,
    place,
    modelLabel = 'Test model',
    /** The prompt box's hint while no model can be used here; the chat page names why. */
    unavailable = 'Ask anything, or describe a task…',
    context,
    usage,
    editLast,
    commands = [],
    images = true,
    paused = false,
    queue,
    above,
    chat,
  }: {
    draftKey: string;
    busy: boolean;
    connected: boolean;
    enabled: boolean;
    sending: boolean;
    /** Sends the text and the ids of files attached to it. */
    send: (text: string, attachments: string[]) => Promise<boolean>;
    stop: () => Promise<void>;
    controls?: Snippet;
    /** Where the chat works, shown on a tab on the box's top edge. */
    place?: Snippet;
    modelLabel?: string;
    /** Placeholder shown when sending is not possible. */
    unavailable?: string;
    /** Opens the last message sent for editing; false when there is none to edit. */
    editLast?: () => boolean;
    /** The model's subscription limits ("Claude", "ChatGPT"), as its last reply reported them. */
    usage?: { limits: PlanLimits; plan: string };
    /** How full the model's context is, once a reply has reported it. */
    context?: {
      used: number;
      window?: number;
      compactAt?: number | undefined;
      /** All tokens this chat has used so far, over every model. */
      total?: number;
      /** Opens the chat's statistics. */
      details?: () => void;
    };
    /** Slash commands offered while typing "/". */
    commands?: Command[];
    /** The model reads images; otherwise it gets their names only. */
    images?: boolean;
    /** Holds sending without changing the placeholder, e.g. while the next chat loads. */
    paused?: boolean;
    /** Sends a message once the running reply ends; without it, nothing is sent while one runs. */
    queue?: (text: string, attachments: string[]) => Promise<boolean>;
    /** Shown just above the box, e.g. the messages waiting to be sent. */
    above?: Snippet;
    /** The open chat and its approval mode; a new chat has none yet. */
    chat?: { id: string; mode?: ApprovalMode | undefined; reviewer?: string | undefined };
  } = $props();
  /** Puts text in the box, e.g. a waiting message taken back to edit. */
  export function fill(value: string) {
    text = value;
    queueMicrotask(() => input?.focus());
  }
  let text = $state('');
  /** A command chosen from the menu, with its options, in place of the text. */
  let invoking = $state<CommandDraft>();
  let failure = $state('');

  let initialized = $state(false);
  let input: HTMLTextAreaElement;
  const pending = new PendingFiles();
  let picker: HTMLInputElement;
  let dragging = $state(false);
  const hasImages = $derived(pending.files.some((file) => file.preview));
  const ready = $derived(
    (!!text.trim() || !!invoking || pending.ids.length > 0) &&
      !pending.uploading &&
      !pending.failed,
  );
  function attach(files: Iterable<File>) {
    failure = pending.add(files);
    input?.focus();
  }
  function paste(event: ClipboardEvent) {
    const files = [...(event.clipboardData?.files ?? [])];
    if (!files.length) return;
    event.preventDefault();
    attach(files);
  }
  function drop(event: DragEvent) {
    dragging = false;
    if (!event.dataTransfer?.files.length) return;
    event.preventDefault();
    attach(event.dataTransfer.files);
  }
  const menuId = $props.id();
  let active = $state(0);
  let dismissed = $state('');
  const suggestions = $derived(text === dismissed ? [] : suggestCommands(text, commands));
  // "@name" anywhere in the message mentions something modules offer, e.g. a skill.
  const mentions = useMentions();
  let caret = $state(0);
  // Known mentions are marked on a layer under the text, which scrolls with it.
  const highlighted = $derived(markMentions(text, mentions.names));
  let marks = $state<HTMLDivElement>();
  $effect(() => {
    void highlighted;
    if (marks && input) marks.scrollTop = input.scrollTop;
  });
  const mention = $derived(text === dismissed ? undefined : mentionAt(text, caret));
  const options: (Command & MenuItem)[] = $derived(
    suggestions.length
      ? suggestions
      : mention
        ? mentions.list.filter((entry) => entry.name.startsWith(mention.query)).slice(0, 8)
        : [],
  );
  $effect(() => {
    void options.length;
    active = 0;
  });
  const track = () => (caret = input?.selectionStart ?? text.length);
  function complete(command: Command) {
    if (suggestions.length && command.options?.length) {
      invoking = new CommandDraft(command);
      text = '';
      return;
    }
    if (!suggestions.length && mention) {
      const next = insertMention(text, mention, caret, command.name);
      text = next.text;
      caret = next.caret;
      queueMicrotask(() => input?.setSelectionRange(next.caret, next.caret));
    } else text = `/${command.name}`;
    input?.focus();
  }
  onMount(() => {
    text = sessionStorage.getItem(draftKey) ?? '';
    initialized = true;
    // A page in a reply (crewstead.compose) puts text here; the owner reads it and sends it.
    const compose = (event: Event) => {
      const added = (event as CustomEvent<string>).detail;
      text = text.trim() ? `${text.trimEnd()}\n\n${added}` : added;
      input?.focus();
    };
    window.addEventListener('crewstead:compose', compose);
    return () => window.removeEventListener('crewstead:compose', compose);
  });
  $effect(() => {
    if (initialized && typeof sessionStorage !== 'undefined')
      sessionStorage.setItem(draftKey, text);
  });
  $effect(() => {
    void text;
    if (initialized)
      queueMicrotask(() => {
        if (!input?.isConnected) return;
        input.style.height = 'auto';
        input.style.height = `${Math.min(input.scrollHeight, 220)}px`;
      });
  });
  async function submit(event?: SubmitEvent) {
    event?.preventDefault();
    // Commands that act in the app run here, even while a reply is being written.
    const draft = invoking;
    const invoked = draft
      ? { command: draft.command, values: draft.values }
      : matchCommand(text, commands);
    if (invoked?.command.run) {
      const original = text;
      const result = await runCommand(invoked.command, invoked.values);
      failure = result.failure ?? '';
      // A command that cannot be done stays in the box.
      const done = 'failure' in result ? false : result.done;
      if (done === false || invoking !== draft) return;
      // The box takes the caret back from the command's fields.
      if (draft) void tick().then(() => input?.focus());
      invoking = undefined;
      // A command may stand for a message, e.g. /compact after its model is set.
      if (typeof done !== 'string') {
        if (text === original) text = '';
        return;
      }
      text = done;
    } else if (draft) {
      invoking = undefined;
      text = `/${draft.command.name}`;
    }
    if (!ready || (busy && !queue) || !connected || !enabled || paused || sending) return;
    const original = text;
    // While a reply runs, the message waits for it to end: the box empties at once, as it shows waiting.
    const waits = busy && !!queue;
    const deliver = waits ? queue : send;
    const files = [...pending.ids];
    if (waits) {
      text = '';
      pending.clear();
    }
    const delivered = await deliver(original.trim(), files);
    if (waits && !delivered && !text) text = original;
    if (delivered) {
      if (text === original) text = '';
      pending.clear();
      // A new chat opens another page, so this composer may be gone: clear the saved draft directly.
      if (sessionStorage.getItem(draftKey) === original) sessionStorage.removeItem(draftKey);
      if (input?.isConnected) input.focus();
    }
  }
  function keydown(event: KeyboardEvent) {
    if (options.length && !event.isComposing) {
      const chosen = options[active]!;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        active = (active + step + options.length) % options.length;
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        dismissed = text;
        return;
      }
      // Tab or Enter completes the name; Enter on a finished name without arguments runs it.
      const finished =
        !!suggestions.length && text === `/${chosen.name}` && !required(chosen).length;
      if (event.key === 'Tab' || (event.key === 'Enter' && !event.shiftKey && !finished)) {
        event.preventDefault();
        complete(chosen);
        return;
      }
    }
    // Up in an empty box edits the last message sent, as in other chat apps.
    if (
      event.key === 'ArrowUp' &&
      !text &&
      !event.shiftKey &&
      !event.altKey &&
      !event.isComposing &&
      editLast?.()
    ) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      void submit();
    }
  }
</script>

<div class="composer-area">
  <div class="composer-frame">
    <ComposerTabs {place} {usage} {context} />
    <form
      class="composer"
      class:dragging
      onsubmit={submit}
      ondragover={(event) => {
        if (!event.dataTransfer?.types.includes('Files')) return;
        event.preventDefault();
        dragging = true;
      }}
      ondragleave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) dragging = false;
      }}
      ondrop={drop}
    >
      {#if options.length}<CommandMenu
          id={menuId}
          commands={options}
          prefix={suggestions.length ? '/' : '@'}
          bind:active
          choose={complete}
        />{/if}
      <!-- The reply's steps and waiting messages: the top of the box, under its tabs. -->
      {#if above}<div class="composer-above">{@render above()}</div>{/if}
      {#if pending.files.length}<AttachmentTray {pending} />{/if}
      <label class="sr-only" for="message">Message</label>
      {#if invoking}<CommandLine
          draft={invoking}
          {menuId}
          run={() => void submit()}
          leave={() => {
            text = `/${invoking!.command.name}`;
            invoking = undefined;
            void tick().then(() => input?.focus());
          }}
        />{/if}
      <div class="composer-field" hidden={!!invoking}>
        {#if highlighted.includes('<mark')}<div
            class="mention-marks"
            aria-hidden="true"
            bind:this={marks}
            use:marked={highlighted}
          ></div>{/if}<textarea
          id="message"
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={menuId}
          aria-autocomplete="list"
          aria-activedescendant={options.length ? `${menuId}-${active}` : undefined}
          bind:this={input}
          bind:value={text}
          onkeydown={keydown}
          oninput={track}
          onkeyup={track}
          onclick={track}
          onpaste={paste}
          rows="1"
          maxlength="8000"
          onscroll={() => marks && input && (marks.scrollTop = input.scrollTop)}
          placeholder={enabled ? 'Ask anything, or describe a task…' : unavailable}></textarea>
      </div>
      <div class="composer-toolbar">
        <div class="composer-model">
          <input
            bind:this={picker}
            type="file"
            multiple
            hidden
            onchange={(event) => {
              attach(event.currentTarget.files ?? []);
              event.currentTarget.value = '';
            }}
          /><button
            type="button"
            class="icon-button composer-attach"
            aria-label="Attach files"
            title="Attach images or text files (or paste, or drop them here)"
            disabled={!enabled}
            onclick={() => picker.click()}><Paperclip size={16} /></button
          >
          {#if controls}{@render controls()}{:else}<span>{modelLabel}</span>{/if}
          <ApprovalPicker {chat} failed={(message) => (failure = message)} />
        </div>
        <div class="composer-send">
          <!-- Voice input has its place here; it does nothing yet. -->
          <button
            type="button"
            class="icon-button composer-mic"
            aria-label="Voice input is not available yet"
            title="Voice input is not available yet"
            aria-disabled="true"><MicOff size={16} /></button
          >
          {#if busy && queue && ready}<button
              class="send-button"
              type="submit"
              aria-label="Queue message"
              title="Send when the reply ends"
              disabled={!connected || !enabled || paused || sending}><ListEnd size={17} /></button
            >{/if}
          {#if busy}<button
              class="send-button stop"
              type="button"
              aria-label="Stop reply"
              onclick={stop}><Square size={13} fill="currentColor" /></button
            >{:else}<button
              class="send-button"
              type="submit"
              aria-label="Send message"
              disabled={!ready || !connected || !enabled || paused || sending}
              ><ArrowUp size={18} /></button
            >{/if}
        </div>
      </div>
    </form>
  </div>
  {#if failure}<p class="composer-caption failed" role="alert">{failure}</p>
  {/if}
  {#if hasImages && !images}<p class="composer-caption" role="status">
      This model can’t see images; it gets their names only.
    </p>{/if}
</div>

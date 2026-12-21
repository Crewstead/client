<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { ArrowDown, Bot, ChevronRight, ListCollapse } from '@lucide/svelte';
  import {
    QUESTION_TOOL,
    questionsOf,
    type ChatBranch,
    type TimelineItem,
  } from '@crewstead/core/protocol';
  import Markdown from '#lib/markdown/Markdown.svelte';
  import UserText from './UserText.svelte';
  import { useMentions } from '#lib/mention-list.svelte.ts';
  import ToolRow from './ToolRow.svelte';
  import ToolLines from './ToolLines.svelte';
  import { showItem } from './timeline-scroll.ts';
  import { FollowEnd } from './follow-end.svelte.ts';
  import { DrawnWindow, near } from './timeline-window.svelte.ts';
  import QuestionCard from './QuestionCard.svelte';
  import QuestionNudge from './QuestionNudge.svelte';
  import { QuestionDraft } from './question-draft.svelte.ts';
  import Attachments from './attachments/Attachments.svelte';
  import ChangedFiles from './ChangedFiles.svelte';
  import PlanSteps from './PlanSteps.svelte';
  import WorkedFor from './WorkedFor.svelte';
  import { timelineEntries } from './timeline-entries.ts';
  import { entryId, holds, joinLines } from './timeline-lines.ts';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import { activeModules, toolViewFor } from '#lib/modules/registry.ts';
  import { watchReport } from './watch-report.ts';
  import WatchNotice from './WatchNotice.svelte';
  import NoticeDivider from './NoticeDivider.svelte';
  import HubPrompt from './HubPrompt.svelte';
  import PromptActions from './versions/PromptActions.svelte';
  import PromptEditor from './versions/PromptEditor.svelte';
  import TurnActions from './versions/TurnActions.svelte';
  import { promptVersions, type ChatActions } from './versions/chat-actions.ts';
  import '@crewstead/ui/message-actions.css';
  import '@crewstead/ui/mentions.css';
  let {
    items,
    branches,
    actions,
    decide,
    running = false,
    focus,
    editing = $bindable(),
    earlier = 0,
    loadEarlier,
  }: {
    items: TimelineItem[];
    /** Other versions of the chat from its prompts on. */
    branches?: Record<string, ChatBranch>;
    /** Copying, editing, retrying, versions and forks; absent where the chat is read-only. */
    actions?: ChatActions;
    /** The last turn is still going; its summary of changed files waits until it ends. */
    running?: boolean;
    /** A message to scroll to and mark once, e.g. one a search found. */
    focus?: string | undefined;
    decide: (id: string, decision: 'approve' | 'reject' | 'approve-all') => Promise<boolean>;
    /** The prompt being edited. */
    editing?: string | undefined;
    /** Messages before `items` that the hub has not sent yet. */
    earlier?: number;
    /** Loads earlier messages: `count` of them, or all. */
    loadEarlier?: (count?: number) => Promise<void>;
  } = $props();
  const mentions = useMentions();
  // The chat shown, where its owner may change it (a module's card can then act on it).
  const chat = $derived(actions ? page.params.id : undefined);
  let viewport = $state<HTMLDivElement>()!;
  // A long chat draws its latest entries first and earlier ones as the reader nears the top; after a jump
  // up, later ones as the reader nears the bottom (timeline-window.svelte.ts). Past the loaded messages,
  // earlier ones are loaded.
  const MORE = 40;
  const workspace = useWorkspace();
  const modules = $derived(activeModules(workspace.catalog?.modules));
  const entries = $derived(
    joinLines(
      timelineEntries(items, running),
      (item) => item.toolName === QUESTION_TOOL || !!toolViewFor(modules, item.toolName),
    ),
  );
  const drawn = new DrawnWindow(() => entries);
  const shown = $derived(entries.slice(drawn.start, drawn.end));
  let top = $state<HTMLDivElement>();
  let lower = $state<HTMLDivElement>();
  let fetching = false;
  function more() {
    if (!drawn.start) {
      if (!earlier || !loadEarlier || fetching) return;
      fetching = true;
      const had = items.length;
      void loadEarlier(200).then(() => {
        fetching = false;
        if (items.length > had) void tick().then(more);
      });
      return;
    }
    // What is on screen stays where it is while entries are added above it.
    const fromBottom = viewport.scrollHeight - viewport.scrollTop;
    drawn.size += MORE;
    void tick().then(() => {
      viewport.scrollTop = viewport.scrollHeight - fromBottom;
      if (viewport.scrollTop < viewport.clientHeight) more();
    });
  }
  $effect(() => near(viewport, top, '800px 0px 0px 0px', more));
  function later() {
    drawn.down(MORE);
    void tick().then(() => {
      const gap =
        lower && lower.getBoundingClientRect().top - viewport.getBoundingClientRect().bottom;
      if (gap !== undefined && gap < 800) later();
    });
  }
  $effect(() => near(viewport, lower, '0px 0px 800px 0px', later));
  // A pinned message picked: `at` changes each time, so the same one can be gone to again.
  let picked = $state<{ id: string; at: number }>();
  const target = $derived(picked?.id ?? focus);
  /** Scrolls to a message, as to `focus`. */
  export function goTo(id: string) {
    picked = { id, at: Date.now() };
  }
  // A message asked for further up is drawn, with what follows it. Earlier messages load a page at a
  // time until it is among them, not the whole chat.
  let seeking = $state(false);
  // The first message when a page was asked for: a page that brought none is not asked for again.
  let sought = '';
  // The message the window was last drawn around: once, so the reader can then scroll away.
  let placed = '';
  $effect(() => {
    if (!target) return;
    if (earlier && loadEarlier && !items.some((item) => item.id === target)) {
      const from = `${target}:${items[0]?.id}`;
      if (seeking || sought === from) return;
      sought = from;
      seeking = true;
      void loadEarlier(200).finally(() => (seeking = false));
      return;
    }
    const key = `${target}:${picked?.at ?? ''}`;
    const at = placed === key ? -1 : entries.findIndex((entry) => holds(entry, target));
    if (at < 0) return;
    placed = key;
    untrack(() => drawn.around(at));
  });
  const versions = $derived(promptVersions(items, branches));
  const lastTurn = $derived(items.at(-1)?.id);
  // The model's questions waiting for the owner: the chat's latest item, while nothing runs.
  const waiting = $derived.by(() => {
    const last = items.at(-1);
    return actions && !running && last?.toolName === QUESTION_TOOL
      ? questionsOf(last.arguments)
      : undefined;
  });
  // A new draft for each latest item, kept while the chat around it updates.
  const draft = $derived(lastTurn ? new QuestionDraft() : undefined);
  // The chat follows its end while the reader is there (follow-end.svelte.ts); away from it, a button goes
  // back there. It opens following, so it settles at the end as entries are drawn, unless it opens at a
  // message asked for.
  let content = $state<HTMLDivElement>();
  let follow = $state<FollowEnd>();
  $effect(() => {
    if (!viewport || !content) return;
    const following = new FollowEnd(
      viewport,
      content,
      untrack(() => !focus),
    );
    follow = following;
    return following.attach();
  });
  /** The chat's scroller, for what follows where the reader is (the pinned bar). */
  export function scroller() {
    return viewport;
  }
  /** Whether a message is further down than what is drawn, after a jump up the chat. */
  export function below(id: string) {
    return !!drawn.until && entries.findIndex((entry) => holds(entry, id)) >= drawn.end;
  }
  /** Also when the owner sends, answers, retries or edits, wherever they had scrolled to. */
  export function bottom(smooth = false) {
    // Drawn only up to a message jumped to, the chat draws its end again.
    const jumped = !!drawn.until;
    if (jumped) drawn.latest();
    void tick().then(() => {
      if (follow) follow.follow(smooth && !jumped);
      else viewport.scrollTop = viewport.scrollHeight;
    });
  }
  // The end is not drawn: the chat does not follow it.
  $effect(() => {
    if (drawn.until && follow?.following) follow.release();
  });
  // While the reader is away from the end, the button marks that messages changed below.
  const change = $derived(
    `${items.length}:${items.at(-1)?.id}:${items.at(-1)?.text.length ?? 0}:${items.at(-1)?.status}`,
  );
  $effect(() => {
    void change;
    untrack(() => {
      if (follow && !follow.following) follow.unseen = true;
    });
  });
  // Shows the message asked for once it is drawn, instead of the newest messages.
  let focused = '';
  $effect(() => {
    const id = target;
    const key = `${id}:${picked?.at ?? ''}`;
    if (!id || focused === key || !items.some((item) => item.id === id)) return;
    focused = key;
    setTimeout(() => {
      const node = viewport?.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`);
      if (!node) return;
      // The reader asked for this message: the chat stops following to show it.
      follow?.release();
      showItem(viewport, node);
      // The message's own bubble is marked, not the whole row.
      const marked = node.querySelector<HTMLElement>('.message-content, summary') ?? node;
      marked.classList.add('found-item');
      setTimeout(() => marked.classList.remove('found-item'), 2_400);
    }, 60);
  });
</script>

<div class="timeline" bind:this={viewport} role="log" aria-label="Chat history" aria-live="polite">
  <div class="timeline-content" bind:this={content}>
    {#if waiting && draft}<QuestionNudge
        questions={waiting}
        {draft}
        root={viewport}
        disabled={actions?.disabled}
        answer={(text) => actions?.answer(text) ?? Promise.resolve(false)}
      />{/if}
    {#if shown.length < entries.length || earlier}<div
        class="timeline-earlier"
        bind:this={top}
      ></div>{/if}
    {#if !items.length}<div class="conversation-welcome">
        <h2>Start a chat</h2>
      </div>{/if}
    {#each shown as entry (entryId(entry))}
      {#if entry.kind === 'lines'}<ToolLines entries={entry.entries} {chat} {decide} />
      {:else if entry.kind === 'worked'}
        {#if entry.turn && actions}<div
            class="turn-footer"
            class:latest={entry.turn.lastId === lastTurn}
          >
            <!-- The time first, so the buttons that show on hover never move it. -->
            <WorkedFor
              {...entry.ms !== undefined ? { ms: entry.ms } : {}}
              {...entry.tokensPerSecond ? { speed: entry.tokensPerSecond } : {}}
            />
            <TurnActions
              text={entry.turn.answer}
              lastId={entry.turn.lastId}
              pinId={entry.turn.pinId}
              {actions}
            />
          </div>
        {:else}<WorkedFor
            {...entry.ms !== undefined ? { ms: entry.ms } : {}}
            {...entry.since ? { since: entry.since } : {}}
            {...entry.tokensPerSecond ? { speed: entry.tokensPerSecond } : {}}
          />{/if}
      {:else if entry.kind === 'plan'}<div class="tool-row">
          <PlanSteps steps={entry.steps} />
        </div>
      {:else if entry.kind === 'changes'}<div class="tool-row">
          <ChangedFiles files={entry.files} />
        </div>
      {:else}
        {@const item = entry.item}
        {@const asked = item.toolName === QUESTION_TOOL ? questionsOf(item.arguments) : undefined}
        {#if asked}<div class="tool-row">
            <QuestionCard
              questions={asked}
              open={!!actions && !running && item.id === lastTurn}
              {...item.id === lastTurn && draft ? { draft } : {}}
              disabled={actions?.disabled}
              answer={(text) => actions?.answer(text) ?? Promise.resolve(false)}
            />
          </div>
        {:else if item.role === 'tool'}<div class="tool-row">
            <ToolRow {item} {chat} {decide} />
          </div>
        {:else if item.role === 'notice' && item.notice}
          <NoticeDivider notice={item.notice} text={item.text} />
        {:else if item.role === 'user' && (item.scheduled || item.workflow)}
          <HubPrompt {item} />
        {:else if item.role === 'summary' && item.status !== 'completed'}
          <!-- While the model writes the summary, and if it could not. -->
          <p
            class="summary-divider summary-state"
            data-status={item.status}
            role={item.status === 'streaming' ? 'status' : undefined}
          >
            <span class:pulsing={item.status === 'streaming'}
              >{item.status === 'streaming'
                ? 'Summarizing earlier messages to save context…'
                : item.status === 'interrupted'
                  ? 'Summarizing was stopped; the chat continues in full.'
                  : `Could not summarize earlier messages${item.result ? `: ${item.result}` : ''}. The chat continues in full.`}</span
            >
          </p>
        {:else if item.role === 'summary'}
          <!-- Everything above stays readable; the model continues from this summary. -->
          <details class="summary-divider">
            <summary
              ><ChevronRight size={13} aria-hidden="true" /><ListCollapse
                size={14}
                aria-hidden="true"
              /><span>Earlier messages summarized to save context</span></summary
            >
            <div class="summary-text markdown"><Markdown text={item.text} /></div>
          </details>
        {:else if watchReport(item)}{@const report = watchReport(item)!}<WatchNotice {report} />
        {:else}<article
            data-item-id={item.id}
            class="message"
            class:user-message={item.role === 'user'}
            aria-label={item.role === 'user'
              ? item.sentBy
                ? `Sent by ${item.sentBy.model}`
                : 'You'
              : 'Assistant'}
          >
            {#if item.sentBy}
              <!-- Another chat's model wrote this, not the owner. -->
              <p class="sent-by">
                <Bot size={12} />Sent by {item.sentBy.model} from
                <a href={resolve('/sessions/[id]', { id: item.sentBy.chatId })}
                  >{item.sentBy.chatTitle}</a
                >
              </p>
            {/if}
            <!-- Pictures and files sit above the message, like the attachments of a post. -->
            {#if item.role === 'user' && item.attachments?.length}<Attachments
                files={item.attachments}
                align="end"
              />{/if}
            {#if editing === item.id && actions}<PromptEditor
                text={item.text}
                save={(text) => actions.again(item.id, text)}
                cancel={() => (editing = undefined)}
              />
            {:else if item.role === 'assistant' || item.text || item.result || item.status === 'interrupted'}<div
                class="message-content"
              >
                {#if item.role === 'assistant'}
                  {#if item.reasoning}
                    {@const thinking = item.status === 'streaming' && !item.text}
                    <details class="thinking">
                      <summary
                        ><ChevronRight size={14} aria-hidden="true" /><span class:pulsing={thinking}
                          >{thinking ? 'Thinking…' : 'Thought'}</span
                        ></summary
                      >
                      <div class="thinking-text">{item.reasoning}</div>
                    </details>
                  {/if}
                  {#if item.text}<div class="message-text markdown">
                      <Markdown text={item.text} item={item.id} />
                    </div>{/if}
                {:else if item.text}<UserText text={item.text} names={mentions.names} />{/if}
                {#if item.status === 'interrupted'}<small class="muted-text">Stopped</small
                  >{/if}{#if item.result}<div class="error-banner" role="alert">
                    {item.result}
                  </div>{/if}
              </div>{/if}
            {#if item.role === 'user' && actions && editing !== item.id}<PromptActions
                {item}
                {actions}
                {...versions[item.id] ? { versions: versions[item.id] } : {}}
                edit={() => (editing = item.id)}
              />{/if}
          </article>{/if}
      {/if}
    {/each}
    {#if drawn.until}<div class="timeline-later" bind:this={lower}></div>{/if}
  </div>
  <!-- Inside the scroller, so the wheel over it scrolls the chat as over any message. -->
  {#if follow && !follow.following}<div class="jump-dock">
      <button
        class="jump-button button subtle"
        aria-label={follow.unseen ? 'Latest messages, new below' : 'Latest messages'}
        onclick={() => bottom(true)}
        ><ArrowDown size={14} /> Latest messages{#if follow.unseen}<span
            class="jump-dot"
            aria-hidden="true"
          ></span>{/if}</button
      >
    </div>{/if}
</div>

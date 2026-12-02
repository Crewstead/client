<script lang="ts">
  import { ArrowDown, MessageCircleQuestion } from '@lucide/svelte';
  import type { Question } from '@crewstead/core/protocol';
  import Dropdown from './Dropdown.svelte';
  import QuestionCard from './QuestionCard.svelte';
  import type { QuestionDraft } from './question-draft.svelte.ts';
  import '@crewstead/ui/question-nudge.css';
  let {
    questions,
    draft,
    root,
    disabled = false,
    answer,
  }: {
    questions: Question[];
    /** Shared with the card in the chat, so an answer begun in one is finished in the other. */
    draft: QuestionDraft;
    /** The chat's scrolling list, where the card is. */
    root: HTMLElement;
    disabled?: boolean;
    answer: (text: string) => Promise<boolean>;
  } = $props();
  // Shown while the card in the chat is out of sight (the owner read further up).
  let away = $state(false);
  let open = $state(false);
  const card = () => root.querySelector<HTMLElement>('.tool-row > .question-card');
  $effect(() => {
    void questions;
    let watcher: IntersectionObserver | undefined;
    // The card is drawn in the same update as this reminder; it is looked for once it is there.
    const frame = requestAnimationFrame(() => {
      const target = card();
      if (!target) return;
      // The bottom 40px fade under the prompt box's tabs.
      watcher = new IntersectionObserver(
        ([entry]) => {
          away = !entry?.isIntersecting;
          if (!away) open = false;
        },
        { root, rootMargin: '0px 0px -40px 0px' },
      );
      watcher.observe(target);
    });
    return () => {
      cancelAnimationFrame(frame);
      watcher?.disconnect();
    };
  });
  // The card ends the chat: to the bottom, where the chat follows new messages again; a card taller
  // than the view from its start.
  function show() {
    open = false;
    const target = card();
    if (target && target.offsetHeight > root.clientHeight - 40)
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    else root.scrollTo({ top: root.scrollHeight, behavior: 'smooth' });
  }
</script>

<!-- Stays at the top of the chat while the model's questions wait at its end. -->
<div class="question-nudge">
  {#if away}<div class="question-nudge-pill">
      <Dropdown
        class="question-nudge-drop"
        triggerClass="question-nudge-face"
        panelClass="question-nudge-panel"
        role="dialog"
        panelLabel="Questions for you"
        label={questions.map((question) => question.question).join(' ')}
        bind:open
        trigger={face}
      >
        <QuestionCard {questions} open paged {draft} {disabled} {answer} />
      </Dropdown>
      <button
        class="question-nudge-go"
        aria-label="Show in chat"
        title="Show in chat"
        onclick={show}><ArrowDown size={14} /></button
      >
    </div>{/if}
</div>

{#snippet face()}<MessageCircleQuestion size={15} aria-hidden="true" /><span
    class="question-nudge-text">{questions[draft.at]?.question}</span
  >{#if questions.length > 1}<span class="question-nudge-more"
      >{draft.at + 1}/{questions.length}</span
    >{/if}{/snippet}

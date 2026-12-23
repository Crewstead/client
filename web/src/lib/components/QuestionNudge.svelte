<script lang="ts">
  import { underModal } from '#lib/close-outside.ts';
  import { tick } from 'svelte';
  import { ArrowDown, MessageCircleQuestion } from '@lucide/svelte';
  import type { Question } from '@crewstead/core/protocol';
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
  let box = $state<HTMLElement>();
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

  // The pill grows into the card and back, from the size it has to the size it will have (measured
  // with what it will show: the question may have changed meanwhile). While it shrinks, the card
  // fades out of the way, so the pill's own line is measured as it will be. The line's type and room
  // change with it (the card's are larger), eased from what they were to what they will be.
  let growing: Animation | undefined;
  let easing: Animation[] = [];
  let closing = $state(false);
  const motion = { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
  const eased = [
    ['.question-nudge-text', ['fontSize', 'fontWeight']],
    ['.question-nudge-face', ['paddingTop', 'paddingBottom', 'paddingLeft']],
  ] as const;
  const looks = () =>
    eased.map(([selector, properties]) => {
      const node = box?.querySelector(selector);
      const style = node && (getComputedStyle(node) as unknown as Record<string, string>);
      return { node, look: Object.fromEntries(properties.map((name) => [name, style?.[name]])) };
    });
  async function toggle(next = !open) {
    if (!box || next === open) return;
    const from = box.getBoundingClientRect();
    const before = looks();
    growing?.cancel();
    for (const each of easing) each.cancel();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    open = next;
    closing = !next && !still;
    await tick();
    if (!box || still) return;
    const to = box.getBoundingClientRect();
    const after = looks();
    easing = before.flatMap(({ node, look }, index) =>
      node ? [node.animate([look, after[index]!.look], motion)] : [],
    );
    const resizing = (growing = box.animate(
      [
        { width: `${from.width}px`, height: `${from.height}px` },
        { width: `${to.width}px`, height: `${to.height}px` },
      ],
      motion,
    ));
    if (next) return;
    await resizing.finished.catch(() => {});
    // Not when opened again meanwhile.
    if (growing === resizing) closing = false;
  }
  const answered = (index: number) => !!draft.picked[index]?.length || !!draft.own[index]?.trim();
  // The card ends the chat: to the bottom, where the chat follows new messages again; a card taller
  // than the view from its start.
  function show() {
    growing?.cancel();
    for (const each of easing) each.cancel();
    open = closing = false;
    const target = card();
    if (target && target.offsetHeight > root.clientHeight - 40)
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    else root.scrollTo({ top: root.scrollHeight, behavior: 'smooth' });
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    if (underModal(box)) return;
    if (open && event.target instanceof Node && !box?.contains(event.target)) void toggle(false);
  }}
  onkeydown={(event) => {
    if (open && event.key === 'Escape' && !underModal(box)) void toggle(false);
  }}
/>
<!-- Stays at the top of the chat while the model's questions wait at its end. -->
<div class="question-nudge">
  {#if away}<div
      class="question-nudge-pill"
      class:open
      class:closing
      bind:this={box}
      role={open ? 'dialog' : undefined}
      aria-label={open ? 'Questions for you' : undefined}
    >
      <div class="question-nudge-head">
        <button
          class="question-nudge-face"
          aria-expanded={open}
          title={open ? undefined : questions[draft.at]?.question}
          onclick={() => void toggle()}
          ><MessageCircleQuestion size={15} aria-hidden="true" /><span class="question-nudge-text"
            >{questions[draft.at]?.question}</span
          >{#if questions.length > 1}<span class="question-nudge-more" aria-hidden={open}
              >{draft.at + 1}/{questions.length}</span
            >{/if}</button
        >
        <!-- Folded away (not removed) while grown, so it comes back with the pill's shrinking. -->
        <button
          class="question-nudge-go"
          aria-label="Show in chat"
          title="Show in chat"
          inert={open}
          onclick={show}><ArrowDown size={14} /></button
        >
      </div>
      {#if open || closing}<div class="question-nudge-card" inert={closing}>
          <!-- Grown: a bar of the questions instead of the count, each part going to its question. -->
          {#if questions.length > 1}<div class="question-nudge-steps">
              {#each questions as question, index (question.question)}<button
                  class="question-nudge-step"
                  class:done={answered(index)}
                  aria-current={index === draft.at ? 'step' : undefined}
                  aria-label={`Question ${index + 1} of ${questions.length}: ${question.question}`}
                  onclick={() => (draft.at = index)}
                ></button>{/each}
            </div>{/if}
          <div class="question-nudge-body">
            <QuestionCard {questions} open paged {draft} {disabled} {answer} />
          </div>
        </div>{/if}
    </div>{/if}
</div>

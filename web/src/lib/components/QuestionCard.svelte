<script lang="ts">
  import { Check, ChevronLeft, ChevronRight, MessageCircleQuestion, PenLine } from '@lucide/svelte';
  import { answersText, type Question } from '@crewstead/core/protocol';
  import { QuestionDraft } from './question-draft.svelte.ts';
  import '@crewstead/ui/questions.css';
  let {
    questions,
    open,
    disabled = false,
    draft = new QuestionDraft(),
    paged = false,
    answer,
  }: {
    questions: Question[];
    /** The chat's latest item and nothing runs: the owner can answer here. */
    open: boolean;
    /** Nothing can be sent right now (not connected, sending). */
    disabled?: boolean;
    /** Picks shared with another card for the same questions. */
    draft?: QuestionDraft;
    /** One question at a time, with a way between them (the card opened from the top of the chat). */
    paged?: boolean;
    answer: (text: string) => Promise<boolean>;
  } = $props();
  // One question with one choice is answered by a click; otherwise the answers go with Send.
  const quick = $derived(questions.length === 1 && !questions[0]!.multiple);
  const answers = $derived(
    questions.map((_, index) =>
      [...(draft.picked[index] ?? []), (draft.own[index] ?? '').trim()].filter(Boolean),
    ),
  );
  const ready = $derived(answers.every((chosen) => chosen.length > 0));
  const last = $derived(questions.length - 1);
  const pager = $derived(paged && questions.length > 1);
  async function send(chosen = answers) {
    if (draft.busy || disabled || !chosen.every((entry) => entry.length)) return;
    draft.busy = true;
    await answer(answersText(questions, chosen));
    draft.busy = false;
  }
  function pick(index: number, label: string) {
    const question = questions[index]!;
    if (quick) return void send([[label]]);
    const current = draft.picked[index] ?? [];
    draft.picked[index] = question.multiple
      ? current.includes(label)
        ? current.filter((entry) => entry !== label)
        : [...current, label]
      : [label];
    // A single choice is one answer: an option or the owner's own words.
    if (!question.multiple) draft.own[index] = '';
    // One choice made, on to the next question.
    if (pager && !question.multiple && index < last) draft.at = index + 1;
  }
  function write(index: number, text: string) {
    draft.own[index] = text;
    if (text.trim() && !questions[index]!.multiple) draft.picked[index] = [];
  }
</script>

{#if open}<article class="question-card" aria-label="Questions for you">
    {#each questions as question, index (question.question)}
      {#if !pager || index === draft.at}<fieldset
          class="question"
          disabled={disabled || draft.busy}
        >
          <legend>{question.question}</legend>
          <div class="question-options">
            {#each question.options as option (option.label)}
              {@const chosen = draft.picked[index]?.includes(option.label) ?? false}
              <button
                type="button"
                class="question-option"
                class:multiple={question.multiple}
                aria-pressed={chosen}
                onclick={() => pick(index, option.label)}
              >
                <span class="question-mark" aria-hidden="true"
                  >{#if chosen}<Check size={11} strokeWidth={3} />{/if}</span
                >
                <span class="question-text"
                  ><span>{option.label}</span>{#if option.description}<small
                      >{option.description}</small
                    >{/if}</span
                >
              </button>
            {/each}
            <label class="question-own"
              ><PenLine size={13} aria-hidden="true" /><input
                aria-label={`Your own answer: ${question.question}`}
                placeholder="Something else"
                value={draft.own[index] ?? ''}
                oninput={(event) => write(index, event.currentTarget.value)}
                onkeydown={(event) => {
                  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
                  event.preventDefault();
                  if (pager && index < last) draft.at = index + 1;
                  else void send();
                }}
              /></label
            >
          </div>
        </fieldset>{/if}
    {/each}
    {#if pager}<footer class="question-pager">
        <button
          class="icon-button"
          aria-label="Previous question"
          disabled={draft.at === 0}
          onclick={() => draft.at--}><ChevronLeft size={16} /></button
        ><span>{draft.at + 1} of {questions.length}</span><button
          class="icon-button"
          aria-label="Next question"
          disabled={draft.at === last}
          onclick={() => draft.at++}><ChevronRight size={16} /></button
        >
        <button
          class="button primary small"
          disabled={!ready || draft.busy || disabled}
          onclick={() => void send()}>Send</button
        >
      </footer>
    {:else if !quick || ready}<footer>
        <button
          class="button primary small"
          disabled={!ready || draft.busy || disabled}
          onclick={() => void send()}>Send</button
        >
      </footer>{/if}
  </article>{:else}<p class="question-asked">
    <MessageCircleQuestion size={14} /><span
      >{questions.map((question) => question.question).join(' ')}</span
    >
  </p>{/if}

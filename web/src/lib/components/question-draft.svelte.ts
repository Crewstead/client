/**
 * What the owner has picked or written for the model's open questions so far. The card in the chat and
 * the one opened from the reminder at the top share it, so either can finish the answer.
 */
export class QuestionDraft {
  /** The options picked, per question. */
  picked = $state<string[][]>([]);
  /** The owner's own words, per question. */
  own = $state<string[]>([]);
  /** The question shown where they come one at a time (the reminder's card). */
  at = $state(0);
  /** The answer is being sent. */
  busy = $state(false);
}

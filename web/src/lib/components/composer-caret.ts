/**
 * Keeps the caret in the prompt box across a send that replaces the box: the first message of a new
 * chat opens the chat's own page, whose box is a new one. The box that sends while it has the caret
 * marks it here; the next box to appear (or the same one, when it stays) takes it.
 */
let pending = false;

/** The box sending now has the caret, or its send button does. */
export function keepCaret(input: HTMLTextAreaElement | undefined) {
  const area = input?.form ?? input;
  pending = !!area && area.contains(document.activeElement);
}

/** Gives the caret to this box when a send left it nowhere; true when it did. */
export function takeCaret(input: HTMLTextAreaElement | undefined) {
  if (!pending || !input?.isConnected) return false;
  pending = false;
  const free = !document.activeElement || document.activeElement === document.body;
  if (free) input.focus();
  return free;
}

/**
 * Words said into the box at the caret while voice input runs: each update replaces the words put
 * in before, spaced from the text around them.
 */
export class Dictation {
  private before: string;
  private after: string;
  constructor(text: string, at: number) {
    this.before = text.slice(0, at);
    this.after = text.slice(at);
  }
  /** The box's text with `words` in place; the caret goes after them. */
  put(words: string, input: HTMLTextAreaElement | undefined) {
    const lead = words && this.before && !/\s$/.test(this.before) ? ' ' : '';
    const tail = words && this.after && !/^\s/.test(this.after) ? ' ' : '';
    const said = this.before + lead + words;
    queueMicrotask(() => input?.setSelectionRange(said.length, said.length));
    return said + tail + this.after;
  }
}

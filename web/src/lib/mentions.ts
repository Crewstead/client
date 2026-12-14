/** The "@name" being typed just before the caret: where its "@" is and what follows it so far. */
export function mentionAt(text: string, caret: number) {
  const match = /(?:^|[\s(["'])@([a-z0-9-]*)$/.exec(text.slice(0, caret));
  if (!match) return undefined;
  const query = match[1]!;
  return { start: caret - query.length - 1, query };
}

/** Replaces the mention being typed with "@name ", returning the new text and caret. */
export function insertMention(text: string, at: { start: number }, caret: number, name: string) {
  const inserted = `@${name} `;
  const rest = text.slice(caret).replace(/^[a-z0-9-]*\s?/, '');
  return { text: text.slice(0, at.start) + inserted + rest, caret: at.start + inserted.length };
}

export const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * The text as HTML with each "@name" that names one of `names` (a skill…) marked, read the way the
 * hub reads mentions (core `mentionedSkills`); anything else stays plain text.
 */
export function markMentions(text: string, names: ReadonlySet<string>) {
  let html = '';
  let last = 0;
  for (const match of text.matchAll(
    /(^|[\s(["'])@([a-z0-9][a-z0-9-]{0,63})(?=$|[\s.,!?:;)\]"'])/g,
  )) {
    if (!names.has(match[2]!)) continue;
    const start = match.index + match[1]!.length;
    const end = start + match[2]!.length + 1;
    html += `${escape(text.slice(last, start))}<mark class="mention">${escape(text.slice(start, end))}</mark>`;
    last = end;
  }
  return html + escape(text.slice(last));
}

/**
 * Action: shows marked HTML (`markMentions`) in an element. Not `{@html}`, whose surrounding line
 * breaks in the template would show in pre-wrapped text.
 */
export function marked(node: HTMLElement, html: string) {
  node.innerHTML = html;
  return { update: (next: string) => void (node.innerHTML = next) };
}

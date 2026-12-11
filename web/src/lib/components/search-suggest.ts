import { SEARCH_FILTERS } from '@crewstead/core/protocol';

/** A suggestion under the search field: what it shows, and the search once it is picked. */
export interface Suggestion {
  key: string;
  /** The filter as written (`in:`, `has:link`), or a chat's name. */
  label: string;
  hint?: string;
  /** A chat to search in, rather than a filter. */
  chat?: boolean;
  /** The search with the suggestion in place of what was being typed. */
  text: string;
}

const quote = (value: string) => (/\s/.test(value) ? `"${value.replaceAll('"', '')}"` : value);
const MAX = 6;

/**
 * What can follow the word being typed at the end of a search (Slack and Discord show the same):
 * the filters, a filter's values, or for `in:` the chats, the open one first.
 */
export function suggest(
  text: string,
  chats: { id: string; title: string }[],
  open?: string,
): Suggestion[] {
  const word = /(?:^|\s)([a-z]+:"[^"]*|\S*)$/i.exec(text)?.[1] ?? '';
  const before = text.slice(0, text.length - word.length);
  const put = (value: string) => `${before}${value}`;
  const colon = word.indexOf(':');
  if (colon < 0) {
    // Filters show while the search is empty, or while what is typed starts one.
    if (word && !SEARCH_FILTERS.some((filter) => filter.key.startsWith(word.toLowerCase())))
      return [];
    if (!word && text.trim()) return [];
    const here = open ? chats.find((chat) => chat.id === open) : undefined;
    return [
      ...(here && !word
        ? [
            {
              key: 'here',
              label: 'in:',
              hint: `this chat · ${here.title}`,
              text: put(`in:${quote(here.title)} `),
            },
          ]
        : []),
      ...SEARCH_FILTERS.filter((filter) => filter.key.startsWith(word.toLowerCase())).map(
        (filter) => ({
          key: filter.key,
          label: `${filter.key}:`,
          hint: filter.hint,
          text: put(`${filter.key}:`),
        }),
      ),
    ];
  }
  const key = word.slice(0, colon).toLowerCase();
  const typed = word
    .slice(colon + 1)
    .replace(/^"/, '')
    .toLowerCase();
  if (key === 'in')
    return [...chats]
      .sort((a, b) => Number(b.id === open) - Number(a.id === open))
      .filter((chat) => chat.title.toLowerCase().includes(typed))
      .slice(0, MAX)
      .map((chat) => ({
        key: `in:${chat.id}`,
        label: chat.title,
        chat: true,
        text: put(`in:${quote(chat.title)} `),
      }));
  const filter = SEARCH_FILTERS.find((entry) => entry.key === key);
  if (!filter) return [];
  return (filter.values as readonly string[])
    .filter((value) => value.startsWith(typed) && value !== typed)
    .map((value) => ({
      key: `${key}:${value}`,
      label: `${key}:${value}`,
      text: put(`${key}:${value} `),
    }));
}

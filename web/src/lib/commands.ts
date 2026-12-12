/**
 * Slash commands for the prompt box. A command with `run` acts in the app; one without is sent as
 * the message itself for the hub to handle (e.g. /compact). Other text starting with "/" is a message.
 */
export interface Command {
  name: string;
  /** What it does, when the name does not say. */
  hint?: string;
  /** Shown after the name, e.g. "<name>"; the command then needs that text. */
  args?: string;
  /** May return a line to show under the box, e.g. what it set. */
  run?: (argument: string) => void | string | Promise<void | string>;
}

/** The command a message invokes, with what follows its name. */
export function matchCommand(text: string, commands: readonly Command[]) {
  const found = /^\/([a-z-]+)(?:\s+([\s\S]*))?$/.exec(text.trim());
  const command = found && commands.find((entry) => entry.name === found[1]);
  return command ? { command, argument: (found[2] ?? '').trim() } : undefined;
}

/** Commands to suggest while the name is still being typed ("/", "/re"). */
export function suggestCommands(text: string, commands: readonly Command[]) {
  const typed = /^\/([a-z-]*)$/.exec(text)?.[1];
  if (typed === undefined) return [];
  return commands.filter((command) => command.name.startsWith(typed));
}

/** A chat's commands: the hub's own, and those the chat page runs. */
export function chatCommands(page: {
  stats: () => void;
  rename: (title: string) => Promise<void>;
  newChat: () => Promise<void>;
  /** Sets the size at which the chat's model has chats summarized; null for the usual. */
  autocompact: (tokens: number | null) => Promise<{ label: string }>;
}): Command[] {
  return [
    { name: 'compact', hint: 'Summarize earlier messages to free up the model’s context' },
    { name: 'continue', hint: 'Carry on where the last reply stopped' },
    { name: 'stats', run: page.stats },
    { name: 'rename', args: '<name>', run: (title) => page.rename(title.slice(0, 100)) },
    { name: 'new', run: page.newChat },
    {
      name: 'autocompact',
      args: '<tokens>',
      hint: 'Summarize chats with this model at this size, e.g. 400K; off for the usual',
      run: (size) => {
        const tokens = readTokens(size);
        if (tokens === undefined) throw new Error('Write a size like 400K or 1M, or off.');
        return page
          .autocompact(tokens)
          .then(({ label }) =>
            tokens
              ? `${label} summarizes chats at ${tokens.toLocaleString()} tokens`
              : `${label} summarizes chats near its limit`,
          );
      },
    },
  ];
}

/** "400K", "1.5M", "300000" in tokens; "off" is null; anything else undefined. */
export function readTokens(size: string): number | null | undefined {
  if (/^(off|default)$/i.test(size)) return null;
  const found = /^(\d+(?:\.\d+)?)\s*([km]?)$/i.exec(size.replaceAll(/[\s_,]/g, ''));
  if (!found) return undefined;
  const unit = { '': 1, k: 1_000, m: 1_000_000 }[found[2]!.toLowerCase() as '' | 'k' | 'm'];
  return Math.round(Number(found[1]) * unit);
}

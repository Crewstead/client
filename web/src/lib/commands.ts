/** A value a command takes, offered once the command is chosen, as Discord offers an option. */
export interface CommandOption {
  name: string;
  hint: string;
  /** Added to the command at once; it cannot run without it. */
  required?: boolean;
  /** The values to choose from; without them the option is typed text. */
  choices?: () => { name: string; current: boolean }[];
}

/**
 * Slash commands for the prompt box. A command with `run` acts in the app; one without is sent as
 * the message itself for the hub to handle (e.g. /continue). Other text starting with "/" is a message.
 */
export interface Command {
  name: string;
  /** What it does, when the name does not say. */
  hint?: string;
  options?: CommandOption[];
  /**
   * Gets the options' values by name. Returns false, or fails, when it could not be done: the command
   * then stays in the box. A string is sent as the message, e.g. "/compact" once its model is set.
   */
  run?: (
    values: Record<string, string>,
  ) => void | boolean | string | Promise<void | boolean | string>;
}

/** A row of the command menu: a command, an option or one of an option's choices. */
export interface MenuItem {
  name: string;
  hint?: string;
  /** The required options, shown after a command's name, e.g. "<name>". */
  args?: string;
  /** The current choice, shown at a command's end. */
  value?: string;
  /** A choice, shown as its own name with a check when `current`. */
  label?: string;
  current?: boolean;
}

/** The required options a command still needs, e.g. "<name>". */
export const required = (command: Command) =>
  (command.options ?? []).filter((option) => option.required);

/** The command a typed message invokes; what follows its name is the value of its first option. */
export function matchCommand(text: string, commands: readonly Command[]) {
  const found = /^\/([a-z-]+)(?:\s+([\s\S]*))?$/.exec(text.trim());
  const command = found && commands.find((entry) => entry.name === found[1]);
  if (!command) return undefined;
  const typed = (found![2] ?? '').trim();
  const first = command.options?.[0];
  return { command, values: first && typed ? { [first.name]: typed } : {} };
}

/** Commands to suggest while the name is still being typed ("/", "/re"), with their current choice. */
export function suggestCommands(text: string, commands: readonly Command[]) {
  const typed = /^\/([a-z-]*)$/.exec(text)?.[1];
  if (typed === undefined) return [];
  return commands
    .filter((command) => command.name.startsWith(typed))
    .map((command): Command & MenuItem => {
      const args = required(command).map((option) => `<${option.name}>`);
      const value = command.options
        ?.find((option) => option.choices)
        ?.choices?.()
        .find((choice) => choice.current)?.name;
      return {
        ...command,
        ...(args.length ? { args: args.join(' ') } : {}),
        ...(value ? { value } : {}),
      };
    });
}

/** A command as a message, with its options shown after it: "/compact model: Sonnet". */
export const formatCommand = (name: string, values: Record<string, string>) =>
  [`/${name}`, ...Object.entries(values).map(([key, value]) => `${key}: ${value}`)].join(' ');

/** A sent message that is a command with options (`formatCommand`), to show as one; else undefined. */
export function readCommand(text: string) {
  const found = /^\/([a-z-]+)((?: [a-z-]+: [^\n]+?)*)$/.exec(text.trim());
  if (!found) return undefined;
  const parts = found[2]!.split(/ ([a-z-]+): /).slice(1);
  const values: [string, string][] = [];
  for (let index = 0; index < parts.length; index += 2)
    values.push([parts[index]!, parts[index + 1]!]);
  return { name: found[1]!, values };
}

/** Runs a command that acts in the app: what it returned (false when it failed), or what it lacks. */
export async function runCommand(command: Command, values: Record<string, string>) {
  const missing = required(command).find((option) => !values[option.name]);
  if (missing) return { failure: `Add ${missing.name} after /${command.name}.` };
  try {
    return { done: await command.run?.(values) };
  } catch {
    return { done: false as const };
  }
}

/** A chat's commands: the hub's own, and those the chat page runs. */
export function chatCommands(page: {
  stats: () => void;
  rename: (title: string) => Promise<void>;
  newChat: () => Promise<void>;
  /** Sets the size at which the chat's model has chats summarized; null for the usual. */
  autocompact: (tokens: number | null) => Promise<unknown>;
  /** The models that may summarize the chat, the one doing it marked. */
  summarizers: () => { name: string; current: boolean }[];
  /** Has the model by this name summarize the chat; false when there is none. */
  summarizeWith: (name: string) => Promise<boolean>;
}): Command[] {
  return [
    {
      name: 'compact',
      hint: 'Summarize earlier messages to free up the model’s context',
      options: [
        { name: 'model', hint: 'The model that writes the summary', choices: page.summarizers },
      ],
      // Sent as the message itself for the hub, naming the model that writes the summary.
      run: async ({ model }) => {
        if (model && !(await page.summarizeWith(model))) return false;
        const writer = model ?? page.summarizers().find((choice) => choice.current)?.name;
        return formatCommand('compact', writer ? { model: writer } : {});
      },
    },
    { name: 'continue', hint: 'Carry on where the last reply stopped' },
    { name: 'stats', run: page.stats },
    {
      name: 'rename',
      options: [{ name: 'name', hint: 'The chat’s new name', required: true }],
      run: ({ name }) => page.rename(name!.slice(0, 100)),
    },
    { name: 'new', run: page.newChat },
    {
      name: 'autocompact',
      hint: 'Summarize chats with this model at a size',
      options: [{ name: 'tokens', hint: 'The size, e.g. 400K; off for the usual', required: true }],
      run: ({ tokens: size }) => {
        const tokens = readTokens(size!);
        if (tokens === undefined) return false;
        return page.autocompact(tokens).then(() => true);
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

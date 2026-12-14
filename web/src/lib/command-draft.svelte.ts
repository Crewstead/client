import type { Command, CommandOption, MenuItem } from './commands.ts';

/**
 * A slash command chosen in the prompt box and the options given to it so far, as Discord builds
 * one: the required options are there at once; the others are offered in the menu and added when
 * picked. An option with choices offers them while it is being filled in; any other takes text.
 */
export class CommandDraft {
  fields = $state<{ option: CommandOption; value: string }[]>([]);
  /** Text typed after the fields, which narrows the options offered. */
  typed = $state('');
  /** The field being filled in; -1 for the text after the fields. */
  focus = $state(-1);

  constructor(readonly command: Command) {
    this.fields = (command.options ?? [])
      .filter((option) => option.required)
      .map((option) => ({ option, value: '' }));
    this.focus = this.fields.length ? 0 : -1;
  }

  /** What the menu offers now, and the option whose choices those are. */
  get menu(): { items: MenuItem[]; option?: CommandOption } {
    const field = this.fields[this.focus];
    if (field) {
      const typed = field.value.trim().toLowerCase();
      const choices = field.option.choices?.() ?? [];
      // A finished choice shows them all again, so another can be picked.
      const exact = choices.some((choice) => choice.name.toLowerCase() === typed);
      const items = choices
        .filter((choice) => exact || choice.name.toLowerCase().startsWith(typed))
        .map((choice) => ({ name: choice.name, label: choice.name, current: choice.current }));
      return items.length ? { items, option: field.option } : { items: [] };
    }
    const used = this.fields.map((entry) => entry.option.name);
    const typed = this.typed.trim().toLowerCase();
    return {
      items: (this.command.options ?? [])
        .filter((option) => !used.includes(option.name) && option.name.startsWith(typed))
        .map((option) => ({ name: option.name, hint: option.hint })),
    };
  }

  /** Takes a menu row: a choice fills the field; an option is added and filled in next. */
  pick(item: MenuItem) {
    const field = this.fields[this.focus];
    if (field) {
      field.value = item.name;
      const next = this.fields.findIndex((entry) => !entry.value.trim());
      this.focus = next;
      return;
    }
    const option = this.command.options?.find((entry) => entry.name === item.name);
    if (!option) return;
    this.fields.push({ option, value: '' });
    this.typed = '';
    this.focus = this.fields.length - 1;
  }

  /** Takes a field away; a required one stays. False when there is none to take. */
  remove(index: number) {
    const field = this.fields[index];
    if (!field || field.option.required) return false;
    this.fields.splice(index, 1);
    this.focus = index - 1 < 0 ? (this.fields.length ? 0 : -1) : index - 1;
    return true;
  }

  /** The first required field still empty. */
  get missing() {
    return this.fields.findIndex((field) => field.option.required && !field.value.trim());
  }

  get values() {
    return Object.fromEntries(this.fields.map((field) => [field.option.name, field.value.trim()]));
  }
}

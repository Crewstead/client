<script lang="ts">
  import { Check, ChevronRight } from '@lucide/svelte';
  import type { MenuItem } from '#lib/commands.ts';
  import '@crewstead/ui/commands.css';
  let {
    id,
    commands,
    active = $bindable(),
    choose,
    prefix = '/',
    header,
  }: {
    id: string;
    commands: MenuItem[];
    /** "/" for commands, "@" for mentions, "" for a command's options. */
    prefix?: string;
    active: number;
    choose: (command: MenuItem) => void;
    /** The option whose choices these are. */
    header?: { name: string; hint: string } | undefined;
  } = $props();
  let list = $state<HTMLUListElement>();
  // The chosen row stays in view as the arrow keys move past the list's edge.
  $effect(() => {
    if (active < 0) return;
    list?.querySelector(`#${CSS.escape(`${id}-${active}`)}`)?.scrollIntoView({ block: 'nearest' });
  });
</script>

<!-- Suggestions while a command is typed; the prompt keeps focus and the arrow keys move here.
     An option's name ends its choices, next to the box, so it stays in view however many there are. -->
<ul
  class="command-menu"
  bind:this={list}
  {id}
  role="listbox"
  aria-label={prefix === '@' ? 'Mentions' : 'Commands'}
>
  {#each commands as command, index (command.name)}
    <li
      id={`${id}-${index}`}
      role="option"
      aria-selected={index === active}
      class:active={index === active}
      class:choice={!!command.label}
      class:valued={!!command.value}
      onpointermove={() => (active = index)}
      onpointerdown={(event) => {
        // Keep focus in the prompt while choosing with the mouse.
        event.preventDefault();
        choose(command);
      }}
    >
      {#if command.label}<span class="command-choice">{command.label}</span
        >{#if command.current}<Check size={14} />{/if}{:else}<span class="command-name"
          >{prefix}{command.name}{#if command.args}<small>{command.args}</small>{/if}</span
        >{#if command.hint}<span class="command-hint">{command.hint}</span
          >{/if}{#if command.value}<span class="command-value"
            >{command.value}<ChevronRight size={12} /></span
          >{/if}{/if}
    </li>
  {/each}
  {#if header}<li class="command-header" role="presentation">
      <span class="command-name">{header.name}</span><span class="command-hint">{header.hint}</span>
    </li>{/if}
</ul>

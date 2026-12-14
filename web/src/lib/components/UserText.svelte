<script lang="ts">
  import { readCommand } from '#lib/commands.ts';
  import { marked, markMentions } from '#lib/mentions.ts';
  import '@crewstead/ui/commands.css';
  let { text, names }: { text: string; names: ReadonlySet<string> } = $props();
  const command = $derived(readCommand(text));
</script>

<!-- A command shows as it was given in the box: its name and options. Other text shows with known
     @mentions (skills…) marked; it is escaped. -->
{#if command}<div class="message-text sent-command">
    <span class="command-chip">/{command.name}</span
    >{#each command.values as [name, value] (name)}<span class="command-field"
        ><span>{name}</span><span class="command-value-text">{value}</span></span
      >{/each}
  </div>{:else}<div class="message-text" use:marked={markMentions(text, names)}></div>{/if}

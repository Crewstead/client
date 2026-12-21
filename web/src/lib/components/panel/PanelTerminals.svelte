<script lang="ts">
  import PanelSection from './PanelSection.svelte';
  import { Square, SquareTerminal } from '@lucide/svelte';
  import { useTerminals } from '#lib/terminals/terminals.svelte.ts';
  const terminals = useTerminals();
  /** "Running", "Closed" (stopped by a signal, as closing it does), or "Exited with code 1". */
  const state = (ended: string | undefined) =>
    !ended
      ? 'Running'
      : ended.startsWith('ended by signal')
        ? 'Closed'
        : ended === 'exited with code 0'
          ? 'Exited'
          : ended.replace(/^exited/, 'Exited');
  const shells = $derived(terminals?.list.filter((entry) => entry.kind === 'shell') ?? []);
</script>

<!-- Shells opened from this chat, on its computer; and the way to open one. -->
{#if terminals && terminals.unavailable !== 'Terminals are for chats on a computer.'}
  <PanelSection
    id="terminals"
    label="Terminals"
    icon={SquareTerminal}
    count={shells.length || undefined}
    empty={!shells.length && !terminals.unavailable}
    add={terminals.typing
      ? { label: 'New terminal', run: () => terminals.open({ cols: 120, rows: 30 }) }
      : undefined}
  >
    <!-- One row each, as the subagents': its name, its state, and the state's dot. -->
    {#if shells.length}<ul class="panel-list panel-subagents">
        {#each shells as shell (shell.id)}
          <li data-working={!shell.ended || undefined}>
            <button type="button" onclick={() => terminals.show(shell.id)}
              ><span class="panel-subagent-text"
                ><span class="panel-subagent-title">{shell.label}</span><small
                  >{state(shell.ended)}</small
                ></span
              ><i class="chat-state" class:working={!shell.ended} class:done={!!shell.ended}
              ></i></button
            >{#if !shell.ended}<button
                class="icon-button panel-stop"
                aria-label={`Stop ${shell.label}`}
                title="Stop"
                onclick={() => terminals.close(shell.id)}
                ><Square size={10} fill="currentColor" /></button
              >{/if}
          </li>
        {/each}
      </ul>{/if}
    {#if !terminals.typing && terminals.unavailable}<p class="panel-empty">
        {terminals.unavailable}
      </p>{:else if !shells.length}<p class="panel-empty">None open. + opens a shell here.</p>{/if}
  </PanelSection>
{/if}

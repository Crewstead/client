<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { LoaderCircle } from '@lucide/svelte';
  import {
    CLAUDE_SIGN_IN_WARNING_DAYS,
    type ClaudeAccount,
    type MachineView,
  } from '@crewstead/core/protocol';
  import { claudeAccounts, machines } from './api.ts';
  import '@crewstead/ui/claude-sign-in-notice.css';

  const DAY = 86_400_000;
  let list = $state<MachineView[]>([]);
  let now = $state(Date.now());
  async function load() {
    try {
      list = await machines.list();
    } catch {
      // Offline for a moment: what is shown stays until the next look.
    }
    now = Date.now();
  }
  // A Claude Code account whose sign-in ended or ends within three days (as Claude Code's own terminal
  // warns), on a computer that is connected, so signing in there can start from here.
  const notices = $derived(
    list
      .filter((machine) => machine.online)
      .flatMap((machine) =>
        (machine.claudeCode?.accounts ?? []).flatMap((account) => {
          const left = account.endsAt ? Date.parse(account.endsAt) - now : Infinity;
          if (account.signedIn && left > CLAUDE_SIGN_IN_WARNING_DAYS * DAY) return [];
          const ended = !account.signedIn || left <= 0;
          return [{ machine, account, ended, days: Math.max(1, Math.ceil(left / DAY)) }];
        }),
      ),
  );
  // While a sign-in waits in a browser, it is looked at more often, so the notice goes once it is done.
  const waiting = $derived(notices.some(({ account }) => account.signingIn));
  $effect(() => {
    void load();
    const timer = setInterval(() => void load(), waiting ? 15_000 : 5 * 60_000);
    const fresh = () => document.visibilityState === 'visible' && void load();
    window.addEventListener('focus', fresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', fresh);
    };
  });
  let starting = $state('');
  // On the hub's own service the sign-in finishes in Settings, where its code is pasted.
  async function signIn(machine: MachineView, account: ClaudeAccount) {
    starting = `${machine.id}:${account.id}`;
    try {
      await claudeAccounts.login(machine.id, account.id);
      if (machine.hosted) await goto(resolve('/settings?tab=models'));
    } catch {
      await goto(resolve('/settings?tab=models'));
    }
    await load();
    starting = '';
  }
</script>

{#each notices as { machine, account, ended, days } (`${machine.id}:${account.id}`)}
  <section class="claude-sign-in-notice" aria-label="Claude Code sign-in">
    <span class="claude-sign-in-dot" aria-hidden="true"></span>
    <strong>{ended ? 'Claude Code signed out' : 'Claude Code expiring'}</strong>
    <small title={`${machine.name} · ${account.name}`}
      >{ended ? '' : `In ${days} ${days === 1 ? 'day' : 'days'} · `}{machine.name} · {account.name}</small
    >
    {#if account.signingIn || starting === `${machine.id}:${account.id}`}<span
        class="claude-sign-in-wait"
        title={machine.hosted ? 'Finish in Settings' : `Finish in the browser on ${machine.name}`}
        ><LoaderCircle size={12} class="spin" aria-hidden="true" />Waiting</span
      >{:else}<button type="button" onclick={() => void signIn(machine, account)}>Sign in</button
      >{/if}
  </section>
{/each}

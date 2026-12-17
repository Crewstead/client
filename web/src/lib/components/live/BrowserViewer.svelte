<script lang="ts">
  import { MonitorPlay, Plus } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { LiveControl, LiveEvent, LiveInput } from '@crewstead/core/protocol';
  import { request } from '#lib/api.ts';
  import {
    LiveBrowsers,
    liveId as id,
    livePath,
    liveSources,
    pageName,
    type Watchable,
  } from '#lib/live-browsers.svelte.ts';
  import { activeModules } from '#lib/modules/registry.ts';
  import { useWorkspace } from '#lib/workspace.svelte.ts';
  import LiveScreen from './LiveScreen.svelte';
  import LiveTabs from './LiveTabs.svelte';
  import LiveToolbar from './LiveToolbar.svelte';
  import '@crewstead/ui/live-browser.css';
  import '@crewstead/ui/live-zoom.css';
  const workspace = useWorkspace();
  const live = new LiveBrowsers();
  const bases = $derived(liveSources(activeModules(workspace.catalog?.modules)));
  const basesKey = $derived(bases.join());
  // New sessions show up while this page is open.
  $effect(() => {
    void basesKey;
    void live.refresh(bases);
    const timer = setInterval(() => void live.refresh(bases), 4_000);
    return () => clearInterval(timer);
  });
  // Opening from a chat shows the session it picked (?session=<id>), else that chat's (?chat=<id>).
  let chosen = $state(page.url.searchParams.get('session') ?? '');
  const wanted = $derived(page.url.searchParams.get('chat'));
  // The tab shown is kept by its id, so refreshing the list never switches it or restarts its stream.
  const selectedId = $derived.by(() => {
    if (live.sessions.some((session) => id(session) === chosen)) return chosen;
    const fallback = live.sessions.find((session) => session.chatId === wanted) ?? live.sessions[0];
    return fallback ? id(fallback) : '';
  });
  const selected = $derived(live.sessions.find((session) => id(session) === selectedId));
  const selectedBase = $derived(selected?.base ?? '');
  const selectedKey = $derived(selected?.key ?? '');
  const selectedTab = $derived(selected?.tab);
  let pages = $state<Record<string, Extract<LiveEvent, { type: 'page' }>>>({});
  const chatTitle = (session: Watchable) =>
    workspace.sessions.find((chat) => chat.id === session.chatId)?.title;
  const names = (session: Watchable) => {
    const current = pages[id(session)];
    const url = current?.url ?? session.url;
    return { title: pageName(current?.title || session.title, url), chat: chatTitle(session), url };
  };
  let error = $state('');
  let controlling = $state(false);
  /** The browser takes the whole screen (for a phone): no sidebar, no heading. */
  let full = $state(false);
  /** The desktop app shows its real tab, which takes clicks and keys itself: no control to take. */
  let direct = $state(false);
  $effect(() => {
    // Control is per session: switching tabs hands it back.
    void selectedId;
    controlling = false;
  });
  /** Inputs go one after another, so the page gets them in order. */
  let sending = Promise.resolve();
  const failed = (cause: unknown) => {
    error = cause instanceof Error ? cause.message : 'The browser did not take that.';
  };
  function send(session: Watchable, input: LiveInput) {
    sending = sending.then(() =>
      request(livePath(session, 'input'), { method: 'POST', body: JSON.stringify(input) }).then(
        () => undefined,
        failed,
      ),
    );
    // A click may open a link in a new tab, which then shows.
    if (input.type === 'click') setTimeout(() => void live.refresh(bases), 700);
  }
  /** The page's selected text goes to the clipboard, before the page gets the key that cut it. */
  function copy(session: Watchable, then?: LiveInput) {
    sending = sending.then(async () => {
      try {
        const text = await live.copy(session);
        if (text) await navigator.clipboard.writeText(text);
      } catch (cause) {
        failed(cause);
      }
    });
    if (then) send(session, then);
  }
  let toolbar = $state<LiveToolbar>();
  async function control(session: Watchable, action: LiveControl) {
    error = '';
    try {
      const opened = await live.control(session, action);
      if (action === 'close' || opened) await live.refresh(bases);
      if (opened) {
        chosen = id({ ...session, tab: opened });
        toolbar?.focusAddress();
      }
    } catch (cause) {
      failed(cause);
    }
  }
  async function go(session: Watchable, typed: string) {
    error = '';
    try {
      await live.navigate(session, typed);
    } catch (cause) {
      failed(cause);
      throw cause;
    }
  }
  // A tab the page opened while the watcher is in control (a link to a new tab) is shown at once.
  let known = new Set<string>();
  $effect(() => {
    const sessions = live.sessions;
    untrack(() => {
      const opened = sessions.find(
        (session) =>
          session.current &&
          !known.has(id(session)) &&
          session.key === selected?.key &&
          session.base === selected.base,
      );
      if (controlling && known.size && opened) chosen = id(opened);
      known = new Set(sessions.map(id));
    });
  });
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && full && (full = false)} />
<section class="live-browsers" aria-label="Live browsers">
  <header class="live-header">
    <h1><MonitorPlay size={16} /> Live browsers</h1>
    <p>Every chat’s browser session, as the model uses it.</p>
  </header>
  {#if live.sessions.length}
    <!-- One browser window: its tabs on top, then the address bar, then the page. -->
    <div class="live-window" class:full>
      <div class="live-tab-bar">
        <LiveTabs
          sessions={live.sessions}
          selected={selectedId}
          select={(next) => (chosen = next)}
          close={(session) => control(session, 'close')}
          {names}
        />
        {#if selected}<button
            class="icon-button live-new-tab"
            aria-label="New tab"
            onclick={() => control(selected, 'new_tab')}><Plus size={15} /></button
          >{/if}
      </div>
      {#if selected}
        {@const state = pages[id(selected)]}
        <LiveToolbar
          bind:this={toolbar}
          url={state?.url ?? selected.url}
          bind:controlling
          bind:full
          {direct}
          control={(action) => control(selected, action)}
          go={(typed) => go(selected, typed)}
          openChat={() => goto(resolve('/sessions/[id]', { id: selected.chatId }))}
        />
        {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
        {#key selectedId}
          <LiveScreen
            base={selectedBase}
            sessionKey={selectedKey}
            tab={selectedTab}
            onpage={(event) => (pages[selectedId] = event)}
            onclosed={() => void live.refresh(bases)}
            control={controlling}
            fill
            onembedded={(on) => (direct = on)}
            send={(input) => selected && send(selected, input)}
            copy={(then) => selected && copy(selected, then)}
          />
          {#if controlling}<p class="live-note">
              You’re in control: clicks, scrolling and typing go to the page. The model is told you
              used the browser before it acts again.
            </p>{/if}
        {/key}
      {/if}
    </div>
  {:else if live.loaded}
    <div class="live-empty">
      <MonitorPlay size={28} />
      <strong>No browser is open</strong>
      <span
        >A chat’s browser shows here while the model uses it: on your computer for a project, or on
        the server for public websites.</span
      >
      <a class="button subtle small" href={resolve('/new')}>New chat</a>
    </div>
  {/if}
</section>

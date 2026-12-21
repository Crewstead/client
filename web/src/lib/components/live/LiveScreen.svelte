<script lang="ts">
  import { Keyboard, LoaderCircle, Minus, Plus, Scan } from '@lucide/svelte';
  import type { LiveEvent, LiveInput } from '@crewstead/core/protocol';
  import LiveControl from './LiveControl.svelte';
  import { Zoom } from './zoom.svelte.ts';
  import '@crewstead/ui/live-zoom.css';
  import { apiUrl, withAccount } from '#lib/auth/connection.ts';
  import { untrack } from 'svelte';
  import { canEmbed, embedTab, watchTab } from '#lib/desktop/browser-panel.ts';
  let {
    base,
    sessionKey,
    tab,
    onpage,
    onclosed,
    control = false,
    fill = false,
    zoomable = true,
    onembedded,
    send,
    copy,
  }: {
    base: string;
    sessionKey: string;
    /** The tab to show; the session's current one when missing. */
    tab?: string | undefined;
    /** The watcher took control: their clicks, scrolling and keys go to the page. */
    control?: boolean;
    /** The app's own tab fills the space given, its page laid out at that size (full view). */
    fill?: boolean;
    /** Zoom buttons over the page; off for a preview that opens the full view instead. */
    zoomable?: boolean;
    /** Hears whether the app shows its own tab here, which takes clicks and keys directly. */
    onembedded?: (on: boolean) => void;
    send: (input: LiveInput) => void;
    /** Copies the page's selected text to the clipboard, then sends `then` (a cut's key). */
    copy?: (then?: LiveInput) => void;
    /** The session's address and title as they change. */
    onpage: (page: Extract<LiveEvent, { type: 'page' }>) => void;
    onclosed: () => void;
  } = $props();
  /** The page's viewport size, known from the first frame; frames are drawn on the canvas. */
  let frame = $state<{ width: number; height: number }>();
  let canvas = $state<HTMLCanvasElement>();
  // Each frame is decoded off screen and drawn over the last one only when ready, so nothing blinks;
  // a frame that arrives while one is decoding replaces it.
  let decoding = false;
  let waiting: { data: string | Blob; at?: number } | undefined;
  /** How far behind the browser the last drawn frame was, in milliseconds (shown on hover). */
  let behind = $state(0);
  /** Draws a JPEG, base64 (from the hub) or as it is (from the app). */
  async function draw(data: string | Blob, at?: number) {
    if (decoding) return void (waiting = { data, at });
    decoding = true;
    try {
      // The browser decodes the JPEG itself, off the main thread.
      const blob =
        typeof data === 'string'
          ? await (await fetch(`data:image/jpeg;base64,${data}`)).blob()
          : data;
      const bitmap = await createImageBitmap(blob);
      if (canvas) {
        if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
        }
        canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
        if (at) behind = Date.now() - at;
      }
      bitmap.close();
    } catch {
      // A frame that does not decode is skipped; the next one replaces it.
    } finally {
      decoding = false;
      const next = waiting;
      waiting = undefined;
      if (next) void draw(next.data, next.at);
    }
  }
  let cursor = $state<{ x: number; y: number; kind: 'click' | 'type'; seq: number }>();
  let failed = $state(false);
  // In the desktop app, a browser of this computer is the app's own. The full view lays its real tab
  // over this spot ('tab'); a preview shows pictures the app sends of it ('picture'), which keep the
  // rounded frame and take no clicks. Otherwise pictures come from the hub ('hub'). Undefined while the
  // app is asked.
  let screen = $state<HTMLDivElement>();
  // On a phone the page is small: pinch, double tap or the buttons zoom into it.
  const zoom = new Zoom(
    () => screen,
    () => control,
  );
  let via = $state<'tab' | 'picture' | 'hub' | undefined>(canEmbed() ? undefined : 'hub');
  const embedded = $derived(via === 'tab');
  $effect(() => {
    if (!screen || untrack(() => via) === 'hub') return;
    const found = (on: boolean, kind: 'tab' | 'picture') => (via = via ?? (on ? kind : 'hub'));
    if (fill) return embedTab(screen, sessionKey, tab, (on) => found(on, 'tab'));
    return watchTab(
      sessionKey,
      tab,
      screen.clientWidth,
      (data, width, height) => {
        if (frame?.width !== width || frame?.height !== height) frame = { width, height };
        void draw(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }));
      },
      (on) => found(on, 'picture'),
    );
  });
  $effect(() => {
    if (via !== undefined) onembedded?.(embedded);
  });
  $effect(() => {
    if (via !== 'hub') return;
    const source = new EventSource(
      withAccount(
        apiUrl(`${base}/${encodeURIComponent(sessionKey)}/stream${tab ? `?tab=${tab}` : ''}`),
      ),
      { withCredentials: true },
    );
    let seq = 0;
    frame = undefined;
    cursor = undefined;
    failed = false;
    source.addEventListener('live', (message) => {
      const event = JSON.parse((message as MessageEvent<string>).data) as LiveEvent;
      if (event.type === 'frame') {
        const width = event.width || 1280;
        const height = event.height || 800;
        if (frame?.width !== width || frame?.height !== height) frame = { width, height };
        void draw(event.data, event.at);
      } else if (event.type === 'cursor') cursor = { ...event, seq: ++seq };
      else if (event.type === 'page') onpage(event);
      else {
        source.close();
        onclosed();
      }
    });
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) failed = true;
    };
    return () => source.close();
  });
</script>

<!-- The page as the model sees it, with a cursor that glides to where it clicks or types. -->
<div
  bind:this={screen}
  class="live-screen"
  class:controlled={control}
  class:embedded
  class:fill={fill && embedded}
  style:aspect-ratio={fill && embedded
    ? undefined
    : frame
      ? `${frame.width} / ${frame.height}`
      : '16 / 10'}
  style:--page-ratio={frame ? frame.width / frame.height : 1.6}
  class:zoomed={zoom.zoomed}
  role="region"
  aria-label="Live view of the browser"
  data-behind={behind}
  onpointerdown={zoomable ? zoom.down : undefined}
  onpointermove={zoomable ? zoom.move : undefined}
  onpointerup={zoomable ? zoom.up : undefined}
  onpointercancel={zoomable ? zoom.up : undefined}
  onwheel={zoomable ? zoom.wheel : undefined}
>
  <div class="live-stage" style:transform={zoom.transform}>
    <canvas bind:this={canvas} class:hidden={!frame}></canvas>
    {#if !frame && !embedded}<p class="live-waiting">
        {#if failed}This browser is not available.{:else}<LoaderCircle size={18} class="spin" /> Connecting
          to the browser…{/if}
      </p>{/if}
    {#if frame && cursor}
      <span
        class="live-cursor"
        data-kind={cursor.kind}
        style:left={`${(cursor.x / frame.width) * 100}%`}
        style:top={`${(cursor.y / frame.height) * 100}%`}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"
          ><path
            d="M4 2.5 19.5 13l-6.6 1.2 3.9 7.3-2.7 1.4-3.9-7.3L5.3 20Z"
            fill="#fff"
            stroke="#111"
            stroke-width="1.4"
            stroke-linejoin="round"
          /></svg
        >
        {#key cursor.seq}<span class="live-ripple"></span>{/key}
        {#if cursor.kind === 'type'}<span class="live-typing"><Keyboard size={11} /> typing</span
          >{/if}
      </span>
    {/if}
    {#if frame && control}<LiveControl
        width={frame.width}
        height={frame.height}
        {send}
        {copy}
      />{/if}
  </div>
  {#if frame && !embedded && zoomable}<div class="live-zoom" role="group" aria-label="Zoom">
      <button class="icon-button" aria-label="Zoom out" onclick={() => zoom.zoomCentre(1 / 1.5)}
        ><Minus size={15} /></button
      >{#if zoom.zoomed}<button class="icon-button" aria-label="Fit" onclick={() => zoom.reset()}
          ><Scan size={15} /></button
        >{/if}<button class="icon-button" aria-label="Zoom in" onclick={() => zoom.zoomCentre(1.5)}
        ><Plus size={15} /></button
      >
    </div>{/if}
</div>

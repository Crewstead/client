<script lang="ts">
  let {
    url,
    go,
  }: {
    /** The tab's address now. */
    url: string;
    /** Opens what was typed; rejects when it cannot be opened. */
    go: (typed: string) => Promise<void>;
  } = $props();
  let input = $state<HTMLInputElement>();
  /** What is typed while the bar has focus; the tab's address shows otherwise. */
  let typed = $state<string>();
  /** What was sent, shown until the tab reports its new address. */
  let going = $state<string>();
  // Any new address of the tab replaces it.
  $effect.pre(() => {
    void url;
    going = undefined;
  });
  const blank = (address: string) => (address === 'about:blank' ? '' : address);
  const shown = $derived(typed ?? going ?? blank(url));
  /** Puts the cursor in the bar with its text selected, as a new tab does. */
  export function focus() {
    input?.focus();
  }
  async function submit() {
    const text = (typed ?? '').trim();
    if (!text) return;
    going = text;
    typed = undefined;
    input?.blur();
    try {
      await go(text);
    } catch {
      going = undefined;
    }
  }
</script>

<input
  bind:this={input}
  class="live-address"
  type="text"
  aria-label="Address"
  placeholder="Search or type an address"
  spellcheck="false"
  autocomplete="off"
  autocapitalize="off"
  enterkeyhint="go"
  value={shown}
  title={blank(url)}
  onfocus={(event) => {
    typed = shown;
    // Selected after the click that focused it, which would otherwise place the caret.
    const field = event.currentTarget;
    requestAnimationFrame(() => field.select());
  }}
  oninput={(event) => (typed = event.currentTarget.value)}
  onblur={() => (typed = undefined)}
  onkeydown={(event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void submit();
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      typed = undefined;
      input?.blur();
    }
  }}
/>

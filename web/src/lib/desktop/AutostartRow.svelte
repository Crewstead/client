<script lang="ts">
  import '@crewstead/ui/switch.css';
  /** The desktop app's bridge: whether it starts with the computer, or undefined where it cannot. */
  const autostart = (
    globalThis as {
      crewsteadDesktop?: { autostart?: (on?: boolean) => Promise<boolean | undefined> };
    }
  ).crewsteadDesktop?.autostart;
  let on = $state<boolean>();
  $effect(() => {
    void autostart?.().then((now) => (on = now));
  });
  async function set(next: boolean) {
    on = (await autostart?.(next)) ?? on;
  }
</script>

<!-- The same choice as the tray menu's "Start with the computer". -->
{#if on !== undefined}
  <li aria-label="Start with the computer">
    <span class="project-text">
      <span class="row-name">Start with the computer</span>
      <span class="row-status">Hidden in the tray, so chats can use this computer.</span>
    </span>
    <input
      type="checkbox"
      class="switch"
      aria-label="Start with the computer"
      checked={on}
      onchange={(event) => void set(event.currentTarget.checked)}
    />
  </li>
{/if}

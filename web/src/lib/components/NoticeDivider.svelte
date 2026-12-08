<script lang="ts">
  import { Cloud, Folder, Sparkles, WifiOff } from '@lucide/svelte';
  import type { TimelineItem } from '@crewstead/core/protocol';
  let { notice, text }: { notice: NonNullable<TimelineItem['notice']>; text: string } = $props();
</script>

<!-- Another model or another place from here on, or a reply without its computer: what, and from what. -->
<p class="summary-divider moved-divider" title={text}>
  <span
    >{#if notice.kind === 'model'}<Sparkles size={12} />Switched to {notice.to}<small
        >from {notice.from}</small
      >{:else if notice.kind === 'offline'}<WifiOff size={12} />{notice.to} offline<small
        >no tools for {notice.from}</small
      >{:else if notice.to === 'Cloud'}<Cloud size={12} />Moved to Cloud<small
        >from {notice.from}</small
      >{:else}<Folder size={12} />Moved to {notice.to}<small>from {notice.from}</small>{/if}</span
  >
</p>

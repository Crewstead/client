<script lang="ts">
  import ConnectComputer from './ConnectComputer.svelte';
  import { agyProgram } from './programs.ts';
  let { close, opened }: { close: () => void; opened?: () => void } = $props();
</script>

<ConnectComputer program={agyProgram} {close} {...opened ? { opened } : {}} />

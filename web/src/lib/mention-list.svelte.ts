import { SvelteSet } from 'svelte/reactivity';
import { activeModules, mentionsFor } from './modules/registry.ts';
import type { Mention } from './modules/types.ts';
import { useWorkspace } from './workspace.svelte.ts';

/**
 * What "@name" can mention here (skills, and whatever other modules offer), kept current as modules
 * turn on and off. Call it while a component starts.
 */
export function useMentions() {
  const workspace = useWorkspace();
  const sources = $derived(activeModules(workspace.catalog?.modules));
  const key = $derived(sources.map((module) => module.id).join());
  let list = $state<Mention[]>([]);
  const names = $derived(new SvelteSet(list.map((mention) => mention.name)));
  $effect(() => {
    void key;
    let live = true;
    void mentionsFor(sources).then((found) => live && (list = found));
    return () => void (live = false);
  });
  return {
    get list() {
      return list;
    },
    /** Their names, to mark them where they are written. */
    get names() {
      return names;
    },
  };
}

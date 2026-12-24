import { getContext, setContext } from 'svelte';
import type { Lazy } from '../modules/types.ts';

/** What a chat's text can show in place of `[kind:ref]`: a running module's view, by kind. */
export interface ChatEmbeds {
  view(kind: string): Lazy<{ ref: string; chat: string }> | undefined;
  chat: string;
}

const key = Symbol('embeds');
export const provideEmbeds = (embeds: () => ChatEmbeds | undefined) => setContext(key, embeds);
/** The chat's embeds, where a chat page provides them; elsewhere a mark stays plain text. */
export const useEmbeds = () => getContext<(() => ChatEmbeds | undefined) | undefined>(key);

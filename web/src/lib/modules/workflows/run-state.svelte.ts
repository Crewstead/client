import type { WorkflowRun } from '@crewstead/core/protocol';
import { runs } from './api.ts';

/** Each chat's latest workflow run, shared by the bar over its prompt box and its header button. */
export const runState = $state<{ runs: Record<string, WorkflowRun | null> }>({ runs: {} });

/** Reads the chat's latest run again; one read at a time per chat (not shown, so not reactive). */
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const reading = new Set<string>();
export async function watchRun(chatId: string) {
  if (reading.has(chatId)) return;
  reading.add(chatId);
  try {
    runState.runs[chatId] = await runs.latest(chatId);
  } catch {
    // Kept as it was; the next change in the chat reads it again.
  } finally {
    reading.delete(chatId);
  }
}

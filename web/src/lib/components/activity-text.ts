import type { ReplyActivity } from '@crewstead/core/protocol';
import { duration } from './duration.ts';
import { metaFor } from './tool-meta.ts';

/** This long without anything from the model, the line says so: a stalled stream shows. */
const SILENT_MS = 30_000;

const tokens = (chars: number) => {
  const count = Math.round(chars / 4);
  return count >= 1_000 ? `${(count / 1_000).toFixed(1)}k` : String(count);
};
const size = (chars: number) =>
  chars >= 1_024 ? `${(chars / 1_024).toFixed(chars >= 10_240 ? 0 : 1)} KB` : `${chars} B`;

/**
 * The live line's words for what a reply does now: waiting for the model, thinking, writing its answer
 * or a tool call, with how much (tokens estimated as four characters each) and how fast, or how long
 * nothing came. `at` is when this page got the activity; times are measured from it, by this clock.
 */
export function activityText(activity: ReplyActivity, at: number, now: number): string {
  const quiet = Math.max(0, now - at);
  const inPhase = Math.max(0, Date.parse(activity.last) - Date.parse(activity.since)) + quiet;
  if (activity.phase === 'waiting') return `waiting for the model · ${duration(inPhase)}`;
  const what =
    activity.phase === 'thinking'
      ? `thinking · ≈${tokens(activity.chars)} tokens`
      : activity.phase === 'answering'
        ? `writing · ≈${tokens(activity.chars)} tokens`
        : `${metaFor(activity.tool).title}: writing · ${size(activity.chars)}`;
  if (quiet > SILENT_MS) return `${what} · nothing new for ${duration(quiet)}`;
  const seconds = (inPhase - quiet) / 1_000;
  const speed = seconds >= 2 ? Math.round(activity.chars / 4 / seconds) : 0;
  return speed ? `${what} · ≈${speed} tok/s` : what;
}

import type { ModelUsage, Session } from '@crewstead/core/protocol';
import { kindOf } from './tool-kinds.ts';
import type { ChatFacts } from './panel/chat-facts.types.ts';

export interface ChatStats {
  messages: number;
  replies: number;
  tools: { total: number; reads: number; changes: number; commands: number; declined: number };
  approvals: { asked: number; automatic: number; reviewed: number };
  files: { count: number; added: number; removed: number };
  models: Array<{ id: string } & ModelUsage>;
  total: ModelUsage;
}

const empty = (): ModelUsage => ({
  requests: 0,
  reviews: 0,
  summaries: 0,
  input: 0,
  cached: 0,
  output: 0,
});

/** Counts for the statistics panel: the whole chat's, as the hub sums it up; none until read. */
export function chatStats(session: Session, facts: ChatFacts | undefined): ChatStats {
  const models = Object.entries(session.usage ?? {})
    .map(([id, usage]) => ({ id, ...usage }))
    .sort((a, b) => b.input + b.output - (a.input + a.output));
  const total = models.reduce((sum, model) => {
    for (const key of Object.keys(sum) as Array<keyof ModelUsage>) sum[key] += model[key];
    return sum;
  }, empty());
  const calls = Object.entries(facts?.tools ?? {});
  const of = (kinds: string[]) =>
    calls.reduce((sum, [name, n]) => sum + (kinds.includes(kindOf(name)) ? n : 0), 0);
  const files = facts?.changes ?? [];
  return {
    messages: facts?.messages ?? 0,
    replies: facts?.replies ?? 0,
    tools: {
      total: calls.reduce((sum, [, n]) => sum + n, 0),
      reads: of(['read']),
      changes: of(['change', 'note']),
      commands: of(['command']),
      declined: facts?.declined ?? 0,
    },
    approvals: {
      asked: facts?.asked ?? 0,
      automatic: facts?.automatic ?? 0,
      reviewed: facts?.reviewed ?? 0,
    },
    files: {
      count: files.length,
      added: files.reduce((sum, file) => sum + file.added, 0),
      removed: files.reduce((sum, file) => sum + file.removed, 0),
    },
    models,
    total,
  };
}

/** 1234 → "1.2k", 1234567 → "1.23M". */
export function compact(n: number) {
  if (n < 1_000) return String(n);
  if (n < 1_000_000) return `${(n / 1_000).toFixed(n < 10_000 ? 1 : 0)}k`;
  return `${(n / 1_000_000).toFixed(2)}M`;
}

/** "1 read", "2 reads". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A share as a whole percent, with "<1%" for anything small but not nothing. */
export const percent = (part: number, whole: number) => {
  const value = Math.round((part / whole) * 100);
  return value || !part ? `${value}%` : '<1%';
};

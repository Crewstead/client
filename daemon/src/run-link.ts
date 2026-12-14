import { randomUUID } from 'node:crypto';
import { runAgy } from '@crewstead/core/adapter-antigravity';
import { localClaude } from '@crewstead/core/adapter-claude-code';
import {
  DEFAULT_CLAUDE_ACCOUNT,
  type MachineChunk,
  type MachineCommand,
  type MachineReport,
  type PlanLimits,
} from '@crewstead/core/protocol';
import { agyAccountEnvironment, agyAccountFor, agyAccountLimits } from './agy-accounts.ts';
import { runClaude, type ToolAnswer } from './claude.ts';
import { accountEnvironment, accountFor } from './claude-accounts.ts';
import type { LinkOptions } from './link.ts';

/** A reply in progress, and the tool calls it is waiting on (by call id). */
export interface ActiveRun {
  controller: AbortController;
  waiting: Map<string, (answer: ToolAnswer) => void>;
  /** An approval check, which may run beside the reply it checks. */
  review: boolean;
}

const FLUSH_MS = 100;

/**
 * A few replies at once (a chat may prompt another while its own reply waits on that tool call), each
 * its own Claude Code process, plus as many approval checks beside them.
 */
export const MAX_REPLIES = 8;
export function busy(
  runs: Map<string, ActiveRun>,
  command: Extract<MachineCommand, { type: 'run' }>,
) {
  const active = [...runs.values()].filter((run) => run.review === !!command.review);
  return active.length >= MAX_REPLIES;
}

/**
 * Runs one reply, sending output in small batches so the hub sees it while it is written. A hub tool
 * call is sent with `paused`; the model waits until the hub answers with a `tool_result` command.
 */
export async function execute(
  options: LinkOptions,
  run: Extract<MachineCommand, { type: 'run' }>,
  report: (body: MachineReport) => Promise<unknown>,
  active: ActiveRun,
  /** Tells the hub the account's usage limits (older hubs ignore it). */
  limits: (body: { account: string; limits: PlanLimits }) => Promise<unknown>,
) {
  const signal = active.controller.signal;
  let pending: MachineChunk[] = [];
  let sending = Promise.resolve<unknown>(undefined);
  const flush = (end?: { done?: boolean; paused?: boolean; error?: string }) => {
    const chunks = pending;
    pending = [];
    sending = sending.then(() => report({ runId: run.runId, chunks, ...end }));
    return sending;
  };
  const timer = setInterval(() => pending.length && void flush(), FLUSH_MS);
  try {
    const onToolCall = (name: string, args: string) => {
      const callId = randomUUID();
      pending.push({ type: 'tool_call', callId, name, arguments: args });
      void flush({ paused: true });
      return new Promise<ToolAnswer>((resolve) => active.waiting.set(callId, resolve));
    };
    signal.addEventListener('abort', () => {
      for (const resolve of active.waiting.values()) resolve({ text: 'Stopped.', isError: true });
    });
    const emit = (chunk: MachineChunk) => pending.push(chunk);
    if (run.backend === 'antigravity') {
      if (!options.agy) throw new Error('Antigravity is not offered on this computer.');
      const agy = options.agy;
      const account = agyAccountFor(options.tools.home, run.account);
      await runAgy({
        host: localClaude(agy),
        folder: options.work,
        home: account.folder,
        run,
        emit,
        signal,
        onToolCall,
        env: agyAccountEnvironment(account),
        log: (line) => console.log(`[crewstead] ${line}`),
      });
      // `agy` says its limits only when asked: once the reply is done.
      void agyAccountLimits(agy, account).then(
        (found) => found && limits({ account: account.id, limits: found }),
      );
    } else
      await runClaude(
        options.claude,
        options.work,
        run,
        emit,
        signal,
        onToolCall,
        accountEnvironment(accountFor(options.tools.home, run.account)),
        (found) => void limits({ account: run.account ?? DEFAULT_CLAUDE_ACCOUNT, limits: found }),
      );
    clearInterval(timer);
    await flush({ done: true });
  } catch (error) {
    clearInterval(timer);
    if (signal.aborted) return;
    await flush({ error: error instanceof Error ? error.message : 'The reply failed.' });
  }
}

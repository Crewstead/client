import { hostname } from 'node:os';
import { serverEvents } from '@crewstead/core/provider-kit';
import {
  type MachineActionResult,
  type MachineCommand,
  type MachineHello,
  type MachineReport,
  type PlanLimits,
  isGitChangesAction,
  isInstructionFilesAction,
  isPlanFileAction,
} from '@crewstead/core/protocol';
import { detectClaudeCode } from './claude.ts';
import { accountStatuses, claudeAccountAction } from './claude-accounts.ts';
import { agyAccountAction, agyHello } from './agy-accounts.ts';
import { computerHello, terminalsOn } from './computer.ts';
import { readConfig, writeConfig, type MachineConfig } from './config.ts';
import { listFolders, projectAction } from './folders.ts';
import { planFiles } from './plan-files.ts';
import { gitChanges } from './git-changes.ts';
import { instructionFiles } from './instruction-files.ts';
import { browserLink, isBrowserAction } from './browser-link.ts';
import { isLocalImageAction, localImages } from './local-images.ts';
import { projectCommands, settingsTime, watchProjects } from './project-link.ts';
import { watchCommands } from './watch-link.ts';
import { loadPty, terminalLink } from './terminal-link.ts';
import { listProjects } from './projects.ts';
import { ProjectIcons, sendIcons, watchIcons } from './project-icons.ts';
import { watchClaudeAccounts } from './claude-sign-in-end.ts';
import type { ToolHost } from './tools/run.ts';
import { busy, execute, MAX_REPLIES, type ActiveRun } from './run-link.ts';

const RETRY_MAX_MS = 30_000;
/** How long an attempt may take to reach the hub before it starts over. */
const CONNECT_MS = 60_000;
/** How long closing the browser's sessions may hold up reconnecting. */
const CLOSE_MS = 10_000;
export const DAEMON_VERSION = '0.1.0';

export interface LinkOptions {
  config: MachineConfig;
  claude: string;
  /** The `agy` program (Antigravity); none: not offered. */
  agy?: string;
  work: string;
  log: (line: string) => void;
  signal: AbortSignal;
  /** Where project tools run, and whether commands can run in a sandbox here. */
  tools: ToolHost & { sandbox: boolean };
  /** The deadline to connect, shorter in tests. */
  connectMs?: number;
}

/** Thrown when the hub no longer accepts this computer's token; reconnecting cannot help. */
export class Disconnected extends Error {}

/**
 * Keeps one outbound connection to the hub: says hello, then runs the commands it streams back.
 * Reconnects with growing delays. Only one reply runs at a time on a computer, plus
 * one approval check of a tool call it waits on.
 */
export async function keepLinked(options: LinkOptions) {
  let delay = 1_000;
  while (!options.signal.aborted) {
    // Each attempt has its own signal and a deadline to connect: whatever it waits on (the hub, Claude
    // Code, the app's browser) cannot keep this computer offline for good.
    const attempt = new AbortController();
    const stop = () => attempt.abort();
    options.signal.addEventListener('abort', stop, { once: true });
    const late = setTimeout(
      () => attempt.abort(new Error('connecting took too long')),
      options.connectMs ?? CONNECT_MS,
    );
    const given = new Promise<never>((_, reject) =>
      attempt.signal.addEventListener('abort', () => reject(attempt.signal.reason as Error), {
        once: true,
      }),
    );
    try {
      await Promise.race([
        linkOnce({ ...options, signal: attempt.signal }, () => {
          clearTimeout(late);
          delay = 1_000;
        }),
        given,
      ]);
    } catch (error) {
      if (error instanceof Disconnected) throw error;
      if (options.signal.aborted) return;
      options.log(`Lost the hub connection (${error instanceof Error ? error.message : error}).`);
    } finally {
      clearTimeout(late);
      options.signal.removeEventListener('abort', stop);
      attempt.abort();
    }
    await new Promise((resolve) => setTimeout(resolve, delay));
    delay = Math.min(delay * 2, RETRY_MAX_MS);
  }
}

/** Keeps the id the hub gave this computer, so the desktop app knows which one it is. */
function rememberId(home: string, answer: { id?: unknown }) {
  const config = readConfig(home);
  if (config && typeof answer.id === 'string' && config.machineId !== answer.id)
    writeConfig(home, { ...config, machineId: answer.id });
}

async function linkOnce(options: LinkOptions, connected: () => void) {
  const { config, signal } = options;
  const headers = { Authorization: `Bearer ${config.token}` };
  const call = async (path: string, body?: unknown) => {
    const response = await fetch(`${config.hub}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? headers : { ...headers, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
    if (response.status === 401) throw new Disconnected('The hub removed this computer.');
    if (!response.ok) throw new Error(`hub answered ${response.status}`);
    return response;
  };
  const claudeHello = async () => {
    const found = await detectClaudeCode(options.claude);
    return (
      found && { ...found, accounts: await accountStatuses(options.claude, options.tools.home) }
    );
  };
  const icons = new ProjectIcons();
  let reported = new Map<string, string | undefined>();
  // Every hello goes through here: the hub answers with the projects whose icons it wants.
  const announce = async (value?: MachineHello) => {
    value ??= await hello();
    reported = new Map(value.projects.map((project) => [project.id, project.icon]));
    const answer: unknown = await (await call('/api/machine/hello', value)).json();
    void sendIcons(icons, value.projects, answer, (body) =>
      call('/api/machine/project-icon', body),
    );
    return answer as { id?: unknown };
  };
  const sendHello = () => void announce().catch(() => {});
  const pty = await loadPty();
  const hello = async (): Promise<MachineHello> => ({
    name: process.env.CREWSTEAD_HOSTED === '1' ? 'Hub' : hostname().slice(0, 80) || 'Computer',
    version: DAEMON_VERSION,
    claudeCode: await claudeHello(),
    antigravity: options.agy ? await agyHello(options.agy, options.tools.home) : null,
    projects: await icons.mark(listProjects(options.tools.home)),
    sandbox: options.tools.sandbox,
    ...(options.tools.sandboxProblem ? { sandboxProblem: options.tools.sandboxProblem } : {}),
    // Without its sandbox users, Windows keeps commands from writing outside the project only.
    sandboxKind: options.tools.windows === 'restricted' ? 'writes' : 'full',
    folders: listFolders(options.tools.home),
    browser: !!options.tools.browser,
    computer: computerHello(options.tools.home, !!options.tools.browser),
    terminals: !!pty && terminalsOn(options.tools.home),
    hosted: process.env.CREWSTEAD_HOSTED === '1',
  });
  // What the first hello reports; a later change is sent again once the watch below begins.
  const since = settingsTime(options.tools.home);
  const first = await hello();
  rememberId(options.tools.home, await announce(first));
  const stream = await call('/api/machine/link');
  connected();
  const unwatch = watchProjects(
    options.tools.home,
    () => {
      void announce()
        .then(() => options.log('Sent the updated project list to the hub.'))
        .catch(() => {});
    },
    since,
  );
  const unwatchIcons = watchIcons(
    icons,
    () => listProjects(options.tools.home),
    () => reported,
    sendHello,
  );
  const unwatchAccounts = watchClaudeAccounts(
    async () => [
      await claudeHello(),
      options.agy ? await agyHello(options.agy, options.tools.home) : null,
    ],
    sendHello,
  );
  const projects = projectCommands(
    options.tools,
    async (result) => {
      await call('/api/machine/tool-results', result).catch(() => {});
    },
    async (update) => {
      await call('/api/machine/tool-progress', update).catch(() => {});
    },
  );
  options.log(
    `Connected to ${config.hub} as ${first.name}.` +
      (first.claudeCode
        ? ` Claude Code ${first.claudeCode.version} available.`
        : ' Claude Code not found.') +
      ` ${first.projects.length} project${first.projects.length === 1 ? '' : 's'}.`,
  );
  const terminals = terminalLink(options.tools, pty, (body) =>
    call('/api/machine/terminal-events', body).then(
      () => undefined,
      () => undefined,
    ),
  );
  const watches = watchCommands(
    options.tools,
    (body) =>
      call('/api/machine/watch-events', body).then(
        () => undefined,
        () => undefined,
      ),
    terminals,
  );
  const browsers = browserLink(options.tools.browser, (body) =>
    call('/api/machine/browser-events', body).then(() => undefined),
  );
  const runs = new Map<string, ActiveRun>();
  const report = (body: MachineReport) => call('/api/machine/reports', body).catch(() => {});
  // Project changes from the hub: the new list is sent before the answer, so the hub has it.
  const act = async (command: Extract<MachineCommand, { type: 'project_action' }>) => {
    let answer: MachineActionResult;
    try {
      const { action } = command;
      if (isBrowserAction(action))
        answer = { requestId: command.requestId, ...(await browsers.answer(action)) };
      else if (isPlanFileAction(action))
        answer = { requestId: command.requestId, ...(await planFiles(options.tools.home, action)) };
      else if (isGitChangesAction(action))
        answer = {
          requestId: command.requestId,
          ...(await gitChanges(options.tools.home, action)),
        };
      else if (isInstructionFilesAction(action))
        answer = {
          requestId: command.requestId,
          ...(await instructionFiles(options.tools.home, action)),
        };
      else if (isLocalImageAction(action))
        answer = { requestId: command.requestId, ...(await localImages(action)) };
      else if (action.kind.startsWith('agy_')) {
        if (!options.agy) throw new Error('Antigravity is not offered on this computer.');
        await agyAccountAction(
          options.agy,
          options.tools.home,
          action as Parameters<typeof agyAccountAction>[2],
          sendHello,
        );
        await announce().catch(() => {});
        answer = { requestId: command.requestId };
      } else if (action.kind.startsWith('claude_')) {
        await claudeAccountAction(
          options.claude,
          options.tools.home,
          action as Parameters<typeof claudeAccountAction>[2],
          sendHello,
        );
        await announce().catch(() => {});
        answer = { requestId: command.requestId };
      } else {
        const result = projectAction(options.tools.home, action);
        if (action.kind !== 'browse') await announce().catch(() => {});
        answer = { requestId: command.requestId, ...result };
      }
    } catch (error) {
      answer = {
        requestId: command.requestId,
        error: (error instanceof Error ? error.message : 'That did not work.').slice(0, 500),
      };
    }
    // An answer the hub cannot take still ends the wait there, with what went wrong.
    await call('/api/machine/action-results', answer).catch((error: unknown) =>
      call('/api/machine/action-results', {
        requestId: command.requestId,
        error: `The computer could not send its answer: ${String(error).slice(0, 200)}`,
      }).catch(() => {}),
    );
  };
  // Cleaned up however the link ends, so reconnecting never leaves watchers or runs behind.
  try {
    for await (const event of serverEvents(stream.body!)) {
      if (event.event !== 'command') continue;
      const command = JSON.parse(event.data) as MachineCommand;
      if (projects.handle(command) || browsers.handle(command) || watches.handle(command)) continue;
      if (terminals.handle(command)) continue;
      if (command.type === 'tool' || command.type === 'cancel_tool') continue;
      if (command.type === 'tool_password') continue;
      if (command.type === 'watch' || command.type === 'watch_stop') continue;
      if (command.type === 'browser_watch' || command.type === 'browser_unwatch') continue;
      if (command.type === 'project_action') {
        void act(command);
        continue;
      }
      if (command.type === 'cancel') {
        // Its place frees at once, as on the hub; the process ends on its own just after.
        runs.get(command.runId)?.controller.abort();
        runs.delete(command.runId);
      } else if (command.type === 'tool_result') {
        const waiting = runs.get(command.runId)?.waiting;
        waiting?.get(command.callId)?.({
          text: command.output,
          isError: command.isError,
          ...(command.images?.length ? { images: command.images } : {}),
        });
        waiting?.delete(command.callId);
      } else if (busy(runs, command))
        void report({
          runId: command.runId,
          chunks: [],
          error: `Busy with ${MAX_REPLIES} other replies.`,
        });
      else {
        const run: ActiveRun = {
          controller: new AbortController(),
          waiting: new Map(),
          review: !!command.review,
        };
        runs.set(command.runId, run);
        const limits = (body: { account: string; limits: PlanLimits }) =>
          call('/api/machine/plan-limits', body).catch(() => {});
        void execute(options, command, report, run, limits).finally(() =>
          runs.delete(command.runId),
        );
      }
    }
  } finally {
    for (const run of runs.values()) run.controller.abort();
    projects.stop();
    browsers.stop();
    watches.stop();
    terminals.stop();
    unwatch();
    unwatchIcons();
    unwatchAccounts();
    const closed = options.tools.browser?.closeAll().catch(() => {});
    await Promise.race([closed, new Promise((done) => setTimeout(done, CLOSE_MS).unref())]);
  }
  throw new Error('the hub closed the connection');
}

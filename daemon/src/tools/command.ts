import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { gitIdentity, gitMetadata } from './git-metadata.ts';
import { runProcess } from './process.ts';
import { windowsLaunch, type WindowsSandbox } from './sandbox-windows.ts';
import { strictShell } from './shell.ts';
import {
  PRIVATE_HOME_ENTRIES,
  powerShellStrict,
  type ProjectToolArguments,
} from '@crewstead/core/protocol';

/** True when bubblewrap can start a sandbox here; commands never run without one. */
export function sandboxAvailable(bwrap = 'bwrap') {
  const check = spawnSync(bwrap, ['--ro-bind', '/', '/', '--unshare-net', '--', 'true'], {
    stdio: 'ignore',
    timeout: 5_000,
  });
  return check.status === 0;
}

export interface SandboxOptions {
  bwrap?: string;
  /** Extra folders to hide, e.g. this daemon's own settings and the hub's data. */
  hidden?: string[];
  /** The project allows Git: commands may commit (gitMetadata). */
  git?: boolean;
  /** On Windows: which sandbox commands get (sandbox-windows.ts), and the service's settings folder. */
  windows?: WindowsSandbox;
  home?: string;
  /** A whole-computer chat's command: `hidden` alone says what to hide (computerHidden). */
  computer?: boolean;
  /** Where the command starts, when not in the writable folder (a whole-computer chat's home). */
  start?: string;
}

/** How a sandbox differs for one use. */
export interface SandboxMode {
  /**
   * For a terminal someone watches or types into (terminal-link.ts): colours and a real terminal
   * type, and the terminal stays its controlling one, so Ctrl+C reaches the program. It is the
   * sandbox's own pseudo-terminal, never the owner's, so there is nothing outside to type into.
   */
  terminal?: boolean;
  /** Git metadata is writable, apart from what runs programs (gitMetadata). */
  git?: boolean;
  /**
   * A whole-computer chat: only `hidden` is hidden (its private places), not all of a project's, so
   * settings such as ~/.config/fish stay readable.
   */
  computer?: boolean;
  /** Where the command starts, when not in the writable folder. */
  start?: string;
}

/**
 * The bubblewrap arguments: the whole system read-only, the project folder writable, its Git metadata
 * read-only unless the project allows Git, private home folders (sign-ins, keys) replaced by empty
 * ones, private /tmp and /run, its own process space, and no network unless asked.
 */
export function sandboxArguments(
  root: string,
  network: boolean,
  hidden: string[] = [],
  { terminal = false, git = false, computer = false, start }: SandboxMode = {},
) {
  const args = ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--tmpfs', '/tmp'];
  // /run holds sockets (session and system D-Bus, Docker, systemd) that could start programs outside
  // the sandbox; commands get an empty one. With network on, DNS settings stay readable.
  args.push('--tmpfs', '/run');
  if (network && existsSync('/run/systemd/resolve'))
    args.push('--ro-bind', '/run/systemd/resolve', '/run/systemd/resolve');
  const private_ = computer ? [] : PRIVATE_HOME_ENTRIES.map((entry) => join(homedir(), entry));
  for (const path of [...private_, ...hidden]) {
    if (!existsSync(path)) continue;
    if (statSync(path).isDirectory()) args.push('--tmpfs', path);
    else args.push('--ro-bind', '/dev/null', path);
  }
  args.push('--bind', root, root, ...gitMetadata(root, git));
  args.push('--unshare-pid', '--unshare-ipc', '--unshare-uts', '--unshare-cgroup-try');
  if (!network) args.push('--unshare-net');
  args.push('--die-with-parent', ...(terminal ? [] : ['--new-session']), '--chdir', start ?? root);
  args.push('--clearenv');
  const env: Record<string, string> = {
    PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
    HOME: homedir(),
    USER: process.env.USER ?? '',
    LANG: process.env.LANG ?? 'C.UTF-8',
    TERM: terminal ? 'xterm-256color' : 'dumb',
    TMPDIR: '/tmp',
    XDG_CACHE_HOME: '/tmp/.cache',
    npm_config_cache: '/tmp/.npm',
    ...(terminal ? { COLORTERM: 'truecolor' } : { CI: '1', NO_COLOR: '1' }),
    GIT_TERMINAL_PROMPT: '0',
    ...(git ? gitIdentity(root) : {}),
  };
  for (const [name, value] of Object.entries(env)) args.push('--setenv', name, value);
  return args;
}

/** Runs one command in the sandbox and returns its exit code and (trimmed) output. */
export async function runCommand(
  root: string,
  args: ProjectToolArguments<'run_command'>,
  signal: AbortSignal,
  options: SandboxOptions = {},
  /** Called with all output so far whenever more arrives. */
  onOutput?: (output: string) => void,
) {
  const seconds = args.timeout_seconds ?? 120;
  if (options.windows && options.home) {
    const place = { root, network: !!args.network, git: !!options.git };
    const env = options.git ? gitIdentity(root) : {};
    const line = powerShellStrict(args.command);
    const how = windowsLaunch(options.home, options.windows, { ...place, env }, line);
    return runProcess(how.file, how.argv, { env: how.env, windowsHide: true }, seconds, signal, {
      onOutput,
      missing: 'Commands need crewstead-sandbox.exe on this computer; none were run.',
    });
  }
  const mode = {
    git: !!options.git,
    computer: !!options.computer,
    ...(options.start ? { start: options.start } : {}),
  };
  const argv = [...sandboxArguments(root, !!args.network, options.hidden, mode), '--'];
  const shell = strictShell(args.command);
  argv.push(shell.file, ...shell.argv);
  return runProcess(options.bwrap ?? 'bwrap', argv, {}, seconds, signal, {
    onOutput,
    missing: 'Commands need bubblewrap (bwrap) on this computer; none were run.',
  });
}

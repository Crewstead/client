import { spawnSync } from 'node:child_process';
import { serviceEnv } from './portable.ts';
import { serviceMain } from './computer.ts';

/** Commands of a checkout's `crewstead` that manage its own installed service, not the app's. */
const CHECKOUT_ONLY = new Set(['install', 'uninstall', 'logs', 'restart']);

/**
 * `Crewstead --headless [command]`: what follows the flag, as the computer service's command line
 * (`run` when nothing does); undefined without the flag.
 */
export function headlessArgs(argv: string[]) {
  const at = argv.indexOf('--headless');
  if (at < 0) return undefined;
  const rest = argv.slice(at + 1);
  return rest.length ? rest : ['run'];
}

/**
 * Runs only this computer's service, in this terminal, for a computer used from elsewhere: no window,
 * no tray, no screen needed. The first time, `--headless connect <hub>` asks for a token from the
 * hub's Settings, as a checkout's `crewstead connect` does.
 */
export function runHeadless(args: string[]): never {
  if (CHECKOUT_ONLY.has(args[0]!)) {
    console.error(
      `“${args[0]}” is for a checkout's crewstead command; start the app with --headless instead.`,
    );
    process.exit(2);
  }
  // Done here, before Electron sets up drawing, so no screen is ever needed. Where it can (not on
  // Windows), this process becomes the service itself: signals such as a service manager's stop then
  // reach it as they would a checkout's. Elsewhere it is waited for.
  const env = {
    ...serviceEnv(),
    ELECTRON_RUN_AS_NODE: '1',
    CREWSTEAD_COMMAND: 'Crewstead --headless',
  };
  // Connecting stays in this terminal: a checkout's `connect` would install its own background service,
  // whose command runs the checkout, not this app.
  if (args[0] === 'connect' && !args.includes('--foreground')) args = [...args, '--foreground'];
  const argv = [serviceMain(), ...args];
  if (process.platform !== 'win32' && process.execve)
    process.execve(process.execPath, [process.execPath, ...argv], env as Record<string, string>);
  const ran = spawnSync(process.execPath, argv, { env, stdio: 'inherit' });
  if (ran.error) console.error(ran.error.message);
  process.exit(ran.status ?? 1);
}

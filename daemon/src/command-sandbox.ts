import { linuxSandbox } from './sandbox-linux.ts';
import {
  ownerSid,
  sandboxProgram,
  setUpWindowsSandbox,
  windowsSandbox,
  type WindowsSandbox,
} from './tools/sandbox-windows.ts';

/**
 * Where commands run on this computer: bubblewrap on Linux, crewstead-sandbox.exe on Windows; and
 * without one, why not, for Settings and `crewstead status`.
 */
export function commandSandbox(home: string): {
  sandbox: boolean;
  bwrap?: string;
  windows?: WindowsSandbox;
  sandboxProblem?: string;
} {
  if (process.platform !== 'win32') {
    const { bwrap, problem } = linuxSandbox();
    return bwrap ? { sandbox: true, bwrap } : { sandbox: false, sandboxProblem: problem };
  }
  const windows = windowsSandbox(home);
  if (windows) return { sandbox: true, windows };
  return {
    sandbox: false,
    sandboxProblem: sandboxProgram()
      ? 'The Windows sandbox (crewstead-sandbox.exe) did not start.'
      : 'The Windows sandbox (crewstead-sandbox.exe) is missing beside the service.',
  };
}

/** The sandbox, as `crewstead status` describes it. */
export function sandboxLine(home: string) {
  const { sandbox, windows, bwrap, sandboxProblem } = commandSandbox(home);
  if (windows === 'users')
    return 'Windows sandbox users (no reading your files; network only when asked)';
  if (windows === 'restricted')
    return 'Windows, writes only in the project (crewstead sandbox setup isolates them fully)';
  if (sandbox) return bwrap === 'bwrap' ? 'bubblewrap' : `bubblewrap (${bwrap})`;
  return `none: commands run as you, each one approved. ${sandboxProblem}`;
}

/** `crewstead sandbox setup|remove`: Windows asks for an administrator once (UAC). */
export async function sandboxCommand(home: string, [what]: string[]) {
  if (process.platform !== 'win32')
    return 'Only Windows needs this; on Linux commands run in bubblewrap.';
  if (what !== 'setup' && what !== 'remove')
    throw new Error('Usage: crewstead sandbox setup|remove');
  await setUpWindowsSandbox(home, what === 'setup' ? ownerSid() : '', what === 'remove');
  return what === 'setup'
    ? 'Set up: commands now run as a hidden sandbox user. Restart the service to use it (crewstead restart).'
    : 'Removed the sandbox users and their firewall rules.';
}

import { existsSync } from 'node:fs';
import { BASH_STRICT, powerShellStrict } from '@crewstead/core/protocol';

/** The owner's shell for approved commands; bash, which models write best, where there is one. */
export const SHELL = existsSync('/bin/bash') ? '/bin/bash' : '/bin/sh';

/** How a command line runs as the owner: PowerShell on Windows, else the shell above. */
export function ownerShell(command: string) {
  return process.platform === 'win32'
    ? {
        file: 'powershell.exe',
        argv: ['-NoProfile', '-NonInteractive', '-Command', command],
      }
    : { file: SHELL, argv: ['-c', command] };
}

/**
 * A model's command line: one that fails when any of its commands fails, not only the last one
 * (command-status.ts in core); without bash, sh as it is.
 */
export function strictShell(command: string) {
  if (process.platform === 'win32') return ownerShell(powerShellStrict(command));
  return SHELL === '/bin/bash'
    ? { file: SHELL, argv: ['-c', BASH_STRICT, 'bash', command] }
    : { file: SHELL, argv: ['-c', command] };
}

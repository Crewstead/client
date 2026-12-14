import type { AgyAccount, ClaudeAccount, MachineView } from '@crewstead/core/protocol';
import { agyAccounts, claudeAccounts } from './api.ts';

/**
 * A subscription program the computer service runs: Claude Code, or Google's Antigravity
 * (docs/plan/37-antigravity.md). The account rows, dialogs and sign-in are shared; this says how each
 * differs.
 */
export interface Program {
  key: 'claude' | 'agy';
  name: string;
  /** Whose sign-in page it is. */
  service: string;
  mark: string;
  /** What to do on a computer without it. */
  install: (computer: string) => string;
  /** Installed there: its version and the accounts added. */
  of: (machine: MachineView) => { version: string; accounts: ClaudeAccount[] } | null;
  /** An account's models, as listed under it. */
  models: (machine: MachineView, account: ClaudeAccount) => string[];
  /** Signing in means pasting the code from the sign-in page (no browser there to finish it). */
  pastes: (machine: MachineView) => boolean;
  api: {
    add: (machineId: string, name: string) => Promise<unknown>;
    login: (machineId: string, account: string) => Promise<unknown>;
    code: (machineId: string, account: string, code: string) => Promise<unknown>;
    rename: (machineId: string, account: string, name: string) => Promise<unknown>;
    remove: (machineId: string, account: string) => Promise<unknown>;
  };
}

export const claudeProgram: Program = {
  key: 'claude',
  name: 'Claude Code',
  service: 'Claude',
  mark: 'C',
  install: (computer) => `Install Claude Code on ${computer} and sign in there (run claude once).`,
  of: (machine) =>
    machine.claudeCode
      ? { version: machine.claudeCode.version, accounts: machine.claudeCode.accounts ?? [] }
      : null,
  models: (machine) => machine.claudeCode?.models.map((model) => model.label) ?? [],
  pastes: (machine) => !!machine.hosted,
  api: { ...claudeAccounts, add: (machineId, name) => claudeAccounts.add(machineId, name, 'new') },
};

export const agyProgram: Program = {
  key: 'agy',
  name: 'Antigravity',
  service: 'Google',
  mark: 'G',
  install: (computer) => `Install Antigravity CLI (agy) on ${computer}.`,
  of: (machine) => machine.antigravity ?? null,
  models: (_machine, account) => (account as AgyAccount).models?.map((model) => model.label) ?? [],
  pastes: () => true,
  api: agyAccounts,
};

export const programs = [claudeProgram, agyProgram];

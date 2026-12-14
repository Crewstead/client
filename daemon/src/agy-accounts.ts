import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  agyEmail,
  agyEnvironment,
  agyLimits,
  agyLoginArgs,
  agyModels,
} from '@crewstead/core/adapter-antigravity';
import type { AgyAccount, AgyAccountAction, AgyHello } from '@crewstead/core/protocol';
import { readConfig, writeConfig } from './config.ts';

/**
 * Google's Antigravity CLI (`agy`) here (docs/plan/37-antigravity.md): each account is a folder this
 * service made, used as `agy`'s home. Signing in is `agy`'s own; only what its commands print is read.
 */
export interface StoredAgyAccount {
  id: string;
  name: string;
  folder: string;
}

const LOGIN_MS = 10 * 60_000;
const MAX_ACCOUNTS = 10;
const LINK = /https:\/\/accounts\.google\.com\/\S+/;
const signingIn = new Map<string, ChildProcess>();
const links = new Map<string, string>();
/** How the last sign-in ended when it failed: `agy`'s last line, e.g. "couldn't log in: …". */
const failures = new Map<string, string>();
const run = promisify(execFile);

/** The `agy` program to run: the one on PATH unless HUB_AGY_BIN names another. */
export const agyBinary = (env = process.env) => env.HUB_AGY_BIN || 'agy';

export const agyAccounts = (home: string): StoredAgyAccount[] =>
  readConfig(home)?.agyAccounts ?? [];

/** `agy`'s environment for one account: its folder as home. */
export const agyAccountEnvironment = (account: StoredAgyAccount) =>
  agyEnvironment(process.env, account.folder);

export function agyAccountFor(home: string, id: string | undefined) {
  const account = agyAccounts(home).find((entry) => entry.id === id);
  if (!account) throw new Error('That Antigravity account is no longer on this computer.');
  return account;
}

/** What `agy` prints, or undefined when it fails. */
async function ask(binary: string, account: StoredAgyAccount, args: string[]) {
  try {
    const { stdout } = await run(binary, args, {
      timeout: 30_000,
      cwd: account.folder,
      env: agyAccountEnvironment(account),
    });
    return stdout;
  } catch (error) {
    return (error as { stdout?: string }).stdout || undefined;
  }
}

async function status(binary: string, account: StoredAgyAccount): Promise<AgyAccount> {
  const email = agyEmail((await ask(binary, account, ['login', '--status'])) ?? '');
  const models = email ? agyModels((await ask(binary, account, ['models'])) ?? '') : [];
  return {
    id: account.id,
    name: account.name,
    usual: false,
    signedIn: !!email,
    ...(email ? { email: email.slice(0, 200) } : {}),
    signingIn: signingIn.has(account.id),
    ...(links.has(account.id) ? { signInLink: links.get(account.id)! } : {}),
    ...(!email && failures.has(account.id) ? { signInError: failures.get(account.id)! } : {}),
    models: models.slice(0, 40),
  };
}

/** Reports `agy` when it is installed, with its accounts; null when it is not. */
export async function agyHello(binary: string, home: string): Promise<AgyHello | null> {
  try {
    const { stdout } = await run(binary, ['--version'], { timeout: 15_000 });
    const accounts = await Promise.all(agyAccounts(home).map((entry) => status(binary, entry)));
    return { version: stdout.trim().slice(0, 80), accounts };
  } catch {
    return null;
  }
}

/** The account's weekly share left, from `agy usage --json`. */
export async function agyAccountLimits(binary: string, account: StoredAgyAccount) {
  return agyLimits((await ask(binary, account, ['usage', '--json'])) ?? '');
}

/**
 * Starts `agy`'s own sign-in: it prints Google's page, which goes to the hub for the owner, and waits
 * for the code they paste (`agy_code`). It ends once signed in.
 */
function login(binary: string, account: StoredAgyAccount, changed: () => void) {
  signingIn.get(account.id)?.kill();
  links.delete(account.id);
  failures.delete(account.id);
  const child = spawn(binary, agyLoginArgs(), {
    cwd: account.folder,
    env: { ...agyAccountEnvironment(account), BROWSER: 'true' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  child.stdin?.on('error', () => {});
  let printed = '';
  const read = (part: string) => {
    printed = (printed + part).slice(-8_000);
    const link = LINK.exec(printed)?.[0];
    if (link && !links.has(account.id)) {
      links.set(account.id, link);
      changed();
    }
    // `acp --login` goes on to serve ACP once signed in; it is not needed.
    if (/Logged in as/i.test(printed)) child.kill();
  };
  for (const pipe of [child.stdout, child.stderr]) {
    pipe?.setEncoding('utf8');
    pipe?.on('data', read);
  }
  signingIn.set(account.id, child);
  const timer = setTimeout(() => child.kill(), LOGIN_MS);
  const done = (code?: number | null | Error) => {
    clearTimeout(timer);
    // Ended on its own with a failure (not stopped here): its last line says why.
    if (typeof code === 'number' && code !== 0) {
      const last = printed.trim().split('\n').at(-1)?.trim();
      if (last) failures.set(account.id, last.slice(0, 300));
    }
    if (signingIn.get(account.id) === child) {
      signingIn.delete(account.id);
      links.delete(account.id);
    }
    changed();
  };
  child.once('error', done);
  child.once('exit', done);
}

function save(home: string, accounts: StoredAgyAccount[]) {
  const config = readConfig(home);
  if (!config) throw new Error('Not set up yet. Run: crewstead connect <hub address>');
  writeConfig(home, { ...config, agyAccounts: accounts });
}

/** Adds, signs in, renames or removes an account, at the hub's request. */
export async function agyAccountAction(
  binary: string,
  home: string,
  action: AgyAccountAction,
  changed: () => void,
) {
  const list = agyAccounts(home);
  const find = (id: string) => {
    const account = list.find((entry) => entry.id === id);
    if (!account) throw new Error('That Antigravity account is no longer on this computer.');
    return account;
  };
  if (action.kind === 'agy_add') {
    if (list.length >= MAX_ACCOUNTS) throw new Error(`At most ${MAX_ACCOUNTS} accounts.`);
    // Apart from Claude Code's account ids, which share the hub's limits table.
    let id: string;
    do id = `agy-${randomBytes(3).toString('hex')}`;
    while (list.some((entry) => entry.id === id));
    const folder = join(home, 'antigravity-accounts', id);
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const account = { id, name: action.name, folder };
    save(home, [...list, account]);
    login(binary, account, changed);
  } else if (action.kind === 'agy_login') login(binary, find(action.account), changed);
  else if (action.kind === 'agy_code') {
    const waiting = signingIn.get(find(action.account).id);
    if (!waiting?.stdin) throw new Error('No sign-in is waiting; start it again.');
    // Typed into the waiting sign-in, once; never written anywhere.
    waiting.stdin.write(`${action.code}\n`);
  } else if (action.kind === 'agy_rename')
    save(
      home,
      list.map((entry) => (entry.id === action.account ? { ...entry, name: action.name } : entry)),
    );
  else {
    const account = find(action.account);
    signingIn.get(account.id)?.kill();
    save(
      home,
      list.filter((entry) => entry.id !== account.id),
    );
    await ask(binary, account, ['logout']);
    rmSync(account.folder, { recursive: true, force: true });
  }
}

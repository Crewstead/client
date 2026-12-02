import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * When an account's Claude sign-in ends. Claude Code renews its access itself but not the sign-in, and
 * `claude auth status` does not say when it ends, so this reads that one field of its sign-in file
 * (owner decision, 2026-12-02; docs/plan/10-backends.md "Sign-in end"). Nothing else in the file is
 * used, kept or sent. On macOS the sign-in is in the Keychain and is not read.
 */
export function signInEnd(folder: string | null): string | undefined {
  if (process.platform === 'darwin') return undefined;
  try {
    const file = join(folder ?? join(homedir(), '.claude'), '.credentials.json');
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as {
      claudeAiOauth?: { refreshTokenExpiresAt?: unknown };
    };
    const ends = parsed.claudeAiOauth?.refreshTokenExpiresAt;
    return typeof ends === 'number' && Number.isFinite(ends) && ends > 0
      ? new Date(ends).toISOString()
      : undefined;
  } catch {
    return undefined;
  }
}

/** How often the accounts are checked again: a sign-in can end or be lost between hellos. */
const CHECK_MS = 10 * 60_000;

/** Calls `changed` when the accounts' state (signed in, sign-in end) differs from the last check. */
export function watchClaudeAccounts(check: () => Promise<unknown>, changed: () => void) {
  let last: string | undefined;
  let busy = false;
  const look = async () => {
    if (busy) return;
    busy = true;
    try {
      const now = JSON.stringify(await check());
      if (last !== undefined && now !== last) changed();
      last = now;
    } catch {
      // Claude Code did not answer this time; the next check tries again.
    } finally {
      busy = false;
    }
  };
  void look();
  const timer = setInterval(() => void look(), CHECK_MS);
  return () => clearInterval(timer);
}

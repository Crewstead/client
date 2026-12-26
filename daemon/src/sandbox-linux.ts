import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** What starting bubblewrap here showed: the program that works, or why none does. */
export interface LinuxSandbox {
  bwrap?: string;
  problem?: string;
}

/**
 * The bubblewrap programs to try: the system's first (a distribution may give it the rights it needs,
 * as Ubuntu's AppArmor profile does), then the one shipped beside the app's bundled service.
 */
function candidates() {
  const here = dirname(fileURLToPath(import.meta.url));
  return [process.env.CREWSTEAD_BWRAP, 'bwrap', join(here, 'bwrap')].filter(
    (path): path is string => !!path && (path === 'bwrap' || existsSync(path)),
  );
}

/** Starts an empty sandbox with `bwrap`: nothing when it works, else what it said. */
function start(bwrap: string): string | undefined {
  const check = spawnSync(bwrap, ['--ro-bind', '/', '/', '--unshare-net', '--', 'true'], {
    encoding: 'utf8',
    timeout: 5_000,
  });
  if (check.status === 0) return undefined;
  if ((check.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') return 'missing';
  return (check.stderr || check.error?.message || 'it did not start').trim().split('\n')[0]!;
}

const setting = (name: string) => {
  try {
    return readFileSync(`/proc/sys/${name.replace(/\./g, '/')}`, 'utf8').trim();
  } catch {
    return undefined;
  }
};

/**
 * The system setting that keeps programs from making user namespaces, with one command that allows
 * it now and after a restart. Commands are in backticks, which Settings shows as code.
 */
function blockedBy() {
  const allow = (name: string, value: string) =>
    `run \`echo ${name}=${value} | sudo tee /etc/sysctl.d/60-crewstead.conf && sudo sysctl --system\`, ` +
    'then `crewstead restart`.';
  if (setting('kernel.apparmor_restrict_unprivileged_userns') === '1')
    return `AppArmor blocks user namespaces: ${allow('kernel.apparmor_restrict_unprivileged_userns', '0')}`;
  if (setting('kernel.unprivileged_userns_clone') === '0')
    return `User namespaces are off: ${allow('kernel.unprivileged_userns_clone', '1')}`;
  if (setting('user.max_user_namespaces') === '0')
    return `User namespaces are off: ${allow('user.max_user_namespaces', '15000')}`;
  return undefined;
}

/** Which bubblewrap runs commands here, or why none can. */
export function linuxSandbox(): LinuxSandbox {
  const said: string[] = [];
  for (const bwrap of candidates()) {
    const failed = start(bwrap);
    if (!failed) return { bwrap };
    if (failed !== 'missing') said.push(failed);
  }
  if (!said.length) return { problem: 'Bubblewrap (`bwrap`) is not installed.' };
  return { problem: blockedBy() ?? `Bubblewrap did not start: ${said[0]!.slice(0, 200)}.` };
}

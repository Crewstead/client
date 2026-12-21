import { randomUUID } from 'node:crypto';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { writeConfig } from '../../daemon/src/config.ts';
import { runProjectTool } from '../../daemon/src/tools/run.ts';

let root: string;
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'hub-no-sandbox-')));
});
afterAll(() => rm(root, { recursive: true, force: true }));

it('runs a project command without a sandbox only as the owner allowed it, in the project', async () => {
  const home = join(root, 'home');
  writeConfig(home, {
    hub: 'http://127.0.0.1:1',
    token: 'unused',
    projects: [
      {
        id: 'p1',
        name: 'P',
        path: root,
        rules: { commands: true, network: false, browser: false },
      },
    ],
  });
  const run = (approval?: 'owner' | 'auto') =>
    runProjectTool(
      // As on a computer without bubblewrap.
      { home, sandbox: false },
      {
        type: 'tool',
        toolId: randomUUID(),
        projectId: 'p1',
        name: 'run_command',
        arguments: JSON.stringify({ command: 'pwd' }),
        session: randomUUID(),
        ...(approval ? { approval } : {}),
      },
      new AbortController().signal,
    );
  // Not run unless the owner allowed this very call: no reviewer, no "approve all", no read-only pass.
  for (const approval of [undefined, 'auto'] as const)
    expect(await run(approval)).toMatchObject({
      isError: true,
      output: 'Only the owner can allow a command outside the sandbox.',
    });
  expect(await run('owner')).toMatchObject({ isError: false, output: `Exit code: 0\n${root}` });
});

it('runs a command outside the sandbox only as the owner allowed it, failing when any part fails', async () => {
  const home = join(root, 'home-outside');
  writeConfig(home, {
    hub: 'http://127.0.0.1:1',
    token: 'unused',
    projects: [
      {
        id: 'p1',
        name: 'P',
        path: root,
        rules: { commands: true, network: true, browser: false },
      },
    ],
  });
  const run = (approval?: 'owner' | 'auto') =>
    runProjectTool(
      // A computer with a sandbox: the model asked to run outside it.
      { home, sandbox: true },
      {
        type: 'tool',
        toolId: randomUUID(),
        projectId: 'p1',
        name: 'run_command',
        arguments: JSON.stringify({ command: 'ls /missing-folder; pwd', outside_sandbox: true }),
        session: randomUUID(),
        ...(approval ? { approval } : {}),
      },
      new AbortController().signal,
    );
  for (const approval of [undefined, 'auto'] as const)
    expect(await run(approval)).toMatchObject({ isError: true });
  const result = await run('owner');
  // The failed ls decides the exit code, though pwd ran after it.
  expect(result.output).toMatch(/^Exit code: 2\n/);
  expect(result.output).toContain(root);
});

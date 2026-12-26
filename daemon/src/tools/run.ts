import {
  COMPUTER_PLACE,
  isBrowserTool,
  isProjectTool,
  projectToolArguments,
  type MachineCommand,
  type MachineToolResult,
  type ProjectToolArguments,
} from '@crewstead/core/protocol';
import { runBrowserTool, type BrowserPool } from '@crewstead/core/browser';
import { computerSettings } from '../computer.ts';
import { openProject } from '../projects.ts';
import type { Askpass, AskPassword } from './askpass.ts';
import { runComputerTool } from './computer.ts';
import { runCommand, type SandboxOptions } from './command.ts';
import {
  editProjectFile,
  listFiles,
  readProjectFile,
  showPicture,
  writeProjectFile,
} from './files.ts';
import { searchProject } from './search.ts';
import { ownerCommand } from './computer.ts';

export interface ToolHost extends SandboxOptions {
  /** The daemon's settings folder, which lists the registered projects. */
  home: string;
  /** Commands can run in a sandbox here. */
  sandbox?: boolean;
  /** Without one, why not (command-sandbox.ts). */
  sandboxProblem?: string;
  /** Headless browsers for the browser tools; without one they are refused. */
  browser?: BrowserPool;
  /** sudo's password questions, where sudo is installed. */
  askpass?: Askpass;
}

/**
 * Runs one project tool the hub asked for. The arguments are checked again here: the hub is trusted
 * with approval, but this computer decides what may touch its files.
 */
export async function runProjectTool(
  host: ToolHost,
  command: Extract<MachineCommand, { type: 'tool' }>,
  signal: AbortSignal,
  /** A running command's output so far. */
  onOutput?: (output: string) => void,
  /** Asks the owner for a password sudo wants, in an approved whole-computer command. */
  askPassword?: AskPassword,
): Promise<MachineToolResult> {
  const result = (
    output: string,
    isError: boolean,
    diff?: string,
    image?: MachineToolResult['image'],
  ): MachineToolResult => ({
    toolId: command.toolId,
    output,
    isError,
    ...(diff ? { diff } : {}),
    ...(image ? { image } : {}),
  });
  try {
    if (!isProjectTool(command.name)) throw new Error(`Unknown tool ${command.name}.`);
    const parsed = projectToolArguments[command.name].safeParse(JSON.parse(command.arguments));
    if (!parsed.success)
      throw new Error(parsed.error.issues[0]?.message ?? 'Invalid tool arguments.');
    const args = parsed.data;
    if (command.projectId === COMPUTER_PLACE) {
      if (!isBrowserTool(command.name)) {
        const outcome = await runComputerTool(host, command, args, signal, onOutput, askPassword);
        return result(outcome.output, false, outcome.diff, outcome.image);
      }
      const settings = computerSettings(host.home);
      if (!settings.enabled || !settings.browser)
        throw new Error('The browser is turned off for whole-computer chats.');
    }
    const project =
      command.projectId === COMPUTER_PLACE
        ? {
            id: COMPUTER_PLACE,
            path: '/',
            rules: { commands: false, network: true, browser: true, git: false },
          }
        : openProject(host.home, command.projectId);
    const root = project.path;
    // The owner's rules for this project hold whatever the hub asks.
    if (command.name === 'run_command') {
      if (!project.rules.commands) throw new Error('Commands are turned off for this project.');
      const asked = args as ProjectToolArguments<'run_command'>;
      if ((asked.network || asked.outside_sandbox) && !project.rules.network)
        throw new Error('Network access is turned off for this project.');
    }
    if (isBrowserTool(command.name)) {
      if (!project.rules.browser) throw new Error('The browser is turned off for this project.');
      if (!host.browser) throw new Error('No browser is installed on this computer.');
      if (command.preview) return result('', false);
      const key = `${project.id}:${command.session ?? ''}`;
      const { output, image } = await runBrowserTool(
        host.browser,
        key,
        command.name,
        args,
        project.rules.network,
        signal,
      );
      return result(output, false, undefined, image);
    }
    const apply = !command.preview;
    let outcome: { output: string; diff?: string; image?: MachineToolResult['image'] };
    switch (command.name) {
      case 'edit_file':
        outcome = await editProjectFile(root, args as ProjectToolArguments<'edit_file'>, apply);
        break;
      case 'write_file':
        outcome = await writeProjectFile(root, args as ProjectToolArguments<'write_file'>, apply);
        break;
      default:
        if (!apply) return result('', false);
        if (command.name === 'list_files')
          outcome = await listFiles(root, args as ProjectToolArguments<'list_files'>);
        else if (command.name === 'read_file')
          outcome = await readProjectFile(root, args as ProjectToolArguments<'read_file'>);
        else if (command.name === 'show_picture')
          outcome = await showPicture(root, args as ProjectToolArguments<'show_picture'>);
        else if (command.name === 'search_files')
          outcome = await searchProject(root, args as ProjectToolArguments<'search_files'>, signal);
        else if (host.sandbox && !(args as ProjectToolArguments<'run_command'>).outside_sandbox)
          outcome = await runCommand(
            root,
            args as ProjectToolArguments<'run_command'>,
            signal,
            { ...host, git: !!project.rules.git },
            onOutput,
          );
        // No sandbox here, or the model asked to run outside it: as the owner, and only what the
        // owner approved, each time.
        else if (command.approval !== 'owner')
          throw new Error('Only the owner can allow a command outside the sandbox.');
        else
          outcome = await ownerCommand(
            host,
            root,
            args as ProjectToolArguments<'run_command'>,
            signal,
            { onOutput, askPassword },
          );
    }
    return result(outcome.output, false, outcome.diff, outcome.image);
  } catch (error) {
    signal.throwIfAborted();
    return result(error instanceof Error ? error.message : 'The tool failed.', true);
  }
}

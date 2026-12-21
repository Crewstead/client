import type { ClientModule } from '../types.ts';
import { computerProjects } from './api.ts';

export const machinesClient: ClientModule = {
  id: 'machines',
  liveBrowsers: '/machines/browser-live',
  tabs: [
    {
      id: 'projects',
      label: 'Projects',
      group: 'chats',
      order: 5,
      load: () => import('./ProjectsSettings.svelte'),
    },
  ],
  panels: [
    { slot: 'personal-providers', order: 10, load: () => import('./ComputerGroups.svelte') },
    { slot: 'sidebar-notices', order: 10, load: () => import('./ClaudeSignInNotice.svelte') },
  ],
  projectActions: [
    {
      label: 'Remove project',
      confirm: 'Remove? Its files stay',
      run: (project) => {
        const at = project.lastIndexOf(':');
        return computerProjects.remove(project.slice(0, at), project.slice(at + 1));
      },
    },
  ],
  connectOptions: [
    {
      id: 'claude-code',
      label: 'Claude Code',
      hint: 'Runs on your computer and uses your Claude plan',
      description:
        'Crewstead runs Claude Code on your own computer, signed in with your own Claude account, for your Personal chats. It uses your Claude plan and its limits; only you can use it.',
      load: () => import('./ConnectComputer.svelte'),
    },
    {
      id: 'antigravity',
      label: 'Gemini (Antigravity)',
      hint: 'Runs on your computer and uses your Google AI plan',
      description:
        'Crewstead runs Google’s Antigravity CLI on your own computer, signed in with your own Google account, for your Personal chats. It uses your Google AI plan and its limits; only you can use it. Google allows it only as the chat’s own agent: it never names chats, summarizes them or reviews actions.',
      load: () => import('./ConnectAntigravity.svelte'),
    },
  ],
};

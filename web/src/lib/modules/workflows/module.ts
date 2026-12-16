import type { ClientModule } from '../types.ts';

export const workflowsClient: ClientModule = {
  id: 'workflows',
  tabs: [
    {
      id: 'workflows',
      label: 'Workflows',
      group: 'chats',
      order: 12,
      load: () => import('./WorkflowsSettings.svelte'),
    },
  ],
  pages: [{ section: 'workflows', load: () => import('./WorkflowPage.svelte') }],
  panels: [
    { slot: 'chat-header', order: 30, load: () => import('./HeaderWorkflows.svelte') },
    { slot: 'composer-above', order: 10, load: () => import('./RunBar.svelte') },
  ],
};

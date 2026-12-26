import { BookOpen } from '@lucide/svelte';
import { WALKTHROUGH_TOOL } from '@crewstead/core/protocol';
import type { ClientModule } from '../types.ts';

/**
 * Walkthroughs: a card in the chat that opens the step-by-step viewer, the chat's walkthroughs in its
 * side panel, and a list of every walkthrough of the workspace's chats (docs/plan/35-walkthroughs.md).
 */
export const walkthroughsClient: ClientModule = {
  id: 'walkthroughs',
  tabs: [
    {
      id: 'walkthroughs',
      label: 'Walkthroughs',
      group: 'chats',
      order: 11,
      load: () => import('./WalksSettings.svelte'),
    },
  ],
  panels: [
    {
      slot: 'chat-panel',
      order: 6,
      load: () => import('./PanelWalks.svelte'),
      view: {
        id: 'walkthroughs',
        label: 'Walkthroughs',
        icon: BookOpen,
        empty: 'No walkthroughs in this chat.',
      },
    },
  ],
  sidebarLinks: [{ label: 'Walkthroughs', href: '/settings?tab=walkthroughs', icon: BookOpen }],
  embeds: { walkthrough: () => import('./WalkEmbed.svelte') },
  toolViews: { [WALKTHROUGH_TOOL]: () => import('./WalkCard.svelte') },
};

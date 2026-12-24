import type { Attachment } from '@crewstead/core/protocol';

interface Browser {
  calls: number;
  /** The last address opened, unless the browser was closed since. */
  url?: string;
  screenshots: number;
}

/** What the chat's panel and statistics show of the whole chat. */
export interface ChatFacts {
  messages: number;
  replies: number;
  /** Calls of each tool. */
  tools: Record<string, number>;
  declined: number;
  asked: number;
  automatic: number;
  reviewed: number;
  /** Files changed, in the order first changed, with lines added up per file. */
  changes: Array<{ path: string; added: number; removed: number }>;
  /** Every file in the chat, newest first. */
  files: Attachment[];
  browsers: { browser?: Browser; web?: Browser };
}

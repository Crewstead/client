import { canSummarize, summarizerFor, type Model, type Session } from '@crewstead/core/protocol';
import type { Workspace } from './workspace.svelte.ts';

type Chat = Pick<Session, 'id' | 'modelId' | 'compactModelId' | 'contextUsed'>;

/** The models that may summarize a chat, by name, the one that would do it now marked. */
export function summarizerChoices(models: Model[], chat: Chat | null | undefined) {
  if (!chat) return [];
  const current = summarizerFor(models, chat.modelId, chat.compactModelId, chat.contextUsed);
  return models
    .filter((model) => canSummarize(model, chat.contextUsed))
    .map((model) => ({ name: model.label, current: model.id === current?.id }));
}

/** Has the model by this name summarize the chat from now on; false when no such model may. */
export async function summarizeWith(
  workspace: Workspace,
  models: Model[],
  chat: Chat | null | undefined,
  name: string,
) {
  const model = models.find(
    (entry) => entry.label === name && canSummarize(entry, chat?.contextUsed),
  );
  if (!chat || !model) return false;
  if (model.id !== chat.compactModelId)
    await workspace.setPreferences(chat.id, { compactModelId: model.id });
  return true;
}

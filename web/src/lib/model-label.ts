import type { Model } from '@crewstead/core/protocol';

/** A model's name for the owner; a model the catalog no longer has (its computer offline, its account gone) is never shown by its raw id. */
export const modelLabel = (models: readonly Model[] | undefined, id: string) =>
  models?.find((model) => model.id === id)?.label ?? 'A model no longer connected';

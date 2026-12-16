import type { Workflow, WorkflowGraph, WorkflowRun } from '@crewstead/core/protocol';
import { request } from '#lib/api.ts';

export interface WorkflowFields {
  name: string;
  description?: string;
  graph: WorkflowGraph;
}

const json = (method: string, body?: unknown) => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

/** The account's workflows. */
export const workflows = {
  list: () => request<Workflow[]>('/workflows'),
  get: (id: string) => request<Workflow>(`/workflows/${id}`),
  create: (fields: WorkflowFields) => request<Workflow>('/workflows', json('POST', fields)),
  update: (id: string, fields: WorkflowFields) =>
    request<Workflow>(`/workflows/${id}`, json('PUT', fields)),
  remove: (id: string) => request(`/workflows/${id}`, json('DELETE')),
  start: (id: string, chatId: string, input: string) =>
    request<WorkflowRun>(`/workflows/${id}/runs`, json('POST', { chatId, input })),
};

/** A chat's runs. */
export const runs = {
  /** The chat's latest run, or null. */
  latest: (chatId: string) => request<WorkflowRun | null>(`/workflow-runs?chat=${chatId}`),
  answer: (id: string, outcome: string) =>
    request<WorkflowRun>(`/workflow-runs/${id}/answer`, json('POST', { outcome })),
  resume: (id: string) => request<WorkflowRun>(`/workflow-runs/${id}/continue`, json('POST')),
  stop: (id: string) => request<WorkflowRun>(`/workflow-runs/${id}/stop`, json('POST')),
};

/** A new workflow: Start, one step, End. */
export const blankGraph = (): WorkflowGraph => ({
  nodes: [
    { id: 'start', kind: 'start', position: { x: 0, y: 120 } },
    {
      id: 'step-1',
      kind: 'step',
      title: 'Step 1',
      prompt: '{{input}}',
      position: { x: 200, y: 100 },
    },
    { id: 'end', kind: 'end', position: { x: 480, y: 120 } },
  ],
  edges: [
    { id: 'e-start', from: 'start', to: 'step-1' },
    { id: 'e-end', from: 'step-1', to: 'end' },
  ],
});

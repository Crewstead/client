import { MarkerType, type Edge, type Node } from '@xyflow/svelte';
import type { WorkflowEdge, WorkflowGraph, WorkflowNode } from '@crewstead/core/protocol';

/** A canvas node: the workflow node it draws, without its position (the canvas keeps that). */
export type FlowNode = Node<{ node: WorkflowNode }>;
export type FlowEdge = Edge<{ when?: string; max?: number }>;

const edgeLabel = (edge: { when?: string; max?: number }) =>
  [edge.when, edge.max ? `≤ ${edge.max}×` : ''].filter(Boolean).join(' · ') || undefined;

export function toFlowEdge(edge: WorkflowEdge): FlowEdge {
  const data = {
    ...(edge.when ? { when: edge.when } : {}),
    ...(edge.max ? { max: edge.max } : {}),
  };
  return {
    id: edge.id,
    source: edge.from,
    target: edge.to,
    data,
    label: edgeLabel(data),
    type: 'smoothstep',
    markerEnd: { type: MarkerType.ArrowClosed },
  };
}

export function toFlow(graph: WorkflowGraph): { nodes: FlowNode[]; edges: FlowEdge[] } {
  return {
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      type: 'workflow',
      position: node.position,
      data: { node },
      deletable: node.kind === 'step' || node.kind === 'wait',
    })),
    edges: graph.edges.map(toFlowEdge),
  };
}

export function fromFlow(
  nodes: FlowNode[],
  edges: FlowEdge[],
  rest: Pick<WorkflowGraph, 'maxSteps' | 'vars'> = {},
): WorkflowGraph {
  return {
    nodes: nodes.map((flow) => ({
      ...flow.data.node,
      position: { x: Math.round(flow.position.x), y: Math.round(flow.position.y) },
    })),
    edges: edges.map((edge) => ({
      id: edge.id,
      from: edge.source,
      to: edge.target,
      ...(edge.data?.when ? { when: edge.data.when } : {}),
      ...(edge.data?.max ? { max: edge.data.max } : {}),
    })),
    ...(rest.maxSteps ? { maxSteps: rest.maxSteps } : {}),
    ...(rest.vars && Object.keys(rest.vars).length ? { vars: rest.vars } : {}),
  };
}

/** A node id not yet used. */
export const freshId = (prefix: string, taken: { id: string }[]) => {
  let index = taken.length + 1;
  while (taken.some((entry) => entry.id === `${prefix}-${index}`)) index++;
  return `${prefix}-${index}`;
};

/** A title not yet used, so `{{Title.text}}` stays unambiguous. */
export function freshTitle(base: string, nodes: FlowNode[]) {
  const used = new Set(
    nodes.map((flow) => ('title' in flow.data.node ? flow.data.node.title : '')),
  );
  let index = 1;
  while (used.has(`${base} ${index}`)) index++;
  return `${base} ${index}`;
}

export function newNode(kind: 'step' | 'wait', nodes: FlowNode[], at: { x: number; y: number }) {
  const id = freshId(kind, nodes);
  const node: WorkflowNode =
    kind === 'step'
      ? { id, kind, title: freshTitle('Step', nodes), prompt: '', position: at }
      : {
          id,
          kind,
          title: freshTitle('Check', nodes),
          prompt: 'Is this good?',
          outcomes: ['Yes', 'Redo'],
          position: at,
        };
  return { id, type: 'workflow', position: at, data: { node }, deletable: true } satisfies FlowNode;
}

/** The outcome names an edge from this node may wait for. */
export const outcomesOf = (node: WorkflowNode | undefined) =>
  node && (node.kind === 'step' || node.kind === 'wait') ? (node.outcomes ?? []) : [];

export { edgeLabel };

<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { ArrowLeft, Download, Hand, Sparkles } from '@lucide/svelte';
  import {
    Background,
    Controls,
    SvelteFlow,
    MarkerType,
    type Connection,
    type OnSelectionChange,
  } from '@xyflow/svelte';
  import '@xyflow/svelte/dist/style.css';
  import {
    graphProblems,
    type StepNode,
    type WaitNode,
    type Workflow,
  } from '@crewstead/core/protocol';
  import { fileName, saveFile } from '#lib/download.ts';
  import { workflowFile, workflows } from './api.ts';
  import FlowNodeView from './FlowNode.svelte';
  import NodeFields from './NodeFields.svelte';
  import EdgeFields from './EdgeFields.svelte';
  import VarFields from './VarFields.svelte';
  import {
    edgeLabel,
    freshId,
    fromFlow,
    newNode,
    outcomesOf,
    toFlow,
    type FlowEdge,
    type FlowNode,
  } from './graph-flow.ts';
  import '@crewstead/ui/connections.css';
  import '@crewstead/ui/switch.css';
  import '@crewstead/ui/workflows.css';
  let { id }: { id: string } = $props();
  const back = resolve('/settings?tab=workflows');
  const nodeTypes = { workflow: FlowNodeView };
  let workflow = $state.raw<Workflow>();
  let name = $state('');
  let nodes = $state.raw<FlowNode[]>([]);
  let edges = $state.raw<FlowEdge[]>([]);
  let selected = $state<{ node?: string; edge?: string }>({});
  let error = $state('');
  let saved = $state(true);
  let busy = $state(false);
  let confirming = $state(false);
  let vars = $state.raw<Record<string, string>>({});
  const graph = $derived(fromFlow(nodes, edges, { maxSteps: workflow?.graph.maxSteps, vars }));
  const problems = $derived(graphProblems(graph));
  const node = $derived(nodes.find((flow) => flow.id === selected.node)?.data.node);
  const edge = $derived(edges.find((flow) => flow.id === selected.edge));
  onMount(async () => {
    try {
      workflow = await workflows.get(id);
      name = workflow.name;
      ({ nodes, edges } = toFlow(workflow.graph));
      vars = workflow.graph.vars ?? {};
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not load the workflow';
    }
  });
  const edited = () => (saved = false);
  function add(kind: 'step' | 'wait') {
    const right = Math.max(0, ...nodes.map((flow) => flow.position.x));
    const made = newNode(kind, nodes, { x: right - 40, y: 260 });
    nodes = [...nodes, made];
    selected = { node: made.id };
    edited();
  }
  function changeNode(next: StepNode | WaitNode) {
    nodes = nodes.map((flow) => (flow.id === next.id ? { ...flow, data: { node: next } } : flow));
    edited();
  }
  function changeEdge(data: { when?: string; max?: number }) {
    edges = edges.map((flow) =>
      flow.id === selected.edge ? { ...flow, data, label: edgeLabel(data) } : flow,
    );
    edited();
  }
  function connect(connection: Connection) {
    // Svelte Flow has already added the edge; give it our id and look.
    edges = edges.map((flow) =>
      flow.source === connection.source && flow.target === connection.target && !flow.data
        ? {
            ...flow,
            id: freshId('e', edges),
            data: {},
            markerEnd: { type: MarkerType.ArrowClosed },
          }
        : flow,
    );
    edited();
  }
  const select: OnSelectionChange<FlowNode, FlowEdge> = ({ nodes: picked, edges: lines }) => {
    selected = picked[0] ? { node: picked[0].id } : lines[0] ? { edge: lines[0].id } : {};
  };
  async function save() {
    busy = true;
    error = '';
    try {
      workflow = await workflows.update(id, { name: name.trim() || 'Workflow', graph });
      saved = true;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not save';
    } finally {
      busy = false;
    }
  }
  function exportWorkflow() {
    const named = name.trim() || 'Workflow';
    const fields = { name: named, description: workflow?.description, graph };
    saveFile(fileName(named, '.workflow.json'), workflowFile(fields), 'application/json');
  }
  async function removeWorkflow() {
    busy = true;
    try {
      await workflows.remove(id);
      await goto(back);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not delete';
      busy = false;
    }
  }
</script>

<div class="wf-page">
  <header class="wf-head">
    <a class="icon-button" href={back} aria-label="Workflows" title="Workflows"
      ><ArrowLeft size={16} /></a
    >
    <input
      class="wf-name"
      aria-label="Workflow name"
      bind:value={name}
      maxlength="80"
      oninput={edited}
    />
    <button type="button" class="button subtle small" onclick={() => add('step')}
      ><Sparkles size={14} />Step</button
    >
    <button type="button" class="button subtle small" onclick={() => add('wait')}
      ><Hand size={14} />Ask me</button
    >
    <span class="wf-head-gap"></span>
    <button type="button" class="button subtle small" disabled={!workflow} onclick={exportWorkflow}
      ><Download size={14} />Export</button
    >
    {#if confirming}<button
        type="button"
        class="button subtle small danger"
        disabled={busy}
        onclick={removeWorkflow}>Delete workflow</button
      >{:else}<button type="button" class="button subtle small" onclick={() => (confirming = true)}
        >Delete</button
      >{/if}
    <button
      type="button"
      class="button primary small"
      disabled={busy || saved || !!problems.length || !workflow}
      title={problems[0]}
      onclick={save}>{saved ? 'Saved' : 'Save'}</button
    >
  </header>
  {#if error}<p class="error-banner" role="alert">{error}</p>{/if}
  {#if workflow && problems.length && !saved}<p class="wf-problem">{problems[0]}</p>{/if}
  <div class="wf-body">
    <div class="wf-canvas">
      {#if workflow}<SvelteFlow
          bind:nodes
          bind:edges
          {nodeTypes}
          fitView
          defaultEdgeOptions={{ type: 'smoothstep' }}
          deleteKey={['Delete', 'Backspace']}
          onconnect={connect}
          onselectionchange={select}
          onnodedragstop={edited}
          ondelete={edited}
        >
          <Background />
          <Controls showLock={false} />
        </SvelteFlow>{/if}
    </div>
    {#if node && (node.kind === 'step' || node.kind === 'wait')}
      <aside class="wf-side" aria-label="Step">
        {#key node.id}<NodeFields
            {node}
            change={changeNode}
            remove={() => {
              nodes = nodes.filter((flow) => flow.id !== node.id);
              edges = edges.filter((flow) => flow.source !== node.id && flow.target !== node.id);
              selected = {};
              edited();
            }}
          />{/key}
      </aside>
    {:else if edge}
      <aside class="wf-side" aria-label="Arrow">
        {#key edge.id}<EdgeFields
            {edge}
            outcomes={outcomesOf(nodes.find((flow) => flow.id === edge.source)?.data.node)}
            change={changeEdge}
            remove={() => {
              edges = edges.filter((flow) => flow.id !== edge.id);
              selected = {};
              edited();
            }}
          />{/key}
      </aside>
    {:else if workflow}
      <aside class="wf-side" aria-label="Variables">
        <VarFields
          {vars}
          change={(next) => {
            vars = next;
            edited();
          }}
        />
      </aside>
    {/if}
  </div>
</div>

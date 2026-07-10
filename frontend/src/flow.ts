import type { Node, Edge } from '@xyflow/react'
import type {
  Flow,
  FlowNode,
  FlowEdge,
  NodeType,
  AnyNodeData,
  NodeRunState,
} from './types.ts'

// React Flow node data = the domain data widened to a record, plus a transient
// runState used only for live-execution UI (stripped on serialization).
export type AppNodeData = Record<string, unknown> & {
  runState?: NodeRunState
}

export type AppNode = Node<AppNodeData, NodeType>
export type AppEdge = Edge

export interface FlowMeta {
  id?: string
  name: string
}

// Fields that live on React Flow nodes but must never be written to Flow JSON.
function stripRunState(data: AppNodeData): AnyNodeData {
  const clone: Record<string, unknown> = { ...data }
  delete clone.runState
  return clone as AnyNodeData
}

/** Serialize the React Flow graph into the authoritative Flow JSON shape. */
export function toFlowJson(
  nodes: AppNode[],
  edges: AppEdge[],
  meta: FlowMeta,
): Flow {
  const flowNodes: FlowNode[] = nodes.map((n) => ({
    id: n.id,
    type: (n.type ?? 'request') as NodeType,
    position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
    data: stripRunState(n.data),
  }))

  const flowEdges: FlowEdge[] = edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    // Contract requires explicit handle ids. Defaults are the single-handle case.
    sourceHandle: e.sourceHandle ?? 'out',
    targetHandle: e.targetHandle ?? 'in',
  }))

  return {
    ...(meta.id ? { id: meta.id } : {}),
    name: meta.name,
    nodes: flowNodes,
    edges: flowEdges,
  }
}

/** Rehydrate a Flow JSON document into React Flow nodes + edges. */
export function fromFlowJson(flow: Flow): {
  nodes: AppNode[]
  edges: AppEdge[]
  meta: FlowMeta
} {
  const nodes: AppNode[] = (flow.nodes ?? []).map((n) => ({
    id: n.id,
    type: n.type,
    position: n.position ?? { x: 0, y: 0 },
    data: { ...(n.data as Record<string, unknown>), runState: 'idle' },
  }))

  const edges: AppEdge[] = (flow.edges ?? []).map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle,
    targetHandle: e.targetHandle,
  }))

  return { nodes, edges, meta: { id: flow.id, name: flow.name } }
}

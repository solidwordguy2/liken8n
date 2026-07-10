// Domain types mirroring CONTRACT.md exactly.

export type NodeType =
  | 'start'
  | 'request'
  | 'condition'
  | 'extract'
  | 'setVar'
  | 'delay'

export type HttpMethod =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'DELETE'
  | 'PATCH'
  | 'HEAD'
  | 'OPTIONS'

export interface HeaderRow {
  name: string
  value: string
}

export interface StartData {
  [k: string]: never
}

export interface RequestData {
  method: HttpMethod
  url: string
  headers: HeaderRow[]
  body: string
}

export type ConditionMatch = 'all' | 'any'

export type CheckSource =
  | 'status'
  | 'body'
  | 'header'
  | 'responseTimeMs'
  | 'variable'

export type CheckOp =
  | 'equals'
  | 'notEquals'
  | 'contains'
  | 'notContains'
  | 'regex'
  | 'gt'
  | 'lt'
  | 'exists'
  | 'startsWith'
  | 'endsWith'

export interface Check {
  source: CheckSource
  op: CheckOp
  value?: string
  headerName?: string // when source === 'header'
  name?: string // when source === 'variable'
}

export interface ConditionData {
  match: ConditionMatch
  checks: Check[]
}

export type ExtractSource = 'body' | 'header' | 'status'
export type ExtractUsing = 'regex' | 'jsonpath' | 'header'

export interface Extraction {
  name: string
  source: ExtractSource
  using: ExtractUsing
  expr: string
  group?: number // for regex
}

export interface ExtractData {
  extractions: Extraction[]
}

export interface Assignment {
  name: string
  value: string
}

export interface SetVarData {
  assignments: Assignment[]
}

export interface DelayData {
  ms: number
}

export type NodeDataMap = {
  start: Record<string, never>
  request: RequestData
  condition: ConditionData
  extract: ExtractData
  setVar: SetVarData
  delay: DelayData
}

// A generic bag used inside React Flow node.data. We keep the concrete union
// available via helpers but store a widened record so React Flow is happy.
export type AnyNodeData =
  | Record<string, never>
  | RequestData
  | ConditionData
  | ExtractData
  | SetVarData
  | DelayData

// ---- Flow JSON (persisted + sent to /api/run) ----

export interface FlowNode {
  id: string
  type: NodeType
  position: { x: number; y: number }
  data: AnyNodeData
}

export interface FlowEdge {
  id: string
  source: string
  target: string
  sourceHandle: string
  targetHandle: string
}

export interface Flow {
  id?: string
  name: string
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export interface FlowSummary {
  id: string
  name: string
}

// ---- WebSocket events ----

export type RunStatus = 'ok' | 'error' | 'skipped'

export interface NodeOutput {
  status?: number
  timeMs?: number
  bodyPreview?: string
  vars?: Record<string, string>
}

export interface NodeStartEvent {
  type: 'nodeStart'
  runId: string
  nodeId: string
}

export interface NodeDoneEvent {
  type: 'nodeDone'
  runId: string
  nodeId: string
  status: RunStatus
  output?: NodeOutput
  message?: string
}

export interface BranchEvent {
  type: 'branch'
  runId: string
  nodeId: string
  taken: 'true' | 'false'
}

export interface LogEvent {
  type: 'log'
  runId: string
  level: 'info' | 'warn' | 'error'
  message: string
}

export interface RunDoneEvent {
  type: 'runDone'
  runId: string
  status: 'ok' | 'error'
  message?: string
}

export type WsEvent =
  | NodeStartEvent
  | NodeDoneEvent
  | BranchEvent
  | LogEvent
  | RunDoneEvent

// ---- Per-node execution UI state ----
export type NodeRunState = 'idle' | 'running' | 'ok' | 'error' | 'skipped'

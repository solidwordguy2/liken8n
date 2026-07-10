import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  MarkerType,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Connection,
  type OnSelectionChangeParams,
  type DefaultEdgeOptions,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import type { AppNode, AppEdge } from './flow.ts'
import { toFlowJson, fromFlowJson } from './flow.ts'
import type {
  NodeType,
  AnyNodeData,
  FlowSummary,
  WsEvent,
  NodeRunState,
} from './types.ts'
import { NODE_META, defaultData } from './nodeMeta.ts'
import { nodeTypes } from './nodes/index.ts'
import { Palette, DND_MIME } from './Palette.tsx'
import { ConfigPanel } from './ConfigPanel.tsx'
import { Toolbar } from './Toolbar.tsx'
import { ExecutionConsole, type ConsoleEntry } from './ExecutionConsole.tsx'
import {
  listFlows,
  getFlow,
  createFlow,
  updateFlow,
  deleteFlow,
  runFlow,
  RunSocket,
} from './api.ts'

let idSeq = 1
function newNodeId(type: NodeType): string {
  return `${type}_${idSeq++}_${Math.random().toString(36).slice(2, 6)}`
}

const defaultEdgeOptions: DefaultEdgeOptions = {
  markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
}

function initialNodes(): AppNode[] {
  return [
    {
      id: newNodeId('start'),
      type: 'start',
      position: { x: 80, y: 200 },
      data: { runState: 'idle' },
    },
  ]
}

function nowTime(): string {
  return new Date().toLocaleTimeString(undefined, { hour12: false })
}

function FlowEditor() {
  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>(
    initialNodes(),
  )
  const [edges, setEdges, onEdgesChange] = useEdgesState<AppEdge>([])
  const [flowName, setFlowName] = useState('Untitled flow')
  const [flowId, setFlowId] = useState<string | undefined>(undefined)
  const [flows, setFlows] = useState<FlowSummary[]>([])
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [entries, setEntries] = useState<ConsoleEntry[]>([])
  const [consoleOpen, setConsoleOpen] = useState(true)
  const [wsOpen, setWsOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [saving, setSaving] = useState(false)

  const { screenToFlowPosition } = useReactFlow()

  const runIdRef = useRef<string | null>(null)
  const nodesRef = useRef<AppNode[]>(nodes)
  const socketRef = useRef<RunSocket | null>(null)
  const entryId = useRef(0)

  useEffect(() => {
    nodesRef.current = nodes
  }, [nodes])

  const labelFor = useCallback((nodeId: string): string => {
    const n = nodesRef.current.find((x) => x.id === nodeId)
    const type = (n?.type ?? 'request') as NodeType
    return `${NODE_META[type].label} · ${nodeId}`
  }, [])

  const addEntry = useCallback((e: Omit<ConsoleEntry, 'id' | 'time'>) => {
    setEntries((prev) => [
      ...prev,
      { ...e, id: entryId.current++, time: nowTime() },
    ])
  }, [])

  const setNodeRunState = useCallback(
    (nodeId: string, runState: NodeRunState) => {
      setNodes((ns) =>
        ns.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, runState } }
            : n,
        ),
      )
    },
    [setNodes],
  )

  const resetRunStates = useCallback(() => {
    setNodes((ns) =>
      ns.map((n) => ({ ...n, data: { ...n.data, runState: 'idle' } })),
    )
    setEdges((es) =>
      es.map((e) => ({ ...e, animated: false, className: undefined })),
    )
  }, [setNodes, setEdges])

  // ---- WebSocket wiring (once) ----
  const handleEvent = useCallback(
    (ev: WsEvent) => {
      if (runIdRef.current && 'runId' in ev && ev.runId !== runIdRef.current) {
        return
      }
      switch (ev.type) {
        case 'nodeStart':
          setNodeRunState(ev.nodeId, 'running')
          addEntry({ kind: 'nodeStart', nodeId: ev.nodeId, nodeLabel: labelFor(ev.nodeId) })
          break
        case 'nodeDone':
          setNodeRunState(ev.nodeId, ev.status)
          addEntry({
            kind: 'nodeDone',
            nodeId: ev.nodeId,
            nodeLabel: labelFor(ev.nodeId),
            status: ev.status,
            output: ev.output,
            message: ev.message,
          })
          break
        case 'branch': {
          setEdges((es) =>
            es.map((e) =>
              e.source === ev.nodeId && e.sourceHandle === ev.taken
                ? {
                    ...e,
                    animated: true,
                    className:
                      ev.taken === 'true' ? 'ln-edge-true' : 'ln-edge-false',
                  }
                : e,
            ),
          )
          addEntry({
            kind: 'branch',
            nodeId: ev.nodeId,
            nodeLabel: labelFor(ev.nodeId),
            taken: ev.taken,
          })
          break
        }
        case 'log':
          addEntry({ kind: 'log', level: ev.level, message: ev.message })
          break
        case 'runDone':
          addEntry({ kind: 'runDone', status: ev.status, message: ev.message })
          setRunning(false)
          runIdRef.current = null
          break
      }
    },
    [addEntry, labelFor, setEdges, setNodeRunState],
  )

  const handleEventRef = useRef(handleEvent)
  useEffect(() => {
    handleEventRef.current = handleEvent
  }, [handleEvent])

  useEffect(() => {
    const sock = new RunSocket()
    socketRef.current = sock
    const offEv = sock.onEvent((ev) => handleEventRef.current(ev))
    const offStatus = sock.onStatus(setWsOpen)
    sock.connect()
    return () => {
      offEv()
      offStatus()
      sock.close()
    }
  }, [])

  // ---- Flow list (non-fatal if backend is down) ----
  const refreshFlows = useCallback(async () => {
    try {
      setFlows(await listFlows())
    } catch {
      setFlows([])
    }
  }, [])

  useEffect(() => {
    void refreshFlows()
  }, [refreshFlows])

  // ---- Node add / drop ----
  const addNode = useCallback(
    (type: NodeType, position: { x: number; y: number }) => {
      const node: AppNode = {
        id: newNodeId(type),
        type,
        position,
        data: { ...(defaultData(type) as Record<string, unknown>), runState: 'idle' },
      }
      setNodes((ns) => ns.concat(node))
      setSelectedNodeId(node.id)
    },
    [setNodes],
  )

  const addNodeCenter = useCallback(
    (type: NodeType) => {
      const pos = screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      })
      addNode(type, {
        x: pos.x + (Math.random() - 0.5) * 40,
        y: pos.y + (Math.random() - 0.5) * 40,
      })
    },
    [addNode, screenToFlowPosition],
  )

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const type = e.dataTransfer.getData(DND_MIME) as NodeType
      if (!type || !NODE_META[type]) return
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY })
      addNode(type, position)
    },
    [addNode, screenToFlowPosition],
  )

  const onConnect = useCallback(
    (conn: Connection) => setEdges((es) => addEdge(conn, es)),
    [setEdges],
  )

  const onSelectionChange = useCallback((params: OnSelectionChangeParams) => {
    setSelectedNodeId(params.nodes.length ? params.nodes[0].id : null)
  }, [])

  const updateNodeData = useCallback(
    (nodeId: string, data: AnyNodeData) => {
      setNodes((ns) =>
        ns.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                data: {
                  ...(data as Record<string, unknown>),
                  runState: n.data.runState,
                },
              }
            : n,
        ),
      )
    },
    [setNodes],
  )

  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((ns) => ns.filter((n) => n.id !== nodeId))
      setEdges((es) =>
        es.filter((e) => e.source !== nodeId && e.target !== nodeId),
      )
      setSelectedNodeId((cur) => (cur === nodeId ? null : cur))
    },
    [setNodes, setEdges],
  )

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  )

  // ---- Toolbar actions ----
  const onNew = useCallback(() => {
    setNodes(initialNodes())
    setEdges([])
    setFlowId(undefined)
    setFlowName('Untitled flow')
    setSelectedNodeId(null)
    setEntries([])
  }, [setNodes, setEdges])

  const onSave = useCallback(async () => {
    setSaving(true)
    try {
      const flow = toFlowJson(nodes, edges, { id: flowId, name: flowName })
      const saved = flowId
        ? await updateFlow(flowId, flow)
        : await createFlow(flow)
      if (saved.id) setFlowId(saved.id)
      if (saved.name) setFlowName(saved.name)
      await refreshFlows()
    } catch (err) {
      addEntry({
        kind: 'log',
        level: 'error',
        message: `Save failed: ${(err as Error).message}`,
      })
    } finally {
      setSaving(false)
    }
  }, [nodes, edges, flowId, flowName, refreshFlows, addEntry])

  const onOpen = useCallback(
    async (id: string) => {
      try {
        const flow = await getFlow(id)
        const { nodes: n, edges: e, meta } = fromFlowJson(flow)
        setNodes(n)
        setEdges(e)
        setFlowId(meta.id)
        setFlowName(meta.name)
        setSelectedNodeId(null)
        setEntries([])
      } catch (err) {
        addEntry({
          kind: 'log',
          level: 'error',
          message: `Open failed: ${(err as Error).message}`,
        })
      }
    },
    [setNodes, setEdges, addEntry],
  )

  const onDeleteFlow = useCallback(async () => {
    if (!flowId) return
    try {
      await deleteFlow(flowId)
      onNew()
      await refreshFlows()
    } catch (err) {
      addEntry({
        kind: 'log',
        level: 'error',
        message: `Delete failed: ${(err as Error).message}`,
      })
    }
  }, [flowId, onNew, refreshFlows, addEntry])

  const onRun = useCallback(async () => {
    resetRunStates()
    setEntries([])
    setConsoleOpen(true)
    setRunning(true)
    try {
      const flow = toFlowJson(nodes, edges, { id: flowId, name: flowName })
      const { runId } = await runFlow(flow)
      runIdRef.current = runId
      addEntry({
        kind: 'log',
        level: 'info',
        message: `Run started (runId ${runId})`,
      })
    } catch (err) {
      addEntry({
        kind: 'log',
        level: 'error',
        message: `Run failed: ${(err as Error).message}`,
      })
      setRunning(false)
      runIdRef.current = null
    }
  }, [nodes, edges, flowId, flowName, resetRunStates, addEntry])

  return (
    <div className="ln-app">
      <Toolbar
        name={flowName}
        flowId={flowId}
        flows={flows}
        wsOpen={wsOpen}
        running={running}
        saving={saving}
        onNameChange={setFlowName}
        onNew={onNew}
        onSave={onSave}
        onOpen={onOpen}
        onRefreshFlows={refreshFlows}
        onDeleteFlow={onDeleteFlow}
        onRun={onRun}
      />
      <div className="ln-main">
        <Palette onAdd={addNodeCenter} />
        <div className="ln-canvas" onDrop={onDrop} onDragOver={onDragOver}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onSelectionChange={onSelectionChange}
            nodeTypes={nodeTypes}
            defaultEdgeOptions={defaultEdgeOptions}
            deleteKeyCode={['Delete', 'Backspace']}
            fitView
            proOptions={{ hideAttribution: true }}
            colorMode="dark"
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
            <Controls />
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) =>
                NODE_META[(n.type ?? 'request') as NodeType]?.color ?? '#888'
              }
              maskColor="rgba(10,12,16,0.6)"
            />
          </ReactFlow>
          <ExecutionConsole
            entries={entries}
            open={consoleOpen}
            onToggle={() => setConsoleOpen((v) => !v)}
            onClear={() => setEntries([])}
          />
        </div>
        <ConfigPanel
          node={selectedNode}
          onChange={updateNodeData}
          onDelete={deleteNode}
        />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ReactFlowProvider>
      <FlowEditor />
    </ReactFlowProvider>
  )
}

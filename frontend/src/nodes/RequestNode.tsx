import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { AppNode } from '../flow.ts'
import type { RequestData, NodeRunState } from '../types.ts'
import { NodeShell } from './NodeShell.tsx'

function hostOf(url: string): string {
  try {
    return new URL(url).host || url
  } catch {
    return url || '—'
  }
}

export function RequestNode({ data, selected }: NodeProps<AppNode>) {
  const d = data as unknown as RequestData
  return (
    <NodeShell
      type="request"
      selected={selected}
      runState={data.runState as NodeRunState | undefined}
    >
      <div className="ln-node-summary">
        <span className="ln-method">{d.method}</span>
        <span className="ln-host">{hostOf(d.url)}</span>
      </div>
      <Handle type="target" position={Position.Left} id="in" />
      <Handle type="source" position={Position.Right} id="out" />
    </NodeShell>
  )
}

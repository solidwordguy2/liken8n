import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { AppNode } from '../flow.ts'
import type { DelayData, NodeRunState } from '../types.ts'
import { NodeShell } from './NodeShell.tsx'

export function DelayNode({ data, selected }: NodeProps<AppNode>) {
  const d = data as unknown as DelayData
  return (
    <NodeShell
      type="delay"
      selected={selected}
      runState={data.runState as NodeRunState | undefined}
    >
      <div className="ln-node-summary">
        wait <span className="ln-pill">{d.ms} ms</span>
      </div>
      <Handle type="target" position={Position.Left} id="in" />
      <Handle type="source" position={Position.Right} id="out" />
    </NodeShell>
  )
}

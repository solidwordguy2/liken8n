import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { AppNode } from '../flow.ts'
import type { NodeRunState } from '../types.ts'
import { NodeShell } from './NodeShell.tsx'

export function StartNode({ data, selected }: NodeProps<AppNode>) {
  return (
    <NodeShell
      type="start"
      selected={selected}
      runState={data.runState as NodeRunState | undefined}
    >
      <div className="ln-node-summary">Flow entry point</div>
      <Handle type="source" position={Position.Right} id="out" />
    </NodeShell>
  )
}

import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { AppNode } from '../flow.ts'
import type { ConditionData, NodeRunState } from '../types.ts'
import { NodeShell } from './NodeShell.tsx'

export function ConditionNode({ data, selected }: NodeProps<AppNode>) {
  const d = data as unknown as ConditionData
  const n = d.checks?.length ?? 0
  return (
    <NodeShell
      type="condition"
      selected={selected}
      runState={data.runState as NodeRunState | undefined}
    >
      <div className="ln-node-summary">
        match <span className="ln-pill">{d.match}</span> of{' '}
        <span className="ln-pill">
          {n} check{n === 1 ? '' : 's'}
        </span>
      </div>
      <Handle type="target" position={Position.Left} id="in" />
      <Handle
        type="source"
        position={Position.Right}
        id="true"
        className="ln-handle-true"
        style={{ top: '38%' }}
      />
      <span className="ln-handle-label ln-handle-label-true">✓</span>
      <Handle
        type="source"
        position={Position.Right}
        id="false"
        className="ln-handle-false"
        style={{ top: '72%' }}
      />
      <span className="ln-handle-label ln-handle-label-false">✗</span>
    </NodeShell>
  )
}

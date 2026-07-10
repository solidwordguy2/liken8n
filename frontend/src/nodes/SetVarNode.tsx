import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { AppNode } from '../flow.ts'
import type { SetVarData, NodeRunState } from '../types.ts'
import { NodeShell } from './NodeShell.tsx'

export function SetVarNode({ data, selected }: NodeProps<AppNode>) {
  const d = data as unknown as SetVarData
  const names = (d.assignments ?? []).map((a) => a.name).filter(Boolean)
  return (
    <NodeShell
      type="setVar"
      selected={selected}
      runState={data.runState as NodeRunState | undefined}
    >
      <div className="ln-node-summary">
        {names.length ? (
          names.slice(0, 3).map((nm) => (
            <span key={nm} className="ln-pill">
              {nm}
            </span>
          ))
        ) : (
          <span className="ln-muted">no assignments</span>
        )}
        {names.length > 3 && <span className="ln-muted">+{names.length - 3}</span>}
      </div>
      <Handle type="target" position={Position.Left} id="in" />
      <Handle type="source" position={Position.Right} id="out" />
    </NodeShell>
  )
}

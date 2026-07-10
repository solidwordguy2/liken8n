import type { ReactNode } from 'react'
import type { NodeType, NodeRunState } from '../types.ts'
import { NODE_META } from '../nodeMeta.ts'

interface NodeShellProps {
  type: NodeType
  selected?: boolean
  runState?: NodeRunState
  children: ReactNode
}

/**
 * Shared visual frame for every custom node: colored header, selection ring,
 * and live-execution state styling (running / ok / error / skipped).
 */
export function NodeShell({
  type,
  selected,
  runState = 'idle',
  children,
}: NodeShellProps) {
  const meta = NODE_META[type]
  const classes = ['ln-node', `ln-run-${runState}`]
  if (selected) classes.push('ln-node-selected')

  return (
    <div
      className={classes.join(' ')}
      style={{ ['--node-color' as string]: meta.color }}
    >
      <div className="ln-node-header">
        <span className="ln-node-dot" />
        <span className="ln-node-title">{meta.label}</span>
        {runState === 'running' && <span className="ln-node-spinner" />}
        {runState === 'ok' && <span className="ln-badge ln-badge-ok">✓</span>}
        {runState === 'error' && (
          <span className="ln-badge ln-badge-err">✕</span>
        )}
        {runState === 'skipped' && (
          <span className="ln-badge ln-badge-skip">–</span>
        )}
      </div>
      <div className="ln-node-body">{children}</div>
    </div>
  )
}

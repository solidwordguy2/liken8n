import { useState } from 'react'
import type { NodeOutput, RunStatus } from './types.ts'

export interface ConsoleEntry {
  id: number
  kind: 'nodeStart' | 'nodeDone' | 'branch' | 'log' | 'runDone'
  time: string
  nodeId?: string
  nodeLabel?: string
  status?: RunStatus | 'ok' | 'error'
  level?: 'info' | 'warn' | 'error'
  message?: string
  taken?: 'true' | 'false'
  output?: NodeOutput
}

interface ExecutionConsoleProps {
  entries: ConsoleEntry[]
  open: boolean
  onToggle: () => void
  onClear: () => void
}

export function ExecutionConsole({
  entries,
  open,
  onToggle,
  onClear,
}: ExecutionConsoleProps) {
  return (
    <div className={'ln-console ' + (open ? 'ln-console-open' : '')}>
      <div className="ln-console-bar" onClick={onToggle}>
        <span className="ln-console-title">
          Execution log{' '}
          <span className="ln-console-count">{entries.length}</span>
        </span>
        <div className="ln-console-actions">
          <button
            className="ln-btn ln-btn-sm"
            onClick={(e) => {
              e.stopPropagation()
              onClear()
            }}
          >
            Clear
          </button>
          <span className="ln-console-chevron">{open ? '▾' : '▴'}</span>
        </div>
      </div>
      {open && (
        <div className="ln-console-body">
          {entries.length === 0 && (
            <div className="ln-console-empty">
              No events yet. Press Run to execute the flow.
            </div>
          )}
          {entries.map((e) => (
            <ConsoleRow key={e.id} entry={e} />
          ))}
        </div>
      )}
    </div>
  )
}

function ConsoleRow({ entry }: { entry: ConsoleEntry }) {
  const [expanded, setExpanded] = useState(false)
  const label = entry.nodeLabel ?? entry.nodeId ?? ''

  if (entry.kind === 'log') {
    return (
      <div className={'ln-log-row ln-lvl-' + (entry.level ?? 'info')}>
        <span className="ln-log-time">{entry.time}</span>
        <span className="ln-log-tag">log</span>
        <span className="ln-log-msg">{entry.message}</span>
      </div>
    )
  }

  if (entry.kind === 'runDone') {
    return (
      <div className={'ln-log-row ln-run-done ln-status-' + entry.status}>
        <span className="ln-log-time">{entry.time}</span>
        <span className="ln-log-tag">runDone</span>
        <span className="ln-log-msg">
          Run finished — {entry.status}
          {entry.message ? `: ${entry.message}` : ''}
        </span>
      </div>
    )
  }

  if (entry.kind === 'nodeStart') {
    return (
      <div className="ln-log-row ln-node-start">
        <span className="ln-log-time">{entry.time}</span>
        <span className="ln-log-tag">start</span>
        <span className="ln-log-msg">
          <b>{label}</b> running…
        </span>
      </div>
    )
  }

  if (entry.kind === 'branch') {
    return (
      <div className="ln-log-row ln-branch">
        <span className="ln-log-time">{entry.time}</span>
        <span className="ln-log-tag">branch</span>
        <span className="ln-log-msg">
          <b>{label}</b> took{' '}
          <span
            className={
              'ln-branch-tag ' +
              (entry.taken === 'true' ? 'ln-true' : 'ln-false')
            }
          >
            {entry.taken === 'true' ? '✓ true' : '✗ false'}
          </span>
        </span>
      </div>
    )
  }

  // nodeDone
  const out = entry.output
  const vars = out?.vars ? Object.entries(out.vars) : []
  const hasBody = !!out?.bodyPreview
  return (
    <div className={'ln-log-row ln-node-done ln-status-' + entry.status}>
      <span className="ln-log-time">{entry.time}</span>
      <span className={'ln-log-tag ln-tag-' + entry.status}>
        {entry.status}
      </span>
      <div className="ln-log-main">
        <div className="ln-log-msg">
          <b>{label}</b>
          {out?.status !== undefined && (
            <span className="ln-chip">HTTP {out.status}</span>
          )}
          {out?.timeMs !== undefined && (
            <span className="ln-chip">{out.timeMs} ms</span>
          )}
          {entry.message && (
            <span className="ln-err-msg">{entry.message}</span>
          )}
          {hasBody && (
            <button
              className="ln-btn ln-btn-sm ln-expand"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? 'Hide body' : 'Body'}
            </button>
          )}
        </div>
        {vars.length > 0 && (
          <div className="ln-vars">
            {vars.map(([k, v]) => (
              <span key={k} className="ln-var">
                <b>{k}</b>=<span className="ln-var-val">{v}</span>
              </span>
            ))}
          </div>
        )}
        {expanded && hasBody && (
          <pre className="ln-body-preview">{out?.bodyPreview}</pre>
        )}
      </div>
    </div>
  )
}

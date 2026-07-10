import { useEffect, useRef, useState } from 'react'
import type { FlowSummary } from './types.ts'

interface ToolbarProps {
  name: string
  flowId?: string
  flows: FlowSummary[]
  wsOpen: boolean
  running: boolean
  saving: boolean
  onNameChange: (name: string) => void
  onNew: () => void
  onSave: () => void
  onOpen: (id: string) => void
  onRefreshFlows: () => void
  onDeleteFlow: () => void
  onRun: () => void
}

export function Toolbar({
  name,
  flowId,
  flows,
  wsOpen,
  running,
  saving,
  onNameChange,
  onNew,
  onSave,
  onOpen,
  onRefreshFlows,
  onDeleteFlow,
  onRun,
}: ToolbarProps) {
  const [openMenu, setOpenMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!openMenu) return
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(false)
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [openMenu])

  return (
    <header className="ln-toolbar">
      <div className="ln-brand">
        <span className="ln-brand-mark">⚡</span>
        <span className="ln-brand-name">liken8n</span>
      </div>

      <input
        className="ln-name-input"
        value={name}
        placeholder="Flow name"
        onChange={(e) => onNameChange(e.target.value)}
      />

      <div className="ln-toolbar-group">
        <button className="ln-btn" onClick={onNew}>
          New
        </button>
        <button className="ln-btn" onClick={onSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>

        <div className="ln-menu-wrap" ref={menuRef}>
          <button
            className="ln-btn"
            onClick={() => {
              if (!openMenu) onRefreshFlows()
              setOpenMenu((v) => !v)
            }}
          >
            Open ▾
          </button>
          {openMenu && (
            <div className="ln-menu">
              {flows.length === 0 && (
                <div className="ln-menu-empty">No saved flows</div>
              )}
              {flows.map((f) => (
                <button
                  key={f.id}
                  className={
                    'ln-menu-item' + (f.id === flowId ? ' ln-menu-active' : '')
                  }
                  onClick={() => {
                    onOpen(f.id)
                    setOpenMenu(false)
                  }}
                >
                  {f.name || '(untitled)'}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          className="ln-btn ln-btn-danger"
          onClick={onDeleteFlow}
          disabled={!flowId}
          title={flowId ? 'Delete this flow' : 'Save the flow first'}
        >
          Delete
        </button>
      </div>

      <div className="ln-toolbar-right">
        <span
          className={'ln-ws ' + (wsOpen ? 'ln-ws-on' : 'ln-ws-off')}
          title={wsOpen ? 'WebSocket connected' : 'WebSocket disconnected'}
        >
          ● {wsOpen ? 'live' : 'offline'}
        </span>
        <button
          className="ln-btn ln-btn-run"
          onClick={onRun}
          disabled={running}
        >
          {running ? '● Running…' : '▶ Run'}
        </button>
      </div>
    </header>
  )
}

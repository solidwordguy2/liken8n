import type { DragEvent } from 'react'
import type { NodeType } from './types.ts'
import { NODE_META, PALETTE_ORDER } from './nodeMeta.ts'

interface PaletteProps {
  onAdd: (type: NodeType) => void
}

export const DND_MIME = 'application/liken8n-node'

export function Palette({ onAdd }: PaletteProps) {
  const onDragStart = (ev: DragEvent<HTMLButtonElement>, type: NodeType) => {
    ev.dataTransfer.setData(DND_MIME, type)
    ev.dataTransfer.effectAllowed = 'move'
  }

  return (
    <aside className="ln-palette">
      <div className="ln-panel-title">Nodes</div>
      <div className="ln-palette-list">
        {PALETTE_ORDER.map((type) => {
          const meta = NODE_META[type]
          return (
            <button
              key={type}
              className="ln-palette-item"
              draggable
              onDragStart={(e) => onDragStart(e, type)}
              onClick={() => onAdd(type)}
              style={{ ['--node-color' as string]: meta.color }}
              title={`${meta.description} — click to add, or drag onto canvas`}
            >
              <span className="ln-palette-dot" />
              <span className="ln-palette-label">{meta.label}</span>
            </button>
          )
        })}
      </div>
      <div className="ln-palette-hint">
        Click to add at center, or drag onto the canvas.
      </div>
    </aside>
  )
}

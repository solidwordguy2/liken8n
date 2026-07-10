import type { AppNode } from './flow.ts'
import type {
  RequestData,
  ConditionData,
  ExtractData,
  SetVarData,
  DelayData,
  HttpMethod,
  HeaderRow,
  Check,
  CheckSource,
  CheckOp,
  Extraction,
  ExtractSource,
  ExtractUsing,
  Assignment,
  ConditionMatch,
  AnyNodeData,
} from './types.ts'
import { NODE_META } from './nodeMeta.ts'

const HTTP_METHODS: HttpMethod[] = [
  'GET',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
  'HEAD',
  'OPTIONS',
]
const CHECK_SOURCES: CheckSource[] = [
  'status',
  'body',
  'header',
  'responseTimeMs',
  'variable',
]
const CHECK_OPS: CheckOp[] = [
  'equals',
  'notEquals',
  'contains',
  'notContains',
  'regex',
  'gt',
  'lt',
  'exists',
  'startsWith',
  'endsWith',
]
const EXTRACT_SOURCES: ExtractSource[] = ['body', 'header', 'status']
const EXTRACT_USING: ExtractUsing[] = ['regex', 'jsonpath', 'header']

interface ConfigPanelProps {
  node: AppNode | null
  onChange: (nodeId: string, data: AnyNodeData) => void
  onDelete: (nodeId: string) => void
}

const varHint = (
  <div className="ln-hint">
    Supports <code>{'{{var}}'}</code> interpolation — extracted/set vars plus{' '}
    <code>{'{{last.status}}'}</code>, <code>{'{{last.body}}'}</code>,{' '}
    <code>{'{{last.header.Name}}'}</code>.
  </div>
)

export function ConfigPanel({ node, onChange, onDelete }: ConfigPanelProps) {
  if (!node) {
    return (
      <aside className="ln-config">
        <div className="ln-panel-title">Configuration</div>
        <div className="ln-empty">Select a node to edit its settings.</div>
      </aside>
    )
  }

  const type = node.type ?? 'request'
  const meta = NODE_META[type]
  const set = (data: AnyNodeData) => onChange(node.id, data)

  return (
    <aside className="ln-config">
      <div className="ln-panel-title">
        <span
          className="ln-config-dot"
          style={{ background: meta.color }}
        />
        {meta.label}
        <button
          className="ln-btn ln-btn-danger ln-config-del"
          onClick={() => onDelete(node.id)}
          title="Delete node"
        >
          Delete
        </button>
      </div>
      <div className="ln-config-id">id: {node.id}</div>

      <div className="ln-config-body">
        {type === 'start' && (
          <div className="ln-empty">
            The start node has no settings. Connect its output to begin.
          </div>
        )}
        {type === 'request' && (
          <RequestForm
            data={node.data as unknown as RequestData}
            onChange={set}
          />
        )}
        {type === 'condition' && (
          <ConditionForm
            data={node.data as unknown as ConditionData}
            onChange={set}
          />
        )}
        {type === 'extract' && (
          <ExtractForm
            data={node.data as unknown as ExtractData}
            onChange={set}
          />
        )}
        {type === 'setVar' && (
          <SetVarForm
            data={node.data as unknown as SetVarData}
            onChange={set}
          />
        )}
        {type === 'delay' && (
          <DelayForm data={node.data as unknown as DelayData} onChange={set} />
        )}
      </div>
    </aside>
  )
}

// ---------- Request ----------

function RequestForm({
  data,
  onChange,
}: {
  data: RequestData
  onChange: (d: RequestData) => void
}) {
  const headers = data.headers ?? []
  const setHeader = (i: number, patch: Partial<HeaderRow>) => {
    const next = headers.map((h, idx) => (idx === i ? { ...h, ...patch } : h))
    onChange({ ...data, headers: next })
  }
  return (
    <>
      <label className="ln-field">
        <span>Method</span>
        <select
          value={data.method}
          onChange={(e) =>
            onChange({ ...data, method: e.target.value as HttpMethod })
          }
        >
          {HTTP_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label className="ln-field">
        <span>URL</span>
        <input
          type="text"
          value={data.url}
          placeholder="https://host/path"
          onChange={(e) => onChange({ ...data, url: e.target.value })}
        />
      </label>

      <div className="ln-field">
        <span>Headers</span>
        <div className="ln-rows">
          {headers.map((h, i) => (
            <div className="ln-row" key={i}>
              <input
                type="text"
                placeholder="Name"
                value={h.name}
                onChange={(e) => setHeader(i, { name: e.target.value })}
              />
              <input
                type="text"
                placeholder="Value"
                value={h.value}
                onChange={(e) => setHeader(i, { value: e.target.value })}
              />
              <button
                className="ln-btn ln-icon-btn"
                title="Remove"
                onClick={() =>
                  onChange({
                    ...data,
                    headers: headers.filter((_, idx) => idx !== i),
                  })
                }
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button
          className="ln-btn ln-btn-add"
          onClick={() =>
            onChange({ ...data, headers: [...headers, { name: '', value: '' }] })
          }
        >
          + Add header
        </button>
      </div>

      <label className="ln-field">
        <span>Body</span>
        <textarea
          rows={6}
          value={data.body}
          placeholder='{"key":"{{var}}"}'
          onChange={(e) => onChange({ ...data, body: e.target.value })}
        />
      </label>
      {varHint}
    </>
  )
}

// ---------- Condition ----------

function ConditionForm({
  data,
  onChange,
}: {
  data: ConditionData
  onChange: (d: ConditionData) => void
}) {
  const checks = data.checks ?? []
  const setCheck = (i: number, patch: Partial<Check>) => {
    const next = checks.map((c, idx) => (idx === i ? { ...c, ...patch } : c))
    onChange({ ...data, checks: next })
  }
  return (
    <>
      <label className="ln-field">
        <span>Match</span>
        <select
          value={data.match}
          onChange={(e) =>
            onChange({ ...data, match: e.target.value as ConditionMatch })
          }
        >
          <option value="all">all (AND)</option>
          <option value="any">any (OR)</option>
        </select>
      </label>

      <div className="ln-field">
        <span>Checks</span>
        <div className="ln-rows">
          {checks.map((c, i) => (
            <div className="ln-check" key={i}>
              <div className="ln-row">
                <select
                  value={c.source}
                  onChange={(e) =>
                    setCheck(i, { source: e.target.value as CheckSource })
                  }
                >
                  {CHECK_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={c.op}
                  onChange={(e) =>
                    setCheck(i, { op: e.target.value as CheckOp })
                  }
                >
                  {CHECK_OPS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <button
                  className="ln-btn ln-icon-btn"
                  title="Remove"
                  onClick={() =>
                    onChange({
                      ...data,
                      checks: checks.filter((_, idx) => idx !== i),
                    })
                  }
                >
                  ✕
                </button>
              </div>
              {c.source === 'header' && (
                <input
                  type="text"
                  placeholder="Header name"
                  value={c.headerName ?? ''}
                  onChange={(e) => setCheck(i, { headerName: e.target.value })}
                />
              )}
              {c.source === 'variable' && (
                <input
                  type="text"
                  placeholder="Variable name"
                  value={c.name ?? ''}
                  onChange={(e) => setCheck(i, { name: e.target.value })}
                />
              )}
              {c.op !== 'exists' && (
                <input
                  type="text"
                  placeholder="Value"
                  value={c.value ?? ''}
                  onChange={(e) => setCheck(i, { value: e.target.value })}
                />
              )}
            </div>
          ))}
        </div>
        <button
          className="ln-btn ln-btn-add"
          onClick={() =>
            onChange({
              ...data,
              checks: [
                ...checks,
                { source: 'status', op: 'equals', value: '' },
              ],
            })
          }
        >
          + Add check
        </button>
      </div>
    </>
  )
}

// ---------- Extract ----------

function ExtractForm({
  data,
  onChange,
}: {
  data: ExtractData
  onChange: (d: ExtractData) => void
}) {
  const rows = data.extractions ?? []
  const setRow = (i: number, patch: Partial<Extraction>) => {
    const next = rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r))
    onChange({ ...data, extractions: next })
  }
  return (
    <div className="ln-field">
      <span>Extractions</span>
      <div className="ln-rows">
        {rows.map((r, i) => (
          <div className="ln-check" key={i}>
            <div className="ln-row">
              <input
                type="text"
                placeholder="var name"
                value={r.name}
                onChange={(e) => setRow(i, { name: e.target.value })}
              />
              <button
                className="ln-btn ln-icon-btn"
                title="Remove"
                onClick={() =>
                  onChange({
                    ...data,
                    extractions: rows.filter((_, idx) => idx !== i),
                  })
                }
              >
                ✕
              </button>
            </div>
            <div className="ln-row">
              <select
                value={r.source}
                onChange={(e) =>
                  setRow(i, { source: e.target.value as ExtractSource })
                }
              >
                {EXTRACT_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={r.using}
                onChange={(e) =>
                  setRow(i, { using: e.target.value as ExtractUsing })
                }
              >
                {EXTRACT_USING.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder={
                r.using === 'jsonpath'
                  ? 'data.user.id'
                  : r.using === 'header'
                    ? 'Set-Cookie'
                    : 'regex e.g. token":"(\\w+)'
              }
              value={r.expr}
              onChange={(e) => setRow(i, { expr: e.target.value })}
            />
            {r.using === 'regex' && (
              <label className="ln-field ln-inline">
                <span>group</span>
                <input
                  type="number"
                  value={r.group ?? 1}
                  onChange={(e) =>
                    setRow(i, { group: Number(e.target.value) || 0 })
                  }
                />
              </label>
            )}
          </div>
        ))}
      </div>
      <button
        className="ln-btn ln-btn-add"
        onClick={() =>
          onChange({
            ...data,
            extractions: [
              ...rows,
              { name: '', source: 'body', using: 'regex', expr: '', group: 1 },
            ],
          })
        }
      >
        + Add extraction
      </button>
    </div>
  )
}

// ---------- Set Variable ----------

function SetVarForm({
  data,
  onChange,
}: {
  data: SetVarData
  onChange: (d: SetVarData) => void
}) {
  const rows = data.assignments ?? []
  const setRow = (i: number, patch: Partial<Assignment>) => {
    const next = rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r))
    onChange({ ...data, assignments: next })
  }
  return (
    <div className="ln-field">
      <span>Assignments</span>
      <div className="ln-rows">
        {rows.map((r, i) => (
          <div className="ln-row" key={i}>
            <input
              type="text"
              placeholder="name"
              value={r.name}
              onChange={(e) => setRow(i, { name: e.target.value })}
            />
            <input
              type="text"
              placeholder="value ({{var}})"
              value={r.value}
              onChange={(e) => setRow(i, { value: e.target.value })}
            />
            <button
              className="ln-btn ln-icon-btn"
              title="Remove"
              onClick={() =>
                onChange({
                  ...data,
                  assignments: rows.filter((_, idx) => idx !== i),
                })
              }
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <button
        className="ln-btn ln-btn-add"
        onClick={() =>
          onChange({ ...data, assignments: [...rows, { name: '', value: '' }] })
        }
      >
        + Add assignment
      </button>
      {varHint}
    </div>
  )
}

// ---------- Delay ----------

function DelayForm({
  data,
  onChange,
}: {
  data: DelayData
  onChange: (d: DelayData) => void
}) {
  return (
    <label className="ln-field">
      <span>Delay (ms)</span>
      <input
        type="number"
        min={0}
        value={data.ms}
        onChange={(e) => onChange({ ...data, ms: Number(e.target.value) || 0 })}
      />
    </label>
  )
}

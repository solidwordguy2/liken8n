# liken8n — Backend ⇄ Frontend contract

The Kotlin extension serves the React editor and a JSON/WebSocket API from an
embedded server on `http://127.0.0.1:<port>/`. The JCEF Burp tab loads `/`.
The frontend derives the base URL from `window.location`.

## Flow JSON (persisted + sent to `/api/run`)

```jsonc
{
  "id": "uuid",
  "name": "My Flow",
  "nodes": [
    { "id": "n1", "type": "start",   "position": {"x":0,"y":0}, "data": {} },
    { "id": "n2", "type": "request", "position": {"x":250,"y":0},
      "data": {
        "method": "POST",
        "url": "https://example.com/login",     // supports {{vars}}
        "headers": [ {"name":"Content-Type","value":"application/json"} ],
        "body": "{\"u\":\"{{user}}\"}"
      } },
    { "id": "n3", "type": "condition",
      "data": {
        "match": "all",                          // "all" | "any"
        "checks": [
          { "source":"status", "op":"equals", "value":"200" },
          { "source":"header", "headerName":"Location", "op":"contains", "value":"/dashboard" },
          { "source":"body",   "op":"regex",  "value":"token\":\"(\\w+)" },
          { "source":"variable","name":"csrf", "op":"exists" }
        ]
      } },
    { "id": "n4", "type": "extract",
      "data": { "extractions": [
        { "name":"csrf", "source":"body",   "using":"regex",  "expr":"name=\"csrf\" value=\"([^\"]+)\"", "group":1 },
        { "name":"sid",  "source":"header", "using":"header", "expr":"Set-Cookie" },
        { "name":"uid",  "source":"body",   "using":"jsonpath","expr":"data.user.id" }
      ] } },
    { "id": "n5", "type": "setVar", "data": { "assignments": [ {"name":"user","value":"admin"} ] } },
    { "id": "n6", "type": "delay",  "data": { "ms": 500 } }
  ],
  "edges": [
    { "id":"e1", "source":"n1", "target":"n2", "sourceHandle":"out",  "targetHandle":"in" },
    { "id":"e2", "source":"n2", "target":"n3", "sourceHandle":"out",  "targetHandle":"in" },
    { "id":"e3", "source":"n3", "target":"n4", "sourceHandle":"true", "targetHandle":"in" },
    { "id":"e4", "source":"n3", "target":"n6", "sourceHandle":"false","targetHandle":"in" }
  ]
}
```

### Node output handles (source handle ids the frontend must emit)
- `start`, `request`, `extract`, `setVar`, `delay` → single output handle id **`out`**
- `condition` → two output handles: **`true`** and `false`
- every node except `start` has a single input handle id **`in`**

### Variable interpolation
Any `url`, header value, `body`, or `setVar`/`value` may contain `{{name}}`.
Resolvable names: any variable set by `extract`/`setVar`, plus builtins
`{{last.status}}`, `{{last.body}}`, `{{last.timeMs}}`, `{{last.header.<Name>}}`.

### Condition `source` values
`status` | `body` | `header` (needs `headerName`) | `responseTimeMs` | `variable` (needs `name`)
### Condition `op` values
`equals` | `notEquals` | `contains` | `notContains` | `regex` | `gt` | `lt` | `exists` | `startsWith` | `endsWith`

## REST endpoints
| Method | Path              | Body / Result |
|--------|-------------------|---------------|
| GET    | `/api/flows`      | → `[{id,name}]` |
| GET    | `/api/flows/{id}` | → Flow |
| POST   | `/api/flows`      | Flow → Flow (assigns id) |
| PUT    | `/api/flows/{id}` | Flow → Flow |
| DELETE | `/api/flows/{id}` | → 204 |
| POST   | `/api/run`        | Flow → `{ "runId": "uuid" }` (async; watch WS) |

## WebSocket `/ws` — server → client events
```jsonc
{ "type":"nodeStart", "runId":"…", "nodeId":"n2" }
{ "type":"nodeDone",  "runId":"…", "nodeId":"n2", "status":"ok|error|skipped",
  "output": { "status":200, "timeMs":42, "bodyPreview":"…first 2KB…", "vars":{"csrf":"…"} },
  "message":"error text if any" }
{ "type":"branch",  "runId":"…", "nodeId":"n3", "taken":"true|false" }
{ "type":"log",     "runId":"…", "level":"info|warn|error", "message":"…" }
{ "type":"runDone", "runId":"…", "status":"ok|error", "message":"…" }
```
Client filters events by `runId` (returned from `/api/run`).

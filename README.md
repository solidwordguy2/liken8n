# liken8n

An **n8n-style visual editor for Burp Suite** — orchestrate complex HTTP
request chains with `if / else / when` conditionals, driven through Burp's own
HTTP stack. Think of it as Burp macros / session-handling rules, but as a
draggable node graph instead of a wall of dialog boxes.

Requests fired by a flow go through Burp, so they inherit scope, upstream proxy
settings, and show up in Proxy history / Logger.

## What it does

Build a flow out of nodes and wire them together:

| Node | Purpose |
|------|---------|
| **Start** | Entry point of the flow. |
| **Request** | Send an HTTP request. Method, URL, headers, body — all support `{{variable}}` templating. |
| **Condition** | Branch on the last response: check `status` / `body` / `header` / `responseTimeMs` / a variable with ops `equals, contains, regex, gt, lt, exists, …`. Two outputs: **true** / **false**. |
| **Extract** | Pull values out of the last response (regex group, JSON path, or header) into named variables. |
| **Set Variable** | Assign variables (with interpolation) — e.g. seed a username. |
| **Delay** | Wait N milliseconds. |

Variables set by Extract/Set are referenced anywhere as `{{name}}`. Response
builtins are available too: `{{last.status}}`, `{{last.body}}`,
`{{last.timeMs}}`, `{{last.header.Set-Cookie}}`.

Hit **Run** and watch nodes light up live as the chain executes, with a console
showing status codes, timings, extracted variables and which branch was taken.

## Architecture

```
Burp tab
 └─ JCEF (embedded Chromium)  ──http/ws──▶  Embedded server (Javalin, loopback only)
      React + React Flow editor                 ├─ Flow CRUD  (~/.liken8n/flows/*.json)
                                                 ├─ POST /api/run  → Executor
                                                 └─ /ws  → live execution events
                                            Executor ──▶ Burp Montoya HTTP client
```

- **Backend**: Kotlin, Montoya API. Embedded Javalin server serves the UI and a
  REST + WebSocket API; the execution engine walks the graph and sends requests
  via Burp. Bound to `127.0.0.1` on a random free port.
- **Frontend**: React + React Flow, built by Vite, bundled into the JAR under
  `/web`, rendered inside the Burp tab via JCEF.
- Backend ⇄ frontend contract: see [`CONTRACT.md`](CONTRACT.md).

## Build

Requirements: JDK 21, Node 20+ (uses the bundled Gradle wrapper).

```bash
./gradlew shadowJar
```

Output: `build/libs/liken8n-0.1.0.jar` (fat JAR, all deps included). The Gradle
build automatically runs `npm ci && npm run build` in `frontend/` and packages
the result.

## Load into Burp

1. **Extensions → Installed → Add**
2. Extension type: **Java**
3. Select `build/libs/liken8n-0.1.0.jar`
4. A **liken8n** tab appears.

> **First launch** downloads the Chromium (JCEF) runtime into `~/.liken8n/jcef`
> (~100 MB, one time). Watch the **Output** tab of the extension for progress.
> If JCEF can't start on your platform, the tab shows the local URL — open it in
> any browser and the editor works exactly the same.

## Notes / roadmap

- Flows are stored as JSON in `~/.liken8n/flows/`.
- Loop / iterator node, request import from Burp history, and per-node
  "run from here" are natural next additions.

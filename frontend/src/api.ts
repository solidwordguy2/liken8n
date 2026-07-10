import type { Flow, FlowSummary, WsEvent } from './types.ts'

// All URLs derive from window.location — never hardcode a port.
const base = () => window.location.origin

async function asJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`)
  }
  return (await res.json()) as T
}

export async function listFlows(): Promise<FlowSummary[]> {
  const res = await fetch(`${base()}/api/flows`)
  return asJson<FlowSummary[]>(res)
}

export async function getFlow(id: string): Promise<Flow> {
  const res = await fetch(`${base()}/api/flows/${encodeURIComponent(id)}`)
  return asJson<Flow>(res)
}

export async function createFlow(flow: Flow): Promise<Flow> {
  const res = await fetch(`${base()}/api/flows`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flow),
  })
  return asJson<Flow>(res)
}

export async function updateFlow(id: string, flow: Flow): Promise<Flow> {
  const res = await fetch(`${base()}/api/flows/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flow),
  })
  return asJson<Flow>(res)
}

export async function deleteFlow(id: string): Promise<void> {
  const res = await fetch(`${base()}/api/flows/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  if (!res.ok && res.status !== 204) {
    throw new Error(`${res.status} ${res.statusText}`)
  }
}

export async function runFlow(flow: Flow): Promise<{ runId: string }> {
  const res = await fetch(`${base()}/api/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flow),
  })
  return asJson<{ runId: string }>(res)
}

/**
 * A small auto-reconnecting WebSocket client for /ws. Consumers subscribe to
 * parsed events; filtering by runId is the caller's responsibility.
 */
export class RunSocket {
  private ws: WebSocket | null = null
  private closed = false
  private reconnectTimer: number | null = null
  private readonly listeners = new Set<(ev: WsEvent) => void>()
  private readonly statusListeners = new Set<(open: boolean) => void>()

  connect(): void {
    this.closed = false
    this.open()
  }

  private open(): void {
    if (this.closed) return
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${proto}//${window.location.host}/ws`
    let sock: WebSocket
    try {
      sock = new WebSocket(url)
    } catch {
      this.scheduleReconnect()
      return
    }
    this.ws = sock

    sock.onopen = () => this.statusListeners.forEach((l) => l(true))
    sock.onclose = () => {
      this.statusListeners.forEach((l) => l(false))
      this.scheduleReconnect()
    }
    sock.onerror = () => {
      // onclose will follow and handle reconnect.
    }
    sock.onmessage = (msg) => {
      let ev: WsEvent
      try {
        ev = JSON.parse(msg.data as string) as WsEvent
      } catch {
        return
      }
      this.listeners.forEach((l) => l(ev))
    }
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer !== null) return
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null
      this.open()
    }, 1500)
  }

  onEvent(fn: (ev: WsEvent) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  onStatus(fn: (open: boolean) => void): () => void {
    this.statusListeners.add(fn)
    return () => this.statusListeners.delete(fn)
  }

  close(): void {
    this.closed = true
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    this.ws?.close()
    this.ws = null
  }
}

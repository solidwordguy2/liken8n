package liken8n.server

import io.javalin.Javalin
import io.javalin.http.staticfiles.Location
import io.javalin.websocket.WsContext
import liken8n.engine.Executor
import liken8n.engine.Flow
import liken8n.engine.JSON
import liken8n.http.BurpHttp
import liken8n.store.FlowStore
import java.util.Collections
import java.util.UUID
import java.util.concurrent.Executors

/**
 * Embedded HTTP + WebSocket server. Serves the React editor from the classpath
 * (`/web`), exposes flow CRUD + run endpoints, and streams execution events to
 * connected WebSocket clients. Bound to loopback only.
 */
class WebServer(
    private val store: FlowStore,
    private val http: BurpHttp,
    private val log: (String) -> Unit,
) {
    private val sessions: MutableSet<WsContext> = Collections.synchronizedSet(HashSet())
    private val runPool = Executors.newCachedThreadPool { r -> Thread(r, "liken8n-run").apply { isDaemon = true } }
    private lateinit var app: Javalin

    fun start(): Int {
        app = Javalin.create { config ->
            config.showJavalinBanner = false
            config.staticFiles.add { sf ->
                sf.hostedPath = "/"
                sf.directory = "/web"
                sf.location = Location.CLASSPATH
            }
        }

        app.get("/api/flows") { ctx -> ctx.jsonResult(store.list()) }

        app.get("/api/flows/{id}") { ctx ->
            val flow = store.get(ctx.pathParam("id"))
            if (flow == null) ctx.status(404) else ctx.jsonResult(flow)
        }

        app.post("/api/flows") { ctx ->
            val flow = JSON.readValue(ctx.body(), Flow::class.java)
            ctx.jsonResult(store.save(flow))
        }

        app.put("/api/flows/{id}") { ctx ->
            val incoming = JSON.readValue(ctx.body(), Flow::class.java)
            ctx.jsonResult(store.save(incoming.copy(id = ctx.pathParam("id"))))
        }

        app.delete("/api/flows/{id}") { ctx ->
            store.delete(ctx.pathParam("id"))
            ctx.status(204)
        }

        app.post("/api/run") { ctx ->
            val flow = JSON.readValue(ctx.body(), Flow::class.java)
            val runId = UUID.randomUUID().toString()
            val executor = Executor(http) { evt -> broadcast(evt) }
            runPool.submit {
                try {
                    executor.run(flow, runId)
                } catch (e: Exception) {
                    log("liken8n run error: ${e.message}")
                }
            }
            ctx.jsonResult(mapOf("runId" to runId))
        }

        app.ws("/ws") { ws ->
            ws.onConnect { c -> sessions.add(c) }
            ws.onClose { c -> sessions.remove(c) }
            ws.onError { c -> sessions.remove(c) }
        }

        app.start("127.0.0.1", 0)
        return app.port()
    }

    private fun broadcast(event: Map<String, Any?>) {
        val json = JSON.writeValueAsString(event)
        val snapshot = synchronized(sessions) { sessions.toList() }
        for (s in snapshot) {
            try {
                s.send(json)
            } catch (e: Exception) {
                sessions.remove(s)
            }
        }
    }

    fun stop() {
        try {
            runPool.shutdownNow()
            if (::app.isInitialized) app.stop()
        } catch (e: Exception) {
            log("liken8n server stop error: ${e.message}")
        }
    }
}

private fun io.javalin.http.Context.jsonResult(obj: Any) {
    contentType("application/json").result(JSON.writeValueAsString(obj))
}

package liken8n.engine

/**
 * Walks a [Flow] graph starting at the `start` node (or the first node with no
 * incoming edge), executing one node at a time and following the outgoing edge
 * that matches the handle the node produced (`out`, or `true`/`false` for
 * conditions). Emits execution events via [emit] for the UI to render live.
 */
class Executor(
    private val http: HttpSender,
    private val emit: (Map<String, Any?>) -> Unit,
) {
    private val maxSteps = 1000

    fun run(flow: Flow, runId: String) {
        val ctx = VarContext()
        val byId = flow.nodes.associateBy { it.id }

        val start = flow.nodes.firstOrNull { it.type == "start" }
            ?: flow.nodes.firstOrNull { n -> flow.edges.none { it.target == n.id } }

        if (start == null) {
            emit(event("runDone", runId, mapOf("status" to "error", "message" to "No start node found")))
            return
        }

        var current: FlowNode? = start
        var steps = 0
        try {
            while (current != null) {
                if (steps++ >= maxSteps) {
                    emit(log(runId, "error", "Stopped: exceeded $maxSteps steps (loop?)"))
                    emit(event("runDone", runId, mapOf("status" to "error", "message" to "step limit")))
                    return
                }
                val node = current
                emit(event("nodeStart", runId, mapOf("nodeId" to node.id)))

                val handle = try {
                    execNode(node, ctx, runId)
                } catch (e: Exception) {
                    emit(
                        event(
                            "nodeDone", runId,
                            mapOf("nodeId" to node.id, "status" to "error", "message" to (e.message ?: e.toString())),
                        ),
                    )
                    emit(event("runDone", runId, mapOf("status" to "error", "message" to (e.message ?: "error"))))
                    return
                }

                current = nextNode(flow, byId, node, handle)
            }
            emit(event("runDone", runId, mapOf("status" to "ok")))
        } catch (e: Exception) {
            emit(event("runDone", runId, mapOf("status" to "error", "message" to (e.message ?: e.toString()))))
        }
    }

    /** Runs a single node and returns the outgoing handle to follow. */
    private fun execNode(node: FlowNode, ctx: VarContext, runId: String): String = when (node.type) {
        "start" -> {
            emit(done(runId, node.id, "ok"))
            "out"
        }

        "delay" -> {
            val ms = node.int("ms", 0).coerceIn(0, 300_000)
            if (ms > 0) Thread.sleep(ms.toLong())
            emit(done(runId, node.id, "ok", mapOf("timeMs" to ms)))
            "out"
        }

        "setVar" -> {
            val applied = LinkedHashMap<String, String>()
            for (a in node.array("assignments")) {
                val name = a.get("name")?.asText() ?: continue
                val value = ctx.interpolate(a.get("value")?.asText() ?: "")
                ctx.set(name, value)
                applied[name] = value
            }
            emit(done(runId, node.id, "ok", mapOf("vars" to applied)))
            "out"
        }

        "request" -> {
            val method = node.str("method", "GET")
            val url = ctx.interpolate(node.str("url"))
            val headers = node.array("headers").map {
                (it.get("name")?.asText() ?: "") to ctx.interpolate(it.get("value")?.asText() ?: "")
            }
            val body = ctx.interpolate(node.str("body"))
            if (url.isBlank()) throw IllegalStateException("Request node has no URL")

            val resp = http.send(method, url, headers, body.ifEmpty { null })
            ctx.lastStatus = resp.status
            ctx.lastBody = resp.body
            ctx.lastHeaders = resp.headers
            ctx.lastTimeMs = resp.timeMs

            emit(
                done(
                    runId, node.id, if (resp.status == 0) "error" else "ok",
                    mapOf(
                        "status" to resp.status,
                        "timeMs" to resp.timeMs,
                        "bodyPreview" to resp.body.take(2048),
                    ),
                ),
            )
            "out"
        }

        "extract" -> {
            val extracted = LinkedHashMap<String, String>()
            for (ex in node.array("extractions")) {
                val name = ex.get("name")?.asText() ?: continue
                val source = ex.get("source")?.asText() ?: "body"
                val using = ex.get("using")?.asText() ?: "regex"
                val expr = ex.get("expr")?.asText() ?: ""
                val group = ex.get("group")?.asInt(1) ?: 1
                val value = extractValue(ctx, source, using, expr, group)
                ctx.set(name, value)
                extracted[name] = value
            }
            emit(done(runId, node.id, "ok", mapOf("vars" to extracted)))
            "out"
        }

        "condition" -> {
            val match = node.str("match", "all")
            val checks = node.array("checks")
            val results = checks.map { evalCheck(ctx, it) }
            val taken = if (match == "any") results.any { it } else results.all { it }
            val handle = if (taken) "true" else "false"
            emit(event("branch", runId, mapOf("nodeId" to node.id, "taken" to handle)))
            emit(done(runId, node.id, "ok", mapOf("taken" to handle, "checks" to results)))
            handle
        }

        else -> {
            emit(done(runId, node.id, "skipped", mapOf("message" to "Unknown node type '${node.type}'")))
            "out"
        }
    }

    private fun extractValue(ctx: VarContext, source: String, using: String, expr: String, group: Int): String {
        val raw = when (source) {
            "status" -> ctx.lastStatus?.toString() ?: ""
            "header" -> ctx.lastHeaders.firstOrNull { it.first.equals(expr, true) }?.second ?: ""
            else -> ctx.lastBody
        }
        return when (using) {
            "header" -> ctx.lastHeaders.firstOrNull { it.first.equals(expr, true) }?.second ?: ""
            "jsonpath" -> jsonPath(ctx.lastBody, expr)
            else -> { // regex
                if (expr.isEmpty()) return raw
                val m = Regex(expr).find(raw) ?: return ""
                m.groupValues.getOrNull(group) ?: m.value
            }
        }
    }

    /** Minimal dotted JSON path, e.g. `data.user.id` or `items.0.name`. */
    private fun jsonPath(body: String, path: String): String {
        return try {
            var node = JSON.readTree(body)
            for (seg in path.split('.')) {
                if (seg.isEmpty()) continue
                node = if (seg.toIntOrNull() != null) node.path(seg.toInt()) else node.path(seg)
            }
            if (node.isMissingNode || node.isNull) "" else if (node.isValueNode) node.asText() else node.toString()
        } catch (e: Exception) {
            ""
        }
    }

    private fun evalCheck(ctx: VarContext, check: com.fasterxml.jackson.databind.JsonNode): Boolean {
        val source = check.get("source")?.asText() ?: "status"
        val op = check.get("op")?.asText() ?: "equals"
        val expected = ctx.interpolate(check.get("value")?.asText() ?: "")
        val actual = when (source) {
            "status" -> ctx.lastStatus?.toString() ?: ""
            "body" -> ctx.lastBody
            "responseTimeMs" -> ctx.lastTimeMs.toString()
            "header" -> {
                val h = check.get("headerName")?.asText() ?: ""
                ctx.lastHeaders.firstOrNull { it.first.equals(h, true) }?.second ?: ""
            }
            "variable" -> ctx.vars[check.get("name")?.asText() ?: ""] ?: ""
            else -> ""
        }
        return applyOp(actual, op, expected, source, check, ctx)
    }

    private fun applyOp(
        actual: String,
        op: String,
        expected: String,
        source: String,
        check: com.fasterxml.jackson.databind.JsonNode,
        ctx: VarContext,
    ): Boolean = when (op) {
        "equals" -> actual == expected
        "notEquals" -> actual != expected
        "contains" -> actual.contains(expected)
        "notContains" -> !actual.contains(expected)
        "startsWith" -> actual.startsWith(expected)
        "endsWith" -> actual.endsWith(expected)
        "regex" -> expected.isNotEmpty() && Regex(expected).containsMatchIn(actual)
        "gt" -> (actual.toDoubleOrNull() ?: Double.NaN) > (expected.toDoubleOrNull() ?: Double.NaN)
        "lt" -> (actual.toDoubleOrNull() ?: Double.NaN) < (expected.toDoubleOrNull() ?: Double.NaN)
        "exists" -> when (source) {
            "variable" -> ctx.vars.containsKey(check.get("name")?.asText() ?: "")
            "header" -> {
                val h = check.get("headerName")?.asText() ?: ""
                ctx.lastHeaders.any { it.first.equals(h, true) }
            }
            else -> actual.isNotEmpty()
        }
        else -> false
    }

    private fun nextNode(
        flow: Flow,
        byId: Map<String, FlowNode>,
        node: FlowNode,
        handle: String,
    ): FlowNode? {
        val outgoing = flow.edges.filter { it.source == node.id }
        val edge = outgoing.firstOrNull { it.sourceHandle == handle }
            ?: outgoing.firstOrNull { it.sourceHandle == null && handle == "out" }
            ?: if (handle == "out") outgoing.firstOrNull() else null
        return edge?.let { byId[it.target] }
    }

    private fun event(type: String, runId: String, extra: Map<String, Any?>): Map<String, Any?> =
        mapOf("type" to type, "runId" to runId) + extra

    private fun log(runId: String, level: String, message: String): Map<String, Any?> =
        mapOf("type" to "log", "runId" to runId, "level" to level, "message" to message)

    private fun done(
        runId: String,
        nodeId: String,
        status: String,
        output: Map<String, Any?>? = null,
    ): Map<String, Any?> {
        val m = linkedMapOf<String, Any?>("type" to "nodeDone", "runId" to runId, "nodeId" to nodeId, "status" to status)
        if (output != null) m["output"] = output
        return m
    }
}

package liken8n.engine

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ExecutorTest {

    /** Records the last request it saw and returns a canned response. */
    private class FakeSender(val response: HttpResult) : HttpSender {
        var lastUrl: String? = null
        var lastBody: String? = null
        var lastHeaders: List<Pair<String, String>> = emptyList()

        override fun send(
            method: String,
            url: String,
            headers: List<Pair<String, String>>,
            body: String?,
        ): HttpResult {
            lastUrl = url
            lastBody = body
            lastHeaders = headers
            return response
        }
    }

    private val flowJson = """
    {
      "id": "t1", "name": "test",
      "nodes": [
        { "id":"n1", "type":"start",  "data": {} },
        { "id":"n2", "type":"setVar", "data": { "assignments":[ {"name":"user","value":"admin"} ] } },
        { "id":"n3", "type":"request","data": {
            "method":"POST", "url":"https://api.example.com/u/{{user}}",
            "headers":[ {"name":"X-User","value":"{{user}}"} ],
            "body":"hello {{user}}" } },
        { "id":"n4", "type":"extract","data": { "extractions":[
            { "name":"token", "source":"body", "using":"regex", "expr":"token\":\"([a-z0-9]+)", "group":1 },
            { "name":"sid",   "source":"header","using":"header","expr":"Set-Cookie" } ] } },
        { "id":"n5", "type":"condition","data": {
            "match":"all",
            "checks":[
              { "source":"status", "op":"equals", "value":"200" },
              { "source":"body",   "op":"contains", "value":"token" },
              { "source":"variable","name":"token","op":"exists" } ] } },
        { "id":"n6", "type":"delay", "data": { "ms": 0 } },
        { "id":"n7", "type":"delay", "data": { "ms": 0 } }
      ],
      "edges": [
        { "id":"e1","source":"n1","target":"n2","sourceHandle":"out","targetHandle":"in" },
        { "id":"e2","source":"n2","target":"n3","sourceHandle":"out","targetHandle":"in" },
        { "id":"e3","source":"n3","target":"n4","sourceHandle":"out","targetHandle":"in" },
        { "id":"e4","source":"n4","target":"n5","sourceHandle":"out","targetHandle":"in" },
        { "id":"e5","source":"n5","target":"n6","sourceHandle":"true","targetHandle":"in" },
        { "id":"e6","source":"n5","target":"n7","sourceHandle":"false","targetHandle":"in" }
      ]
    }
    """.trimIndent()

    @Test
    fun runsChainInterpolatesExtractsAndBranchesTrue() {
        val sender = FakeSender(
            HttpResult(
                status = 200,
                body = """{"token":"abc123","ok":true}""",
                headers = listOf("Set-Cookie" to "sid=xyz; HttpOnly", "Content-Type" to "application/json"),
                timeMs = 12,
            ),
        )
        val events = mutableListOf<Map<String, Any?>>()
        val flow = JSON.readValue(flowJson, Flow::class.java)

        Executor(sender) { events.add(it) }.run(flow, "run-1")

        // Interpolation reached the sender.
        assertEquals("https://api.example.com/u/admin", sender.lastUrl)
        assertEquals("hello admin", sender.lastBody)
        assertEquals(listOf("X-User" to "admin"), sender.lastHeaders)

        // Extraction ran: token from regex group, sid from header.
        val extractDone = events.first { it["type"] == "nodeDone" && it["nodeId"] == "n4" }
        @Suppress("UNCHECKED_CAST")
        val vars = (extractDone["output"] as Map<String, Any?>)["vars"] as Map<String, String>
        assertEquals("abc123", vars["token"])
        assertEquals("sid=xyz; HttpOnly", vars["sid"])

        // Condition took the true branch, and the true-branch node executed.
        val branch = events.first { it["type"] == "branch" && it["nodeId"] == "n5" }
        assertEquals("true", branch["taken"])
        assertTrue(events.any { it["type"] == "nodeStart" && it["nodeId"] == "n6" }, "true-branch node n6 should run")
        assertTrue(events.none { it["type"] == "nodeStart" && it["nodeId"] == "n7" }, "false-branch node n7 should NOT run")

        // Run completed OK.
        val done = events.last { it["type"] == "runDone" }
        assertEquals("ok", done["status"])
    }

    @Test
    fun branchesFalseWhenConditionFails() {
        val sender = FakeSender(HttpResult(403, "denied", emptyList(), 5))
        val events = mutableListOf<Map<String, Any?>>()
        val flow = JSON.readValue(flowJson, Flow::class.java)

        Executor(sender) { events.add(it) }.run(flow, "run-2")

        val branch = events.first { it["type"] == "branch" && it["nodeId"] == "n5" }
        assertEquals("false", branch["taken"])
        assertTrue(events.any { it["type"] == "nodeStart" && it["nodeId"] == "n7" }, "false-branch node n7 should run")
        assertTrue(events.none { it["type"] == "nodeStart" && it["nodeId"] == "n6" }, "true-branch node n6 should NOT run")
    }
}

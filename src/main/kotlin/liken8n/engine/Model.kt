package liken8n.engine

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.databind.node.MissingNode
import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper

/** Shared JSON mapper. */
val JSON: ObjectMapper = jacksonObjectMapper()

data class Position(val x: Double = 0.0, val y: Double = 0.0)

/**
 * A node in the flow graph. [data] is kept as a loose JsonNode so the node
 * schema can evolve without changing Kotlin classes; the executor reads the
 * fields it needs per [type]. See CONTRACT.md.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
data class FlowNode(
    val id: String,
    val type: String,
    val position: Position = Position(),
    val data: JsonNode = MissingNode.getInstance(),
) {
    fun str(field: String, default: String = ""): String {
        val v = data.get(field) ?: return default
        return if (v.isNull) default else v.asText(default)
    }

    fun int(field: String, default: Int = 0): Int = data.get(field)?.asInt(default) ?: default

    fun array(field: String): List<JsonNode> = data.get(field)?.toList() ?: emptyList()
}

@JsonIgnoreProperties(ignoreUnknown = true)
data class FlowEdge(
    val id: String,
    val source: String,
    val target: String,
    val sourceHandle: String? = null,
    val targetHandle: String? = null,
)

@JsonIgnoreProperties(ignoreUnknown = true)
data class Flow(
    val id: String? = null,
    val name: String = "Untitled flow",
    val nodes: List<FlowNode> = emptyList(),
    val edges: List<FlowEdge> = emptyList(),
)

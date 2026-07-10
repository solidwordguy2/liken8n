package liken8n.store

import liken8n.engine.Flow
import liken8n.engine.JSON
import java.io.File
import java.util.UUID

/** Persists flows as individual JSON files under ~/.liken8n/flows. */
class FlowStore(baseDir: File = File(System.getProperty("user.home"), ".liken8n/flows")) {

    private val dir = baseDir.apply { mkdirs() }

    data class Summary(val id: String, val name: String)

    fun list(): List<Summary> =
        dir.listFiles { f -> f.extension == "json" }?.mapNotNull { f ->
            try {
                val flow = JSON.readValue(f, Flow::class.java)
                Summary(flow.id ?: f.nameWithoutExtension, flow.name)
            } catch (e: Exception) {
                null
            }
        }?.sortedBy { it.name.lowercase() } ?: emptyList()

    fun get(id: String): Flow? {
        val f = File(dir, "$id.json")
        return if (f.exists()) JSON.readValue(f, Flow::class.java) else null
    }

    fun save(flow: Flow): Flow {
        val id = flow.id ?: UUID.randomUUID().toString()
        val withId = flow.copy(id = id)
        JSON.writerWithDefaultPrettyPrinter().writeValue(File(dir, "$id.json"), withId)
        return withId
    }

    fun delete(id: String): Boolean = File(dir, "$id.json").delete()
}

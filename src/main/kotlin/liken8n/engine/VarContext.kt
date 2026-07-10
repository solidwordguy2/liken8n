package liken8n.engine

/**
 * Execution-scoped variable store plus `{{name}}` interpolation.
 *
 * Resolvable names: any variable set by extract/setVar, plus builtins
 * `last.status`, `last.body`, `last.timeMs`, `last.header.<Name>`.
 */
class VarContext {
    val vars: MutableMap<String, String> = LinkedHashMap()

    var lastStatus: Int? = null
    var lastBody: String = ""
    var lastHeaders: List<Pair<String, String>> = emptyList()
    var lastTimeMs: Long = 0

    private val pattern = Regex("""\{\{\s*([^}]+?)\s*}}""")

    fun set(name: String, value: String) {
        if (name.isNotBlank()) vars[name] = value
    }

    fun resolve(path: String): String {
        val p = path.trim()
        return when {
            p == "last.status" -> lastStatus?.toString() ?: ""
            p == "last.body" -> lastBody
            p == "last.timeMs" -> lastTimeMs.toString()
            p.startsWith("last.header.") -> {
                val name = p.removePrefix("last.header.")
                lastHeaders.firstOrNull { it.first.equals(name, ignoreCase = true) }?.second ?: ""
            }
            else -> vars[p] ?: ""
        }
    }

    fun interpolate(template: String?): String {
        if (template.isNullOrEmpty()) return template ?: ""
        return pattern.replace(template) { m -> resolve(m.groupValues[1]) }
    }
}

package liken8n.engine

/** Abstraction over the HTTP client so the engine is testable without Burp. */
interface HttpSender {
    fun send(method: String, url: String, headers: List<Pair<String, String>>, body: String?): HttpResult
}

data class HttpResult(
    val status: Int,
    val body: String,
    val headers: List<Pair<String, String>>,
    val timeMs: Long,
)

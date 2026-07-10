package liken8n.http

import burp.api.montoya.MontoyaApi
import burp.api.montoya.http.message.requests.HttpRequest
import liken8n.engine.HttpResult
import liken8n.engine.HttpSender

/**
 * Adapter over Burp's Montoya HTTP client. Requests fired here go through
 * Burp's stack, so they inherit scope, upstream proxy config and appear in
 * Burp's history/logger.
 */
class BurpHttp(private val api: MontoyaApi) : HttpSender {

    override fun send(method: String, url: String, headers: List<Pair<String, String>>, body: String?): HttpResult {
        var req = HttpRequest.httpRequestFromUrl(url).withMethod(method.uppercase())
        for ((name, value) in headers) {
            if (name.isNotBlank()) req = req.withAddedHeader(name, value)
        }
        if (!body.isNullOrEmpty()) req = req.withBody(body)

        val t0 = System.nanoTime()
        val rr = api.http().sendRequest(req)
        val elapsedMs = (System.nanoTime() - t0) / 1_000_000

        val resp = rr.response()
            ?: return HttpResult(0, "", emptyList(), elapsedMs)

        val hs = resp.headers().map { it.name() to it.value() }
        return HttpResult(resp.statusCode().toInt(), resp.bodyToString(), hs, elapsedMs)
    }
}

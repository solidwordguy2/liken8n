package liken8n

import burp.api.montoya.BurpExtension
import burp.api.montoya.MontoyaApi
import liken8n.http.BurpHttp
import liken8n.server.WebServer
import liken8n.store.FlowStore
import liken8n.ui.JcefTab

/**
 * liken8n — an n8n-style visual editor for orchestrating HTTP request chains
 * with if/else/when conditionals, driven through Burp's HTTP stack.
 *
 * Entry point discovered by Burp (implements [BurpExtension]).
 */
class Liken8nExtension : BurpExtension {

    override fun initialize(api: MontoyaApi) {
        api.extension().setName("liken8n")
        val log: (String) -> Unit = { msg -> api.logging().logToOutput(msg) }

        val store = FlowStore()
        val http = BurpHttp(api)
        val server = WebServer(store, http, log)

        val port = server.start()
        val url = "http://127.0.0.1:$port/"
        log("liken8n: editor server started at $url")

        val tab = JcefTab.create(url, log)
        api.userInterface().registerSuiteTab("liken8n", tab)

        api.extension().registerUnloadingHandler {
            log("liken8n: unloading, stopping server")
            server.stop()
        }
    }
}

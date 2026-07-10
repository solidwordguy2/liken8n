package liken8n.ui

import me.friwi.jcefmaven.CefAppBuilder
import org.cef.CefApp
import java.awt.BorderLayout
import java.awt.Color
import java.awt.Font
import java.io.File
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.JPanel
import javax.swing.SwingConstants
import javax.swing.SwingUtilities

/**
 * Renders the liken8n editor inside a Burp suite tab using an embedded
 * Chromium browser (JCEF). JCEF's CefApp is a per-JVM singleton (Burp reloads
 * extensions in the same process), so it is built once and reused. If JCEF
 * cannot start, the tab degrades to a message pointing at the local URL so the
 * editor is still reachable from a normal browser.
 */
object JcefTab {

    @Volatile
    private var cefApp: CefApp? = null

    fun create(url: String, log: (String) -> Unit): JComponent {
        val panel = JPanel(BorderLayout())
        panel.background = Color(0x1E, 0x1E, 0x1E)
        panel.add(centeredLabel("Starting embedded browser…\n(first launch downloads Chromium — this can take a minute)"), BorderLayout.CENTER)

        Thread({
            try {
                val app = obtainCefApp(log)
                val client = app.createClient()
                val browser = client.createBrowser(url, false, false)
                val component = browser.uiComponent
                SwingUtilities.invokeLater {
                    panel.removeAll()
                    panel.add(component, BorderLayout.CENTER)
                    panel.revalidate()
                    panel.repaint()
                }
                log("liken8n: JCEF browser ready at $url")
            } catch (t: Throwable) {
                log("liken8n: JCEF unavailable (${t.message}). Open $url in a browser instead.")
                SwingUtilities.invokeLater {
                    panel.removeAll()
                    panel.add(
                        centeredLabel(
                            "Embedded browser could not start:\n${t.message}\n\n" +
                                "Open the editor in any browser:\n$url",
                        ),
                        BorderLayout.CENTER,
                    )
                    panel.revalidate()
                    panel.repaint()
                }
            }
        }, "liken8n-jcef-init").apply { isDaemon = true }.start()

        return panel
    }

    @Synchronized
    private fun obtainCefApp(log: (String) -> Unit): CefApp {
        cefApp?.let { return it }
        val builder = CefAppBuilder()
        builder.setInstallDir(File(System.getProperty("user.home"), ".liken8n/jcef"))
        builder.cefSettings.windowless_rendering_enabled = false
        builder.setProgressHandler { state, percent ->
            log("liken8n: JCEF $state ${if (percent >= 0) "%.0f%%".format(percent) else ""}")
        }
        val app = builder.build()
        cefApp = app
        return app
    }

    private fun centeredLabel(text: String): JLabel {
        val html = "<html><div style='text-align:center'>" +
            text.split("\n").joinToString("<br>") + "</div></html>"
        return JLabel(html, SwingConstants.CENTER).apply {
            foreground = Color(0xCC, 0xCC, 0xCC)
            font = Font(Font.SANS_SERIF, Font.PLAIN, 14)
        }
    }
}

package com.lumivance.app.visualparity

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.lumivance.app.BuildConfig
import org.json.JSONObject

/**
 * UI 3.2 Visual Fidelity experiment host.
 *
 * Loads packaged HTML via [WebViewAssetLoader] only — no remote main UI.
 * Controlled [WebViewCompat.WebMessageListener] whitelist; no generic JS bridge,
 * no token/file/DB exposure. Demo data stays inside the Web document.
 */
class VisualParityActivity : ComponentActivity() {

    private var webView: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        val root = FrameLayout(this)
        setContentView(
            root,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val wv = WebView(this).also { webView = it }
        root.addView(
            wv,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )

        wv.settings.apply {
            javaScriptEnabled = true // required for Orb / Electric Border canvas
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = true
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            // Block geolocation / unsafe file URL access
            setGeolocationEnabled(false)
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
        }
        wv.webChromeClient = WebChromeClient()
        wv.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest,
            ): Boolean {
                val host = request.url.host
                // Stay inside AssetLoader virtual host only.
                return host != ASSET_HOST
            }
        }

        installMessageChannel(wv)

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    val w = webView
                    if (w != null && w.canGoBack()) {
                        w.goBack()
                    } else {
                        finish()
                    }
                }
            },
        )

        wv.loadUrl(ENTRY_URL)
    }

    private fun installMessageChannel(wv: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            return
        }
        WebViewCompat.addWebMessageListener(
            wv,
            CHANNEL_NAME,
            setOf(ORIGIN),
        ) { _, message, _, _, replyProxy ->
            val raw = message.data ?: return@addWebMessageListener
            val response = handleHostMessage(raw) ?: return@addWebMessageListener
            replyProxy.postMessage(response)
        }
    }

    /**
     * Whitelist-only host messages. Never returns secrets, tokens, paths, or DB rows.
     */
    private fun handleHostMessage(raw: String): String? {
        val json = runCatching { JSONObject(raw) }.getOrNull() ?: return errorJson("invalid_json")
        val type = json.optString("type")
        return when (type) {
            "ping" -> JSONObject()
                .put("type", "pong")
                .put("host", "visual-parity")
                .put("build", "experiment")
                .toString()
            "ready" -> JSONObject()
                .put("type", "ack")
                .put("ok", true)
                .toString()
            "pageChanged" -> {
                // Observability only — no native navigation authority in this experiment.
                JSONObject().put("type", "ack").put("page", json.optString("page")).toString()
            }
            "themeChanged" -> JSONObject()
                .put("type", "ack")
                .put("theme", json.optString("theme"))
                .toString()
            "requestHaptic" -> {
                // Optional no-op haptic stub — never escalates privileges.
                JSONObject().put("type", "ack").put("haptic", false).toString()
            }
            else -> errorJson("type_not_allowed")
        }
    }

    private fun errorJson(code: String): String =
        JSONObject().put("type", "error").put("code", code).toString()

    override fun onDestroy() {
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
        super.onDestroy()
    }

    companion object {
        private const val ASSET_HOST = "appassets.androidplatform.net"
        private const val ORIGIN = "https://$ASSET_HOST"
        private const val ENTRY_URL =
            "https://$ASSET_HOST/assets/visualparity/index.html"
        private const val CHANNEL_NAME = "LumivanceHost"
    }
}

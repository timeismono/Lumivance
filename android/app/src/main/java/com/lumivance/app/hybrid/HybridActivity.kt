package com.lumivance.app.hybrid

import android.annotation.SuppressLint
import android.content.Intent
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
import com.lumivance.app.MainActivity

/**
 * Product hybrid shell: trusted local Web UI + [HostBridge].
 * Compose [MainActivity] remains available as legacy/debug surface.
 */
class HybridActivity : ComponentActivity() {

    private var webView: WebView? = null
    private lateinit var bridge: HostBridge

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        bridge = HostBridge(
            appContext = applicationContext,
            onOpenComposeLegacy = {
                startActivity(Intent(this, MainActivity::class.java))
            },
        )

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
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = true
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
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
            ): Boolean = request.url.host != HostBridge.ASSET_HOST

            override fun onPageFinished(view: WebView, url: String) {
                injectHostStub(view)
            }
        }

        installMessageChannel(wv)

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    val w = webView
                    if (w != null && w.canGoBack()) w.goBack() else finish()
                }
            },
        )

        wv.loadUrl(HostBridge.ENTRY_URL)
    }

    private fun installMessageChannel(wv: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(
            wv,
            HostBridge.CHANNEL_NAME,
            setOf(HostBridge.ORIGIN),
        ) { _, message, sourceOrigin, _, replyProxy ->
            if (sourceOrigin.toString() != HostBridge.ORIGIN &&
                !sourceOrigin.toString().startsWith(HostBridge.ORIGIN)
            ) {
                replyProxy.postMessage(
                    org.json.JSONObject()
                        .put("type", "error")
                        .put("code", "origin_rejected")
                        .toString(),
                )
                return@addWebMessageListener
            }
            val raw = message.data ?: return@addWebMessageListener
            replyProxy.postMessage(bridge.handle(raw))
        }
    }

    /**
     * Non-invasive stub: exposes a safe postHost helper if the page wants it.
     * Does not alter Demo visuals; no secrets.
     */
    private fun injectHostStub(view: WebView) {
        val js = """
            (function(){
              if (window.__lumivanceHostStub) return;
              window.__lumivanceHostStub = true;
              window.LumivanceHost = window.LumivanceHost || {};
              // WebMessageListener object is injected as LumivanceHost by Android when feature present.
              window.__postLumivance = function(payload){
                try {
                  if (window.LumivanceHost && typeof window.LumivanceHost.postMessage === 'function') {
                    window.LumivanceHost.postMessage(JSON.stringify(payload));
                  }
                } catch (e) {}
              };
              window.__postLumivance({type:'ready', page: (window.state && state.page) || 'today'});
            })();
        """.trimIndent()
        view.evaluateJavascript(js, null)
    }

    override fun onDestroy() {
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
        super.onDestroy()
    }
}

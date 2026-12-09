package com.lumivance.app.hybrid

import android.annotation.SuppressLint
import android.app.Activity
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
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.lumivance.app.BuildConfig
import com.lumivance.app.MainActivity
import com.lumivance.app.data.LocalLifeStore
import org.json.JSONObject

/**
 * Product hybrid shell: trusted local Web UI + [HostBridge] (P2 projection + approval).
 */
class HybridActivity : ComponentActivity() {

    private var webView: WebView? = null
    private lateinit var bridge: HostBridge
    private lateinit var lifeStore: LocalLifeStore
    private lateinit var pendingStore: PendingCapabilityStore
    private lateinit var executor: CapabilityExecutor

    private val approvalLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val requestId = result.data?.getStringExtra(ApprovalActivity.EXTRA_REQUEST_ID).orEmpty()
            if (requestId.isBlank()) return@registerForActivityResult
            val pending = pendingStore.get(requestId) ?: return@registerForActivityResult
            if (result.resultCode == Activity.RESULT_OK) {
                val exec = executor.execute(pending.capabilityId, JSONObject(pending.paramsJson))
                pendingStore.remove(requestId)
                pushHostEvent(
                    JSONObject()
                        .put("type", "capabilityResult")
                        .put("requestId", requestId)
                        .put("capabilityId", pending.capabilityId)
                        .put("status", if (exec.ok) "executed" else "failed")
                        .put("executed", exec.ok)
                        .put("message", exec.message)
                        .put("entityId", exec.entityId),
                )
                pushHostEvent(JSONObject().put("type", "projectionDirty").put("resource", "today"))
            } else {
                pendingStore.remove(requestId)
                pushHostEvent(
                    JSONObject()
                        .put("type", "capabilityResult")
                        .put("requestId", requestId)
                        .put("capabilityId", pending.capabilityId)
                        .put("status", "denied")
                        .put("executed", false),
                )
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        lifeStore = LocalLifeStore(applicationContext)
        pendingStore = PendingCapabilityStore(applicationContext)
        executor = CapabilityExecutor(lifeStore)
        if (BuildConfig.DEBUG && intent?.getBooleanExtra(EXTRA_SEED_TODO, false) == true) {
            val title = intent.getStringExtra(EXTRA_SEED_TITLE)?.ifBlank { null } ?: "P2 本机投影验证"
            if (lifeStore.todayTodos().none { it.title == title }) {
                lifeStore.createTodo(title)
            }
        }

        bridge = HostBridge(
            appContext = applicationContext,
            lifeStore = lifeStore,
            pendingStore = pendingStore,
            onOpenComposeLegacy = {
                startActivity(Intent(this, MainActivity::class.java))
            },
            onRequestApproval = { pending ->
                runOnUiThread {
                    approvalLauncher.launch(
                        ApprovalActivity.intent(
                            this,
                            requestId = pending.requestId,
                            capabilityId = pending.capabilityId,
                            summary = pending.summary,
                            paramsPreview = pending.paramsJson.take(280),
                        ),
                    )
                }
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
                injectOverlay(view)
                // Push projection from native (and stash if overlay not ready yet).
                view.postDelayed({ pushProjection(view) }, 150)
                view.postDelayed({ pushProjection(view) }, 600)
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
                    JSONObject().put("type", "error").put("code", "origin_rejected").toString(),
                )
                return@addWebMessageListener
            }
            val raw = message.data ?: return@addWebMessageListener
            replyProxy.postMessage(bridge.handle(raw))
        }
    }

    private fun injectOverlay(view: WebView) {
        // Load packaged overlay via AssetLoader URL fetch inside page — use evaluate of asset text.
        val overlay = runCatching {
            assets.open("visualparity/hybrid-overlay.js").bufferedReader().use { it.readText() }
        }.getOrNull() ?: return
        val wrapped = "(function(){\n$overlay\n})();"
        view.evaluateJavascript(wrapped, null)
    }

    private fun pushProjection(view: WebView? = webView) {
        val target = view ?: return
        val proj = LifeProjection.today(lifeStore)
        val payload = JSONObject.quote(proj.toString())
        target.evaluateJavascript(
            """
            try {
              var p = JSON.parse($payload);
              window.__lumiPendingProjection = p;
              if (window.__lumivanceOnHostEvent) window.__lumivanceOnHostEvent(p);
            } catch (e) {}
            """.trimIndent(),
            null,
        )
    }

    private fun pushHostEvent(evt: JSONObject) {
        val w = webView ?: return
        val payload = JSONObject.quote(evt.toString())
        w.post {
            w.evaluateJavascript(
                "try{window.__lumivanceOnHostEvent && window.__lumivanceOnHostEvent($payload)}catch(e){}",
                null,
            )
        }
    }

    override fun onDestroy() {
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
        super.onDestroy()
    }

    companion object {
        const val EXTRA_SEED_TODO = "seedTodo"
        const val EXTRA_SEED_TITLE = "seedTitle"
    }
}

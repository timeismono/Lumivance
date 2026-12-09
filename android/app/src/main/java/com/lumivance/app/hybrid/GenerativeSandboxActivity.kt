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
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import org.json.JSONObject

/**
 * Isolated WebView for untrusted / generative UI previews.
 * No HostBridge, no WebMessageListener, no JavascriptInterface.
 * Only loads packaged sandbox HTML; navigation off origin is blocked.
 */
class GenerativeSandboxActivity : ComponentActivity() {

    private var webView: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val planJson = intent.getStringExtra(EXTRA_PLAN_JSON)?.take(12_000)
            ?: SandboxPlan.demo().toString()

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(0xFFE9EDE8.toInt())
        }
        val banner = TextView(this).apply {
            val pad = (14 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad, pad, pad)
            text = "隔离沙箱 · 无 HostBridge · 不可调用原生能力"
            textSize = 12f
            setTextColor(0xFF335E50.toInt())
            setBackgroundColor(0xFFD8E6DF.toInt())
            setOnClickListener { finish() }
        }
        root.addView(
            banner,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ),
        )

        val frame = FrameLayout(this)
        root.addView(
            frame,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f,
            ),
        )
        setContentView(root)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val wv = WebView(this).also { webView = it }
        frame.addView(
            wv,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = false
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_NO_CACHE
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
            ): Boolean {
                val host = request.url.host
                return host != HostBridge.ASSET_HOST
            }

            override fun onPageFinished(view: WebView, url: String) {
                val quoted = JSONObject.quote(planJson)
                view.evaluateJavascript(
                    "try{window.__renderSandboxPlan && window.__renderSandboxPlan(JSON.parse($quoted))}catch(e){}",
                    null,
                )
            }
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    finish()
                }
            },
        )

        wv.loadUrl(SANDBOX_URL)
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
        const val EXTRA_PLAN_JSON = "planJson"
        const val SANDBOX_URL =
            "https://${HostBridge.ASSET_HOST}/assets/sandbox/index.html"

        fun intent(activity: Activity, planJson: String? = null): Intent =
            Intent(activity, GenerativeSandboxActivity::class.java).apply {
                if (!planJson.isNullOrBlank()) putExtra(EXTRA_PLAN_JSON, planJson)
            }
    }
}

object SandboxPlan {
    fun demo(): JSONObject =
        JSONObject()
            .put("schemaVersion", "0.1.0")
            .put("planId", "sandbox-demo")
            .put(
                "components",
                org.json.JSONArray()
                    .put(
                        JSONObject()
                            .put("id", "t1")
                            .put("type", "title")
                            .put("props", JSONObject().put("text", "钓鱼日志预览")),
                    )
                    .put(
                        JSONObject()
                            .put("id", "p1")
                            .put("type", "text")
                            .put(
                                "props",
                                JSONObject().put(
                                    "text",
                                    "此页在隔离 WebView 中渲染。按钮不会触发 HostBridge / capabilityIntent。",
                                ),
                            ),
                    )
                    .put(
                        JSONObject()
                            .put("id", "l1")
                            .put("type", "list")
                            .put(
                                "props",
                                JSONObject().put(
                                    "items",
                                    org.json.JSONArray()
                                        .put("次数 12")
                                        .put("累计鱼获 36")
                                        .put("最长 48cm"),
                                ),
                            ),
                    ),
            )
}

package com.lumivance.app.identity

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
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.lumivance.app.BuildConfig
import com.lumivance.app.hybrid.HybridActivity
import com.lumivance.app.ui.legal.LegalActivity
import org.json.JSONObject

/**
 * I01 Identity experience host: trusted local Web visuals + whitelist bridge.
 * Tokens never leave native [SecureGuestSessionStore]; Web cannot read them.
 */
class IdentityExperienceActivity : ComponentActivity() {

    private var webView: WebView? = null
    private lateinit var onboarding: OnboardingStore
    private lateinit var sessionStore: SecureGuestSessionStore
    private lateinit var bridge: IdentityBridge
    private var keepSplash = true

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        splash.setKeepOnScreenCondition { keepSplash }

        WindowCompat.setDecorFitsSystemWindows(window, true)
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        onboarding = OnboardingStore(applicationContext)
        sessionStore = SecureGuestSessionStore(applicationContext)

        if (BuildConfig.DEBUG && intent?.getBooleanExtra(EXTRA_RESET_ONBOARDING, false) == true) {
            onboarding.resetForDebug()
            sessionStore.clear()
        }

        val forceShow = intent?.getBooleanExtra(EXTRA_FORCE_SHOW, false) == true
        if (!forceShow && onboarding.onboardingCompleted && sessionStore.read() != null) {
            keepSplash = false
            enterApp("skip")
            return
        }

        val apiBase = intent?.getStringExtra(EXTRA_API_BASE)?.ifBlank { null }
            ?: BuildConfig.IDENTITY_API_BASE
        val api = IdentityApi(apiBase)

        bridge = IdentityBridge(
            appFilesDir = applicationContext.filesDir,
            api = api,
            sessionStore = sessionStore,
            onboarding = onboarding,
            onEnterApp = { source ->
                runOnUiThread {
                    Toast.makeText(
                        this,
                        if (source == "server") "访客会话已就绪" else "本地访客已就绪",
                        Toast.LENGTH_SHORT,
                    ).show()
                    enterApp(source)
                }
            },
            onOpenLegal = { kind ->
                runOnUiThread {
                    startActivity(LegalActivity.intent(this, kind))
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
        wv.setBackgroundColor(0xFF102A30.toInt())
        // MuMu/WebView tile memory: software layer improves first paint reliability for Canvas orb.
        wv.setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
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
            ): Boolean = request.url.host != IdentityBridge.ASSET_HOST

            override fun onPageFinished(view: WebView, url: String) {
                keepSplash = false
                if (BuildConfig.DEBUG && intent?.getBooleanExtra(EXTRA_AUTO_GUEST, false) == true) {
                    view.postDelayed({
                        view.evaluateJavascript(
                            "try{if(typeof requestGuestEntry==='function')requestGuestEntry();}catch(e){}",
                            null,
                        )
                    }, 600)
                }
            }
        }

        installMessageChannel(wv)

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    val w = webView
                    if (w != null) {
                        w.evaluateJavascript(
                            "try{if(window.route==='welcome'){false}else if(typeof window.__identityGo==='function'){window.__identityGo(window.route==='intro'?'welcome':window.route==='methods'||window.route==='guest'?'welcome':'welcome');true}else{false}}catch(e){false}",
                        ) { result ->
                            if (result == "false" || result == "null") {
                                // Let Web handle via history; else finish to launcher behavior
                                if (w.canGoBack()) w.goBack() else finish()
                            }
                        }
                    } else {
                        finish()
                    }
                }
            },
        )

        val route = intent?.getStringExtra(EXTRA_ROUTE)?.ifBlank { null }
        val q = buildString {
            if (route != null) append("route=").append(route)
            // Theme hooks from system / future personalization
        }
        val url = if (q.isNotEmpty()) "${IdentityBridge.ENTRY_URL}?$q" else IdentityBridge.ENTRY_URL
        wv.loadUrl(url)

        // Failsafe: never stick on splash forever
        wv.postDelayed({ keepSplash = false }, 2500)
    }

    private fun installMessageChannel(wv: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(
            wv,
            IdentityBridge.CHANNEL_NAME,
            setOf(IdentityBridge.ORIGIN),
        ) { _, message, sourceOrigin, _, replyProxy ->
            if (sourceOrigin.toString() != IdentityBridge.ORIGIN &&
                !sourceOrigin.toString().startsWith(IdentityBridge.ORIGIN)
            ) {
                replyProxy.postMessage(
                    JSONObject().put("type", "error").put("code", "origin_rejected").toString(),
                )
                return@addWebMessageListener
            }
            val raw = message.data ?: return@addWebMessageListener
            bridge.handle(raw) { response ->
                runOnUiThread { replyProxy.postMessage(response) }
            }
        }
    }

    private fun enterApp(source: String) {
        val i = Intent(this, HybridActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(HybridActivity.EXTRA_FROM_IDENTITY, source)
        startActivity(i)
        finish()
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
        const val EXTRA_FORCE_SHOW = "forceShow"
        const val EXTRA_RESET_ONBOARDING = "resetOnboarding"
        const val EXTRA_ROUTE = "route"
        const val EXTRA_API_BASE = "apiBase"
        const val EXTRA_AUTO_GUEST = "autoGuest"
    }
}

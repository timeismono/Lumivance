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
import androidx.activity.OnBackPressedCallback
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.WindowCompat
import androidx.fragment.app.FragmentActivity
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.lumivance.app.BuildConfig
import com.lumivance.app.hybrid.HybridActivity
import com.lumivance.app.ui.legal.LegalActivity
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * Identity experience host: trusted local Web visuals + whitelist bridge.
 * Tokens never leave native [SecureSessionStore]; Web cannot read them.
 */
class IdentityExperienceActivity : FragmentActivity() {

    private var webView: WebView? = null
    private lateinit var onboarding: OnboardingStore
    private lateinit var sessionStore: SecureSessionStore
    private lateinit var localLock: LocalLockStore
    private lateinit var bridge: IdentityBridge
    private var keepSplash = true
    private var pendingEnterSource: String? = null
    /** Avoid re-locking while finishing into Hybrid after a successful unlock. */
    private var suppressRelockOnStop = false
    private val bootstrapIo = Executors.newSingleThreadExecutor()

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
        sessionStore = SecureSessionStore(applicationContext)
        localLock = LocalLockStore(applicationContext)

        if (BuildConfig.DEBUG && intent?.getBooleanExtra(EXTRA_RESET_ONBOARDING, false) == true) {
            onboarding.resetForDebug()
            sessionStore.clear()
            localLock.enabled = false
            localLock.markLocked()
        }

        val apiBase = intent?.getStringExtra(EXTRA_API_BASE)?.ifBlank { null }
            ?: BuildConfig.IDENTITY_API_BASE
        if (!BuildConfig.DEBUG && apiBase.startsWith("http://")) {
            Toast.makeText(this, "正式构建禁止明文 HTTP 身份接口", Toast.LENGTH_LONG).show()
            finish()
            return
        }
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
                        when (source) {
                            "server" -> "身份已就绪"
                            "local_offline" -> "本地访客已就绪"
                            else -> "已进入应用"
                        },
                        Toast.LENGTH_SHORT,
                    ).show()
                    // After auth, stay on identity center when forced; otherwise enter app.
                    if (intent?.getBooleanExtra(EXTRA_FORCE_SHOW, false) == true &&
                        intent?.getStringExtra(EXTRA_ROUTE) == "identity"
                    ) {
                        // keep Web UI for center
                    } else if (intent?.getBooleanExtra(EXTRA_STAY_ON_IDENTITY, false) == true) {
                        // keep
                    } else {
                        maybeEnterApp(source)
                    }
                }
            },
            onOpenLegal = { kind ->
                runOnUiThread {
                    startActivity(LegalActivity.intent(this, kind))
                }
            },
            appContext = applicationContext,
        )
        bridge.onBiometricUnlock = { cb ->
            runOnUiThread {
                LocalBiometricGate.prompt(this) { ok, msg ->
                    if (ok) {
                        localLock.markUnlocked()
                        val pending = pendingEnterSource
                        val lockRoute =
                            intent?.getStringExtra(EXTRA_ROUTE) == "lock"
                        if (pending != null) {
                            pendingEnterSource = null
                            enterApp(pending)
                        } else if (lockRoute) {
                            // Returned from Hybrid/shell lock gate — resume app shell.
                            enterApp("local_unlock")
                        }
                    }
                    cb(ok, msg)
                }
            }
        }
        bridge.localLockStore = localLock
        bridge.identityStateProvider = {
            IdentitySessionState.fromStores(
                onboarding,
                sessionStore.read(),
                localLock.requiresPrompt(),
                networkOnline = null,
            )
        }

        val forceShow = intent?.getBooleanExtra(EXTRA_FORCE_SHOW, false) == true
        if (!forceShow && onboarding.onboardingCompleted && sessionStore.read() != null) {
            bootstrapIo.execute {
                val ok = bridge.ensureSessionFresh()
                runOnUiThread {
                    keepSplash = false
                    if (ok && sessionStore.read() != null) {
                        maybeEnterApp("skip")
                    } else {
                        // Session revoked/expired — show identity UI again.
                        mountWebUi()
                    }
                }
            }
            return
        }

        mountWebUi()
        // If lock required while showing identity UI, force lock route.
        if (localLock.requiresPrompt()) {
            webView?.postDelayed({
                webView?.evaluateJavascript(
                    "try{if(typeof window.__identityGo==='function')window.__identityGo('lock');}catch(e){}",
                    null,
                )
            }, 400)
        }
    }

    private fun maybeEnterApp(source: String) {
        if (localLock.requiresPrompt()) {
            pendingEnterSource = source
            mountWebUi()
            webView?.postDelayed({
                webView?.evaluateJavascript(
                    "try{if(typeof window.__identityGo==='function')window.__identityGo('lock');}catch(e){}",
                    null,
                )
            }, 500)
            return
        }
        enterApp(source)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun mountWebUi() {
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
        // Prefer hardware; SOFTWARE on some MuMu builds yields blank first paint.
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
            // Packaged assets only; never serve a stale cached identity page.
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
                            "try{if(window.route==='welcome'){false}else if(typeof window.__identityGo==='function'){window.__identityGo(window.route==='intro'?'welcome':window.route==='code'?'email':window.route==='email'||window.route==='guest'||window.route==='methods'||window.route==='recovery'?'welcome':'welcome');true}else{false}}catch(e){false}",
                        ) { result ->
                            if (result == "false" || result == "null") {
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
        val theme = intent?.getStringExtra(EXTRA_THEME)?.ifBlank { null }
        val reduce = intent?.getBooleanExtra(EXTRA_REDUCE, false) == true
        val large = intent?.getBooleanExtra(EXTRA_LARGE, false) == true
        val q = buildString {
            val parts = mutableListOf<String>()
            if (route != null) parts += "route=$route"
            if (theme != null) parts += "theme=$theme"
            if (reduce) parts += "reduce=1"
            if (large) parts += "large=1"
            append(parts.joinToString("&"))
        }
        val url = if (q.isNotEmpty()) "${IdentityBridge.ENTRY_URL}?$q" else IdentityBridge.ENTRY_URL
        wv.loadUrl(url)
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
        suppressRelockOnStop = true
        val i = Intent(this, HybridActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(HybridActivity.EXTRA_FROM_IDENTITY, source)
        startActivity(i)
        finish()
    }

    override fun onStop() {
        if (::localLock.isInitialized && localLock.enabled && !suppressRelockOnStop) {
            // Re-lock when leaving foreground so resume cannot skip biometric.
            localLock.markLocked()
        }
        super.onStop()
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
        const val EXTRA_THEME = "theme"
        const val EXTRA_REDUCE = "reduce"
        const val EXTRA_LARGE = "large"
        const val EXTRA_STAY_ON_IDENTITY = "stayOnIdentity"
    }
}

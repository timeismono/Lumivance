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
import com.lumivance.app.data.ServiceConnection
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
    private var enteredApp = false
    private var backCallbackInstalled = false
    private val bootstrapIo = Executors.newSingleThreadExecutor()
    // Orbit Cinematic 4.2 splash gate: animation and identity bootstrap run
    // in parallel; navigation happens only when BOTH have finished.
    private var splashGateActive = false
    private var splashFinished = false
    private var splashBootstrapResult: String? = null // enter | welcome | error
    private var splashBootstrapRunning = false
    private var splashBootstrapGeneration = 0

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        splash.setKeepOnScreenCondition { keepSplash }

        WindowCompat.setDecorFitsSystemWindows(window, true)
        onboarding = OnboardingStore(applicationContext)
        sessionStore = SecureSessionStore(applicationContext)
        localLock = LocalLockStore(applicationContext)
        val api = IdentityApi(ServiceConnection.baseUrl)

        bridge = IdentityBridge(
            appFilesDir = applicationContext.filesDir,
            api = api,
            sessionStore = sessionStore,
            onboarding = onboarding,
            onEnterApp = { source ->
                runOnUiThread {
                    // After auth, stay on identity center when forced; otherwise enter app.
                    // The success toast fires only on the path that actually
                    // enters (or stays by design) — never next to a lock
                    // intercept, which used to read as success+failure.
                    if (intent?.getBooleanExtra(EXTRA_FORCE_SHOW, false) == true &&
                        intent?.getStringExtra(EXTRA_ROUTE) == "identity"
                    ) {
                        showReadyToast(source)
                    } else if (intent?.getBooleanExtra(EXTRA_STAY_ON_IDENTITY, false) == true) {
                        showReadyToast(source)
                    } else {
                        maybeEnterApp(source, announce = true)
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
        bridge.onSplashEvent = { event ->
            runOnUiThread { onSplashEvent(event) }
        }
        bridge.onCloseIdentity = {
            runOnUiThread {
                // Identity center was opened on top of the app shell
                // (我的/设置): finish back to that page. Never route to
                // welcome/login and never clear the session. Suppress
                // re-lock so LocalLock does not bounce the shell to lock.
                suppressRelockOnStop = true
                if (intent?.getStringExtra(EXTRA_ROUTE) == "identity") {
                    finish()
                } else if (sessionStore.read() != null) {
                    enterApp("identity_close")
                } else {
                    finish()
                }
            }
        }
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
        window.decorView.postDelayed({ keepSplash = false }, 2000)
        // Orbit Cinematic: ordinary cold start plays the 3.8s brand animation
        // while identity/service checks run in parallel. In-app returns
        // (forceShow/stay/route), process restore and LocalLock skip it —
        // security gates are never delayed behind decoration.
        val stayOnIdentity = forceShow ||
            intent?.getBooleanExtra(EXTRA_STAY_ON_IDENTITY, false) == true ||
            intent?.getStringExtra(EXTRA_ROUTE) != null
        if (savedInstanceState == null && !stayOnIdentity && !localLock.requiresPrompt()) {
            splashGateActive = true
            mountWebUi(splash = true)
            startSplashBootstrap()
            return
        }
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

    private fun startSplashBootstrap() {
        if (splashBootstrapRunning) return
        if (!(onboarding.onboardingCompleted && sessionStore.read() != null)) {
            // First use / no session: welcome is the target. Warm the service
            // connection in parallel without blocking the transition.
            splashBootstrapResult = "welcome"
            bootstrapIo.execute {
                runCatching { IdentityApi(ServiceConnection.baseUrl).capabilities() }
            }
            resolveSplashGate()
            return
        }
        splashBootstrapRunning = true
        val generation = ++splashBootstrapGeneration
        bootstrapIo.execute {
            val result = try {
                val ok = bridge.ensureSessionFresh()
                if (ok && sessionStore.read() != null) "enter" else "welcome"
            } catch (e: Exception) {
                "error"
            }
            runOnUiThread {
                if (generation != splashBootstrapGeneration) return@runOnUiThread
                splashBootstrapRunning = false
                splashBootstrapResult = result
                resolveSplashGate()
            }
        }
    }

    private fun onSplashEvent(event: String) {
        when (event) {
            "splashDone" -> {
                splashFinished = true
                resolveSplashGate()
            }
            "splashRetry" -> {
                if (splashGateActive && !splashBootstrapRunning) {
                    splashBootstrapResult = null
                    startSplashBootstrap()
                }
            }
            "splashWelcome" -> {
                // User chose welcome from the waiting state; a late bootstrap
                // result must not yank them into the app afterwards.
                splashGateActive = false
                splashBootstrapGeneration++
                splashBootstrapResult = null
            }
        }
    }

    private fun resolveSplashGate() {
        if (!splashGateActive || !splashFinished) return
        val result = splashBootstrapResult ?: return // still checking; Web shows waiting state
        if (result == "error") {
            // Explicit failure surface with retry/welcome — never loop the
            // animation to mask a failed startup. Gate stays open for retry.
            webView?.evaluateJavascript(
                "try{if(window.__orbitResolve)window.__orbitResolve('error');}catch(e){}",
                null,
            )
            return
        }
        splashGateActive = false
        keepSplash = false
        if (result == "enter") {
            if (localLock.requiresPrompt()) {
                webView?.evaluateJavascript(
                    "try{if(window.__orbitResolve)window.__orbitResolve('lock');}catch(e){}",
                    null,
                )
            }
            maybeEnterApp("skip")
        } else {
            webView?.evaluateJavascript(
                "try{if(window.__orbitResolve)window.__orbitResolve('welcome');}catch(e){}",
                null,
            )
        }
    }

    private fun showReadyToast(source: String) {
        Toast.makeText(
            this,
            when (source) {
                "server" -> "身份已就绪"
                "local_offline" -> "本地访客已就绪"
                else -> "已进入应用"
            },
            Toast.LENGTH_SHORT,
        ).show()
    }

    private fun maybeEnterApp(source: String, announce: Boolean = false) {
        if (localLock.requiresPrompt()) {
            // Explicit lock page — reuse the mounted WebView instead of
            // remounting (which dropped the guest success reply and left
            // the user on the guest page with contradictory toasts).
            pendingEnterSource = source
            if (webView == null) mountWebUi()
            webView?.postDelayed({
                webView?.evaluateJavascript(
                    "try{if(typeof window.__identityGo==='function')window.__identityGo('lock');}catch(e){}",
                    null,
                )
            }, 500)
            return
        }
        if (announce) showReadyToast(source)
        enterApp(source)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun mountWebUi(splash: Boolean = false) {
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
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

            }
        }

        installMessageChannel(wv)

        if (!backCallbackInstalled) {
            backCallbackInstalled = true
            onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    val w = webView
                    if (w != null) {
                        w.evaluateJavascript(
                            // Same back map as the on-screen arrow
                            // (window.__identityBack in identity/index.html):
                            // identity center entered from the app closes
                            // back to the previous page, sub-pages return
                            // to identity, login-flow pages return to
                            // welcome. false = host finishes.
                            "try{if(typeof window.__identityBack==='function'){window.__identityBack()}else{false}}catch(e){false}",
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
        }

        val route = intent?.getStringExtra(EXTRA_ROUTE)?.ifBlank { null }
        val theme = intent?.getStringExtra(EXTRA_THEME)?.ifBlank { null }
        val reduce = intent?.getBooleanExtra(EXTRA_REDUCE, false) == true
        val large = intent?.getBooleanExtra(EXTRA_LARGE, false) == true
        val q = buildString {
            val parts = mutableListOf<String>()
            if (splash) parts += "splash=1"
            if (route != null) parts += "route=$route"
            if (route == "identity") parts += "from=app"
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
        ) { _, message, sourceOrigin, isMainFrame, replyProxy ->
            if (!isMainFrame || sourceOrigin.toString() != IdentityBridge.ORIGIN) {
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
        if (enteredApp || isFinishing) return
        enteredApp = true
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
        const val EXTRA_ROUTE = "route"
        const val EXTRA_THEME = "theme"
        const val EXTRA_REDUCE = "reduce"
        const val EXTRA_LARGE = "large"
        const val EXTRA_STAY_ON_IDENTITY = "stayOnIdentity"
    }
}

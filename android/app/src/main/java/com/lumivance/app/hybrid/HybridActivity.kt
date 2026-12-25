package com.lumivance.app.hybrid

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.BackEventCompat
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import android.webkit.WebViewClient
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.lumivance.app.BuildConfig
import com.lumivance.app.data.ServiceConnection
import com.lumivance.app.MainActivity
import com.lumivance.app.data.LocalAlbumStore
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.data.LocalHomeStore
import com.lumivance.app.data.LocalLifeStore
import com.lumivance.app.data.LocalMemoryStore
import com.lumivance.app.data.LocalModulesStore
import com.lumivance.app.data.LocalPersonalStore
import com.lumivance.app.data.LocalSensitiveStore
import com.lumivance.app.identity.LocalLockStore
import com.lumivance.app.identity.OnboardingStore
import com.lumivance.app.identity.SecureSessionStore
import org.json.JSONObject
import java.io.File
import java.util.UUID

/**
 * Product hybrid shell: trusted Living Light Web UI + [HostBridge] (U02 App Shell).
 */
class HybridActivity : ComponentActivity() {

    private var webView: WebView? = null
    private lateinit var bridge: HostBridge
    private var openedSpace: String? = null
    private lateinit var lifeStore: LocalLifeStore
    private lateinit var personalStore: LocalPersonalStore
    private lateinit var albumStore: LocalAlbumStore
    private lateinit var pendingStore: PendingCapabilityStore
    private lateinit var executor: CapabilityExecutor
    private lateinit var voice: VoiceSessionController
    private lateinit var audioDiag: AudioDiagnosticController
    private lateinit var localLock: LocalLockStore
    private var pendingVoiceAfterPermission = false
    private var pendingAudioDiagAction: String? = null

    // phone.call native-only state. Resolved numbers live only in these
    // in-memory maps: never in Web params, never sent to the server/model.
    private data class ResolvedCall(val name: String, val number: String)
    private val resolvedCalls = mutableMapOf<String, ResolvedCall>()
    private val candidateTokens = mutableMapOf<String, Pair<PhoneCandidate, Long>>()
    private var pendingContactsApproval: PendingCapabilityStore.Pending? = null
    private var pendingDial: Pair<String, ResolvedCall>? = null

    private val contactsPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val pending = pendingContactsApproval
            pendingContactsApproval = null
            if (pending == null) return@registerForActivityResult
            if (granted) {
                resolvePhoneName(pending, JSONObject(pending.paramsJson).optString("name").trim())
            } else {
                failPhone(
                    pending, "contacts_permission_denied",
                    "没有通讯录权限，我找不到这个联系人。你可以直接告诉我号码，或在拨号盘里自己拨。",
                )
            }
        }

    private val callPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val dial = pendingDial
            pendingDial = null
            if (dial == null) return@registerForActivityResult
            // Approved already; without CALL_PHONE we degrade to the dialer
            // pre-filled, and the user presses call themselves.
            dialNumber(dial.first, dial.second, direct = granted)
        }

    private val approvalLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val requestId = result.data?.getStringExtra(ApprovalActivity.EXTRA_REQUEST_ID).orEmpty()
            if (requestId.isBlank()) return@registerForActivityResult
            val active = SecureSessionStore(applicationContext).read()
            if (active?.spaceId != openedSpace || localLock.requiresPrompt()) return@registerForActivityResult
            val pending = pendingStore.get(requestId) ?: return@registerForActivityResult
            if (result.resultCode == Activity.RESULT_OK) {
                if (pending.capabilityId == CapabilityId.PhoneCall.id) {
                    // Dial on-device only. phone.call is excluded from the
                    // server dual-write below: numbers never leave the phone.
                    executePhoneCall(pending)
                    return@registerForActivityResult
                }
                if (pending.capabilityId == CapabilityId.ModulePublish.id) {
                    executeModulePublish(pending, active)
                    return@registerForActivityResult
                }
                val params = JSONObject(pending.paramsJson)
                val exec = executor.execute(pending.capabilityId, params)
                // Also attempt server Capability Gateway when session is available (U05.1 dual-write).
                Thread {
                    runCatching {
                        val session = active
                        if (session != null &&
                            session.source == "server" &&
                            !session.accessToken.startsWith("local.")
                        ) {
                            val api = com.lumivance.app.data.ServerApi(
                                ServiceConnection.baseUrl,
                                session.accessToken,
                            )
                            val issued = api.post(
                                "/v1/gateway/approvals",
                                JSONObject()
                                    .put("capabilityId", pending.capabilityId)
                                    .put("params", params),
                            )
                            if (issued.optBoolean("ok") && issued.has("approvalToken")) {
                                api.post(
                                    "/v1/gateway/execute",
                                    JSONObject()
                                        .put("capabilityId", pending.capabilityId)
                                        .put("params", params)
                                        .put("approvalToken", issued.getString("approvalToken")),
                                )
                            }
                        }
                    }
                }.start()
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
                pushHostEvent(JSONObject().put("type", "projectionDirty").put("resource", "life"))
                pushHostEvent(JSONObject().put("type", "projectionDirty").put("resource", "memory"))
            } else {
                resolvedCalls.remove(requestId)
                pendingStore.remove(requestId)
                pushHostEvent(
                    JSONObject()
                        .put("type", "capabilityResult")
                        .put("requestId", requestId)
                        .put("capabilityId", pending.capabilityId)
                        .put("status", "denied")
                        .put("executed", false)
                        .put(
                            "message",
                            if (pending.capabilityId == CapabilityId.PhoneCall.id) {
                                "已取消拨打"
                            } else {
                                "已拒绝"
                            },
                        ),
                )
            }
        }


    /** Approved module.publish: issue server approval + publish candidate.
     *  Token stays native; Web only sees the result event. */
    private fun executeModulePublish(
        pending: PendingCapabilityStore.Pending,
        active: SecureSessionStore.Session?,
    ) {
        val params = JSONObject(pending.paramsJson)
        val moduleId = params.optString("moduleId")
        val candidateId = params.optString("candidateId")
        val displayName = params.optString("displayName").ifBlank { moduleId }
        pendingStore.remove(pending.requestId)
        Thread {
            var ok = false
            var message = "模块发布失败，请确认服务端已连接"
            runCatching {
                if (active != null && active.source == "server" &&
                    !active.accessToken.startsWith("local.")
                ) {
                    val api = com.lumivance.app.data.ServerApi(
                        ServiceConnection.baseUrl,
                        active.accessToken,
                    )
                    // Ensure test install exists, then approval-bound publish.
                    runCatching {
                        api.post("/v1/studio/candidates/$candidateId/install-test", JSONObject())
                    }
                    val issued = api.post(
                        "/v1/gateway/approvals",
                        JSONObject()
                            .put("capabilityId", "module.publish")
                            .put(
                                "params",
                                JSONObject()
                                    .put("moduleId", moduleId)
                                    .put("candidateId", candidateId),
                            ),
                    )
                    if (issued.optBoolean("ok") && issued.has("approvalToken")) {
                        val published = api.post(
                            "/v1/studio/candidates/$candidateId/publish",
                            JSONObject().put(
                                "approvalToken",
                                issued.getString("approvalToken"),
                            ),
                        )
                        val mod = published.optJSONObject("module")
                        ok = mod?.optString("status") == "active" ||
                            published.optBoolean("publishAvailable", false)
                        if (ok) message = "已创建私人模块「$displayName」，到生活页私人分类打开打卡"
                    }
                }
            }
            runOnUiThread {
                pushHostEvent(
                    JSONObject()
                        .put("type", "capabilityResult")
                        .put("requestId", pending.requestId)
                        .put("capabilityId", pending.capabilityId)
                        .put("status", if (ok) "executed" else "failed")
                        .put("executed", ok)
                        .put("message", message)
                        .put("entityId", moduleId),
                )
                pushHostEvent(JSONObject().put("type", "projectionDirty").put("resource", "life"))
                pushHostEvent(JSONObject().put("type", "projectionDirty").put("resource", "studio"))
            }
        }.start()
    }

    private lateinit var travelAtlas: TravelAtlasHost
    private val atlasPickContract = ActivityResultContracts.PickMultipleVisualMedia(9)
    private val travelPicker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val uris = atlasPickContract.parseResult(result.resultCode, result.data)
        if (::travelAtlas.isInitialized) travelAtlas.picked(uris)
    }
    private val atlasFiles = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (::travelAtlas.isInitialized) travelAtlas.picked(uris)
    }

    private val attachmentPicker =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
            if (uri == null) {
                pushHostEvent(
                    JSONObject()
                        .put("type", "attachment")
                        .put("ok", false)
                        .put("code", "cancelled"),
                )
                return@registerForActivityResult
            }
            if (::bridge.isInitialized) {
                bridge.setPendingAttachment(readAttachmentMeta(uri))
            }
        }

    // Album import is separate from the assistant attachment picker so the
    // two flows can never consume each other's result. Photos stay on-device.
    private val albumPicker =
        registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris: List<Uri> ->
            if (uris.isEmpty()) {
                pushHostEvent(
                    JSONObject()
                        .put("type", "album")
                        .put("ok", false)
                        .put("code", "cancelled"),
                )
                return@registerForActivityResult
            }
            if (!::albumStore.isInitialized) return@registerForActivityResult
            val picked = uris.take(LocalAlbumStore.MAX_PICK)
            val skipped = uris.size - picked.size
            Thread {
                var imported = 0
                val errors = org.json.JSONArray()
                picked.forEach { uri ->
                    when (val result = albumStore.import(contentResolver, uri)) {
                        is LocalAlbumStore.ImportResult.Ok -> imported++
                        is LocalAlbumStore.ImportResult.Err ->
                            errors.put(JSONObject().put("code", result.code).put("message", result.message))
                    }
                }
                runOnUiThread {
                    pushHostEvent(
                        JSONObject()
                            .put("type", "album")
                            .put("ok", imported > 0)
                            .put("status", "imported")
                            .put("imported", imported)
                            .put("skipped", skipped)
                            .put("errors", errors),
                    )
                    if (imported > 0) {
                        pushHostEvent(
                            JSONObject().put("type", "projectionDirty").put("resource", "memory"),
                        )
                    }
                }
            }.start()
        }

    private val micPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted && pendingVoiceAfterPermission) {
                pendingVoiceAfterPermission = false
                pushHostEvent(voice.handle("start"))
            } else if (granted && pendingAudioDiagAction != null) {
                val action = pendingAudioDiagAction
                pendingAudioDiagAction = null
                if (::audioDiag.isInitialized && action != null) {
                    pushHostEvent(audioDiag.handle(action).put("ok", true))
                }
            } else if (!granted) {
                pendingVoiceAfterPermission = false
                pendingAudioDiagAction = null
                pushHostEvent(
                    JSONObject()
                        .put("type", "voiceState")
                        .put("state", "idle")
                        .put("reason", "permission_denied")
                        .put("asr", false)
                        .put("tts", false)
                        .put("stub", false)
                        .put("preview", false)
                        .put("mode", "LIVE")
                        .put("audioLevel", 0)
                        .put("caption", "需要麦克风权限才能开始语音会话"),
                )
                pushHostEvent(
                    JSONObject()
                        .put("type", "audioDiag")
                        .put("ok", false)
                        .put("micPermission", false)
                        .put("captureStatus", "permission_denied")
                        .put("lastError", "RECORD_AUDIO denied by user"),
                )
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onKeyShortcut(keyCode: Int, event: android.view.KeyEvent): Boolean {
        if (keyCode == android.view.KeyEvent.KEYCODE_K && event.isCtrlPressed && webView?.hasWindowFocus() == true) {
            webView?.evaluateJavascript("if (!document.querySelector('.modal')) document.querySelector('#topbar [data-u02=find]')?.click()", null)
            return true
        }
        return super.onKeyShortcut(keyCode, event)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val session = SecureSessionStore(applicationContext).read()
        if (session == null) {
            startActivity(Intent(this, com.lumivance.app.identity.IdentityExperienceActivity::class.java))
            finish()
            return
        }
        openedSpace = session.spaceId
        // RC.1 stored offline records under device-wide names. Keep them accessible only offline.
        val contentContext = if (session.source == "local_offline") applicationContext
        else object : android.content.ContextWrapper(applicationContext) {
            override fun getSharedPreferences(name: String, mode: Int): android.content.SharedPreferences =
                super.getSharedPreferences("$name.space.${session.userId}.${session.spaceId}", mode)
        }
        lifeStore = LocalLifeStore(contentContext)
        personalStore = LocalPersonalStore(contentContext)
        // Per-space private directory; digest key mirrors the prefs isolation above.
        albumStore = LocalAlbumStore(
            File(
                File(applicationContext.filesDir, "album"),
                LocalAlbumStore.spaceKey(session.source, session.userId, session.spaceId),
            ),
        )
        pendingStore = PendingCapabilityStore(contentContext)
        executor = CapabilityExecutor(lifeStore, personalStore)
        localLock = LocalLockStore(applicationContext)
        travelAtlas = TravelAtlasHost(applicationContext, session.source, session.userId, session.spaceId,
            memory = LocalMemoryStore(contentContext),
            authorized = {
                val active = SecureSessionStore(applicationContext).read()
                !isFinishing && !isDestroyed && !localLock.requiresPrompt() &&
                    active?.userId == session.userId && active.spaceId == session.spaceId && active.source == session.source
            },
            pick = { files -> runOnUiThread {
                if (!isFinishing && !localLock.requiresPrompt()) {
                    if (files) atlasFiles.launch(arrayOf("image/*"))
                    else {
                        val request = androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                        val intent = atlasPickContract.createIntent(this, request)
                        intent.putExtra("android.provider.extra.REQUEST_LOCATION_METADATA_ACCESS",true)
                        travelPicker.launch(intent)
                    }
                }
            } },
            event = { evt -> runOnUiThread { pushHostEvent(evt) } },
        )
        voice = VoiceSessionController(
            applicationContext,
            onState = { evt -> runOnUiThread { pushHostEvent(evt) } },
            transcribeAudio = { bytes, durationMs, callback ->
                Thread({
                    val active = SecureSessionStore(applicationContext).read()
                    if (active == null || active.source != "server" ||
                        active.accessToken.startsWith("local.")
                    ) {
                        callback(null, "云端转写需要已登录服务端账号（本地访客无法转写）。请先登录或改用文字。")
                    } else {
                        val result = CloudTranscriber.transcribe(
                            active.accessToken, bytes, durationMs,
                        )
                        callback(result.text, result.errorMessage)
                    }
                }, "lumi-cloud-asr").apply { isDaemon = true; start() }
            },
            synthesizeSpeech = { text, callback ->
                Thread({
                    val active = SecureSessionStore(applicationContext).read()
                    if (active == null || active.source != "server" ||
                        active.accessToken.startsWith("local.")
                    ) {
                        callback(null, "服务端朗读需要已登录服务端账号（本地访客无法合成）。请先登录或改用文字。")
                    } else {
                        val result = CloudSpeaker.synthesize(active.accessToken, text)
                        callback(result.audio, result.errorMessage)
                    }
                }, "lumi-server-tts").apply { isDaemon = true; start() }
            },
        )
        audioDiag = AudioDiagnosticController(applicationContext) { evt ->
            runOnUiThread { pushHostEvent(evt) }
        }
        voice.onFinalTranscript = { transcript ->
            runOnUiThread {
                pushHostEvent(
                    JSONObject()
                        .put("type", "voiceTranscript")
                        .put("text", transcript)
                        .put("source", "asr"),
                )
            }
            // Phone intent is handled on-device: the contact name/number
            // never goes to the server or model, and dialling still needs
            // the native approval popup.
            val phoneIntent = PhoneIntentParser.parse(transcript)
            if (phoneIntent != null && ::pendingStore.isInitialized) {
                val params = JSONObject()
                phoneIntent.name?.let { params.put("name", it) }
                phoneIntent.number?.let { params.put("number", it) }
                if (CapabilityCatalog.validateParams(CapabilityId.PhoneCall.id, params)) {
                    val pending = pendingStore.enqueue(CapabilityId.PhoneCall.id, params)
                    runOnUiThread {
                        voice.speak(
                            if (PhoneCallPrefs.dialWithoutConfirmation(applicationContext)) {
                                "好的，正在为你拨打。"
                            } else {
                                "好的，我来准备拨打，请在弹窗里确认号码。"
                            },
                        )
                        preparePhoneApproval(pending)
                    }
                } else {
                    runOnUiThread {
                        voice.speak("这个号码我不能直接拨打，紧急或付费号码请你自己拨。")
                        pushHostEvent(
                            JSONObject()
                                .put("type", "capabilityResult")
                                .put("capabilityId", CapabilityId.PhoneCall.id)
                                .put("status", "failed")
                                .put("executed", false)
                                .put("message", "紧急或付费号码不能由 AI 拨打，请你自己拨打。"),
                        )
                    }
                }
            } else if (PhoneControlPlanner.looksLikeControlRequest(transcript)) {
                // Phone-control tasks are planned on-device; screen text
                // never goes to the server/model. Per-step overlay approval
                // still applies.
                runOnUiThread {
                    val res = PhoneControlController.start(applicationContext, transcript)
                    voice.speak(
                        res.optString("message").ifBlank { "好的，请在弹窗里确认计划。" },
                    )
                }
            } else if (::bridge.isInitialized) {
                // Shared chat session: stream reply then TTS (never returns tokens).
                bridge.handleVoiceUtterance(transcript) { reply ->
                    runOnUiThread { voice.speak(reply) }
                }
            }
        }
        bridge = HostBridge(
            appContext = applicationContext,
            lifeStore = lifeStore,
            pendingStore = pendingStore,
            voice = voice,
            audioDiag = audioDiag,
            personalStore = personalStore,
            memoryStore = LocalMemoryStore(contentContext),
            homeStore = LocalHomeStore(contentContext),
            sensitiveStore = LocalSensitiveStore(contentContext),
            modulesStore = LocalModulesStore(contentContext),
            experienceStore = LocalExperienceStore(contentContext),
            sessionStore = SecureSessionStore(applicationContext),
            onboardingStore = OnboardingStore(applicationContext),
            localLockStore = localLock,
            onOpenSettings = { model ->
                runOnUiThread {
                    if (!localLock.requiresPrompt()) {
                        val settings = CoreSettings(this, localLock)
                        if (model) settings.models() else settings.connection()
                    }
                }
            },
            onOpenComposeLegacy = {
                startActivity(Intent(this, MainActivity::class.java))
            },
            onRequestApproval = { pending ->
                runOnUiThread {
                    if (pending.capabilityId == CapabilityId.PhoneCall.id) {
                        preparePhoneApproval(pending)
                        return@runOnUiThread
                    }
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
            onOpenIdentity = {
                runOnUiThread {
                    startActivity(
                        Intent(this, com.lumivance.app.identity.IdentityExperienceActivity::class.java)
                            .putExtra(
                                com.lumivance.app.identity.IdentityExperienceActivity.EXTRA_FORCE_SHOW,
                                true,
                            )
                            .putExtra(
                                com.lumivance.app.identity.IdentityExperienceActivity.EXTRA_ROUTE,
                                "identity",
                            )
                            .putExtra(
                                com.lumivance.app.identity.IdentityExperienceActivity.EXTRA_STAY_ON_IDENTITY,
                                true,
                            ),
                    )
                }
            },
            onOpenGenerativeSandbox = { planJson ->
                runOnUiThread {
                    startActivity(GenerativeSandboxActivity.intent(this, planJson))
                }
            },
            onUiCacheCleared = {
                runOnUiThread {
                    pushHostEvent(JSONObject().put("type", "uiCacheCleared"))
                    pushAllProjections()
                }
            },
            onHostEvent = { evt ->
                runOnUiThread { pushHostEvent(evt) }
            },
            onPageChanged = { page ->
                runOnUiThread {
                    if (page != "voice") {
                        voice.handle("stop")
                    }
                    if (page != "audioDiag" && ::audioDiag.isInitialized) {
                        audioDiag.handle("release")
                    }
                }
            },
            onPickAttachment = { mime ->
                runOnUiThread {
                    val types =
                        when {
                            mime.startsWith("image") -> arrayOf("image/*")
                            mime == "*/*" || mime == "application/*" ->
                                arrayOf(
                                    "image/*",
                                    "application/pdf",
                                    "text/plain",
                                )
                            else -> arrayOf(mime)
                        }
                    attachmentPicker.launch(types)
                }
            },
            albumStore = albumStore,
            travelAtlas = travelAtlas,
            onPickAlbum = {
                runOnUiThread {
                    albumPicker.launch(arrayOf("image/jpeg", "image/png", "image/webp", "image/gif"))
                }
            },
            onPhoneControl = { json -> handlePhoneControl(json) },
            onPhoneCallSettings = { json -> handlePhoneCallSettings(json) },
        )
        PhoneControlController.setListener { evt ->
            runOnUiThread { pushHostEvent(evt) }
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
            .addPathHandler("/album/", AlbumAssetHandler(albumStore))
            .addPathHandler("/atlas-media/",travelAtlas)
            .build()

        val wv = WebView(this).also { webView = it }
        root.addView(
            wv,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            // Assets are packaged with the APK; never serve a stale cached page
            // from a previous build (that is how an old UI can survive an update).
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
        wv.webChromeClient = object : WebChromeClient() {
            override fun onJsPrompt(
                view: WebView?,
                url: String?,
                message: String?,
                defaultValue: String?,
                result: android.webkit.JsPromptResult?,
            ): Boolean {
                // Prefer in-app sheet; if legacy prompt fires, cancel without exposing asset host URL.
                result?.cancel()
                return true
            }

            override fun onJsAlert(
                view: WebView?,
                url: String?,
                message: String?,
                result: android.webkit.JsResult?,
            ): Boolean {
                result?.confirm()
                return true
            }

            override fun onJsConfirm(
                view: WebView?,
                url: String?,
                message: String?,
                result: android.webkit.JsResult?,
            ): Boolean {
                result?.cancel()
                return true
            }
        }
        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest,
            ): Boolean = request.url.host != HostBridge.ASSET_HOST

            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: android.webkit.WebResourceError,
            ) {
                if (request.isForMainFrame && !isFinishing) {
                    Ll4Dialog.show(
                        this@HybridActivity,
                        title = "生活空间暂时无法打开",
                        message = "可以重新加载，或检查本机服务。",
                        actions = listOf(
                            Ll4Dialog.Action("重新加载", primary = true) {
                                view.loadUrl(HostBridge.ENTRY_URL); true
                            },
                            Ll4Dialog.Action("检查连接") {
                                CoreSettings(this@HybridActivity, localLock).connection(); true
                            },
                            Ll4Dialog.Action("退出", ghost = true) { finish(); true },
                        ),
                    )
                }
            }

            override fun onPageFinished(view: WebView, url: String) {
                if (url != HostBridge.ENTRY_URL) return
                injectOverlay(view)
                view.postDelayed({ pushAllProjections(view) }, 150)
                view.postDelayed({ pushAllProjections(view) }, 700)
            }
        }

        installMessageChannel(wv)

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackStarted(backEvent: BackEventCompat) {
                    webView?.evaluateJavascript("window.LiquidMotion?.backGesture('start')", null)
                }

                override fun handleOnBackProgressed(backEvent: BackEventCompat) {
                    val progress = backEvent.progress.coerceIn(0f, 1f)
                    webView?.evaluateJavascript("window.LiquidMotion?.backGesture('progress',$progress)", null)
                }

                override fun handleOnBackCancelled() {
                    webView?.evaluateJavascript("window.LiquidMotion?.backGesture('cancel')", null)
                }

                override fun handleOnBackPressed() {
                    val w = webView
                    if (w == null) {
                        finish()
                    } else {
                        w.evaluateJavascript("window.LiquidMotion?.backGesture('commit'); window.lumiBack ? window.lumiBack() : false") {
                            if (it != "true" && !isFinishing) finish()
                        }
                    }
                }
            },
        )

        wv.loadUrl(HostBridge.ENTRY_URL)
        handleOpenExtra(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleOpenExtra(intent)
    }

    override fun onPause() {
        webView?.evaluateJavascript("window.LiquidMotion?.purge()", null)
        if (::voice.isInitialized) voice.handle("pause")
        if (::audioDiag.isInitialized) audioDiag.handle("release")
        super.onPause()
    }

    override fun onStop() {
        if (::voice.isInitialized) voice.handle("stop")
        if (::audioDiag.isInitialized) audioDiag.handle("release")
        // Local lock re-engages when leaving foreground; biometric ≠ server auth.
        val lock = com.lumivance.app.identity.LocalLockStore(applicationContext)
        if (lock.enabled) lock.markLocked()
        super.onStop()
    }

    override fun onResume() {
        super.onResume()
        if (isFinishing) return
        if (SecureSessionStore(applicationContext).read()?.spaceId != openedSpace) {
            startActivity(Intent(this, com.lumivance.app.identity.IdentityExperienceActivity::class.java))
            finish()
            return
        }
        val lock = com.lumivance.app.identity.LocalLockStore(applicationContext)
        if (lock.requiresPrompt()) {
            startActivity(
                Intent(this, com.lumivance.app.identity.IdentityExperienceActivity::class.java)
                    .putExtra(
                        com.lumivance.app.identity.IdentityExperienceActivity.EXTRA_FORCE_SHOW,
                        true,
                    )
                    .putExtra(
                        com.lumivance.app.identity.IdentityExperienceActivity.EXTRA_ROUTE,
                        "lock",
                    )
                    .putExtra(
                        com.lumivance.app.identity.IdentityExperienceActivity.EXTRA_STAY_ON_IDENTITY,
                        true,
                    ),
            )
            finish()
        } else {
            webView?.evaluateJavascript("window.LiquidMotion?.resume()", null)
        }
    }

    private fun handleOpenExtra(intent: Intent?) {
        when (val open = intent?.getStringExtra(EXTRA_OPEN)) {
            "identity" -> startActivity(
                Intent(this, com.lumivance.app.identity.IdentityExperienceActivity::class.java)
                    .putExtra(com.lumivance.app.identity.IdentityExperienceActivity.EXTRA_FORCE_SHOW, true),
            )
            "sandbox" -> startActivity(GenerativeSandboxActivity.intent(this))
            "voice" -> {
                // Navigate only — never auto-start mic; user must tap start.
                webView?.postDelayed({
                    webView?.evaluateJavascript(
                        "try{if(typeof goTo==='function')goTo('voice');}catch(e){}",
                        null,
                    )
                }, 1200)
            }
            "today", "life", "assistant", "memory", "profile", "appearance", "about", "privacy", "visualLab", "modelCenter", "audioDiag" -> {
                val page = open
                webView?.postDelayed({
                    webView?.evaluateJavascript(
                        "try{if(typeof goTo==='function')goTo(${JSONObject.quote(page)});}catch(e){}",
                        null,
                    )
                }, 900)
            }
            else -> {
                val page = intent?.getStringExtra(EXTRA_PAGE)
                if (!page.isNullOrBlank()) {
                    webView?.postDelayed({
                        webView?.evaluateJavascript(
                            "try{if(typeof goTo==='function')goTo(${JSONObject.quote(page)});}catch(e){}",
                            null,
                        )
                    }, 900)
                }
            }
        }
        val theme = intent?.getStringExtra(EXTRA_THEME)
        if (!theme.isNullOrBlank()) {
            webView?.postDelayed({
                webView?.evaluateJavascript(
                    """
                    try{
                      if(typeof state!=='undefined'){
                        state.theme=${JSONObject.quote(theme)};
                        if(typeof render==='function')render(false);
                      }
                    }catch(e){}
                    """.trimIndent(),
                    null,
                )
            }, 1100)
        }
        if (intent?.getBooleanExtra(EXTRA_LARGE, false) == true) {
            webView?.postDelayed({
                webView?.evaluateJavascript(
                    "try{if(typeof state!=='undefined'){state.large=true;document.body.classList.add('u02-large');if(typeof render==='function')render(false);}}catch(e){}",
                    null,
                )
            }, 1100)
        }
        if (intent?.getBooleanExtra(EXTRA_REDUCE_MOTION, false) == true) {
            webView?.postDelayed({
                webView?.evaluateJavascript(
                    "try{if(typeof state!=='undefined'){state.motion=false;document.body.classList.add('u02-reduce');if(typeof render==='function')render(false);}}catch(e){}",
                    null,
                )
            }, 1100)
        }
    }

    // ---- phone.call -------------------------------------------------------
    // Flow: capabilityIntent -> preparePhoneApproval (resolve contact
    // on-device / candidates / blocked check) -> ApprovalActivity with
    // masked number -> executePhoneCall (CALL_PHONE or dialer fallback).
    // Owner opt-out (PhoneCallPrefs, default off): a unique resolved
    // number dials directly without ApprovalActivity. Blocked numbers,
    // candidate disambiguation and system permissions still apply.
    // Resolved numbers stay in resolvedCalls (memory only).

    private fun preparePhoneApproval(pending: PendingCapabilityStore.Pending) {
        val params = JSONObject(pending.paramsJson)
        val token = params.optString("candidateToken").trim()
        val number = params.optString("number").trim()
        val name = params.optString("name").trim()
        when {
            token.isNotEmpty() -> {
                val entry = candidateTokens.remove(token)
                if (entry == null || entry.second < System.currentTimeMillis()) {
                    failPhone(pending, "candidate_expired", "这个选择已经过期，请再说一次要打给谁。")
                } else {
                    launchPhoneApproval(
                        pending,
                        ResolvedCall(entry.first.name, entry.first.number),
                    )
                }
            }
            number.isNotEmpty() -> {
                val normalized = PhoneNumbers.normalize(number)
                when {
                    PhoneNumbers.isBlocked(normalized) -> failPhone(
                        pending, "number_blocked",
                        "紧急或付费号码不能由 AI 拨打，请你自己拨打。",
                    )
                    !PhoneNumbers.isValid(normalized) -> failPhone(
                        pending, "number_invalid", "这个号码看起来不对，检查一下再告诉我。",
                    )
                    else -> launchPhoneApproval(
                        pending,
                        ResolvedCall(name.ifBlank { "这个号码" }, normalized),
                    )
                }
            }
            name.isNotEmpty() -> {
                val granted = ContextCompat.checkSelfPermission(
                    this, Manifest.permission.READ_CONTACTS,
                ) == PackageManager.PERMISSION_GRANTED
                if (granted) {
                    resolvePhoneName(pending, name)
                } else {
                    showPhoneRationale(
                        title = "需要通讯录权限",
                        message = "为了找到「$name」的号码，我需要读取通讯录。联系人只在本机查找，不会上传，也不会发给 AI 模型。",
                        confirmLabel = "授权通讯录",
                        onConfirm = {
                            pendingContactsApproval = pending
                            contactsPermissionLauncher.launch(Manifest.permission.READ_CONTACTS)
                        },
                        onCancel = {
                            failPhone(
                                pending, "contacts_permission_denied",
                                "没有通讯录权限，我找不到这个联系人。你可以直接告诉我号码，或在拨号盘里自己拨。",
                            )
                        },
                    )
                }
            }
            else -> failPhone(pending, "params_invalid", "告诉我要打给谁，或直接给我号码。")
        }
    }

    private fun resolvePhoneName(pending: PendingCapabilityStore.Pending, name: String) {
        Thread {
            val candidates = ContactResolver.resolve(applicationContext, name)
            runOnUiThread {
                when {
                    candidates.isEmpty() -> failPhone(
                        pending, "contact_not_found",
                        "通讯录里没有找到「$name」。检查一下名字，或直接告诉我号码。",
                    )
                    candidates.size == 1 -> launchPhoneApproval(
                        pending,
                        ResolvedCall(candidates[0].name, candidates[0].number),
                    )
                    else -> {
                        // Never guess between numbers: user picks in the
                        // assistant page. Web only sees masked numbers and
                        // opaque tokens; the real number stays native.
                        pendingStore.remove(pending.requestId)
                        val now = System.currentTimeMillis()
                        val arr = org.json.JSONArray()
                        candidates.take(8).forEach { c ->
                            val token = UUID.randomUUID().toString().replace("-", "")
                            candidateTokens[token] = c to (now + 5 * 60_000L)
                            arr.put(
                                JSONObject()
                                    .put("token", token)
                                    .put("name", c.name)
                                    .put("label", c.label)
                                    .put("maskedNumber", c.masked),
                            )
                        }
                        pushHostEvent(
                            JSONObject()
                                .put("type", "phoneCandidates")
                                .put("requestId", pending.requestId)
                                .put("name", name)
                                .put("candidates", arr),
                        )
                    }
                }
            }
        }.start()
    }

    private fun launchPhoneApproval(
        pending: PendingCapabilityStore.Pending,
        resolved: ResolvedCall,
    ) {
        if (PhoneNumbers.isBlocked(resolved.number)) {
            failPhone(pending, "number_blocked", "紧急或付费号码不能由 AI 拨打，请你自己拨打。")
            return
        }
        resolvedCalls[pending.requestId] = resolved
        val masked = PhoneNumbers.mask(resolved.number)
        if (PhoneCallPrefs.dialWithoutConfirmation(applicationContext)) {
            // Owner explicitly disabled per-call confirmation. Chat still
            // shows 正在拨打「name」masked via the capabilityResult event,
            // and the dial is written to the on-device audit log.
            executePhoneCall(pending)
            return
        }
        approvalLauncher.launch(
            ApprovalActivity.intent(
                this,
                requestId = pending.requestId,
                capabilityId = pending.capabilityId,
                summary = "拨打电话：${resolved.name} $masked",
                paramsPreview = JSONObject()
                    .put("name", resolved.name)
                    .put("number", masked)
                    .toString(),
            ),
        )
    }

    private fun executePhoneCall(pending: PendingCapabilityStore.Pending) {
        val resolved = resolvedCalls.remove(pending.requestId)
        pendingStore.remove(pending.requestId)
        if (resolved == null) {
            pushHostEvent(
                JSONObject()
                    .put("type", "capabilityResult")
                    .put("requestId", pending.requestId)
                    .put("capabilityId", pending.capabilityId)
                    .put("status", "failed")
                    .put("executed", false)
                    .put("message", "拨打信息已过期，请再说一次要打给谁。"),
            )
            return
        }
        if (PhoneNumbers.isBlocked(resolved.number) || !PhoneNumbers.isValid(resolved.number)) {
            pushHostEvent(
                JSONObject()
                    .put("type", "capabilityResult")
                    .put("requestId", pending.requestId)
                    .put("capabilityId", pending.capabilityId)
                    .put("status", "failed")
                    .put("executed", false)
                    .put("message", "紧急或付费号码不能由 AI 拨打，请你自己拨打。"),
            )
            return
        }
        val granted = ContextCompat.checkSelfPermission(
            this, Manifest.permission.CALL_PHONE,
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            dialNumber(pending.requestId, resolved, direct = true)
        } else {
            showPhoneRationale(
                title = "需要拨打电话权限",
                message = if (PhoneCallPrefs.dialWithoutConfirmation(applicationContext)) {
                    "已开启免确认拨打。授权后我可以直接拨出给${resolved.name}；不授权的话，我会打开拨号盘预填号码，由你自己按拨打。"
                } else {
                    "你已确认拨打给${resolved.name}。授权后我可以直接拨出；不授权的话，我会打开拨号盘预填号码，由你自己按拨打。"
                },
                confirmLabel = "授权并拨打",
                onConfirm = {
                    pendingDial = pending.requestId to resolved
                    callPermissionLauncher.launch(Manifest.permission.CALL_PHONE)
                },
                onCancel = { dialNumber(pending.requestId, resolved, direct = false) },
            )
        }
    }

    private fun dialNumber(requestId: String, resolved: ResolvedCall, direct: Boolean) {
        val uri = Uri.fromParts("tel", resolved.number, null)
        val intent = Intent(
            if (direct) Intent.ACTION_CALL else Intent.ACTION_DIAL,
            uri,
        )
        val ok = runCatching { startActivity(intent) }.isSuccess
        val masked = PhoneNumbers.mask(resolved.number)
        PhoneCallAudit(applicationContext).record(
            event = if (ok && direct) "dial" else if (ok) "dialer" else "dial_failed",
            name = resolved.name,
            maskedNumber = masked,
            detail = if (PhoneCallPrefs.dialWithoutConfirmation(applicationContext)) {
                "without_confirmation"
            } else {
                "with_confirmation"
            },
        )
        pushHostEvent(
            JSONObject()
                .put("type", "capabilityResult")
                .put("requestId", requestId)
                .put("capabilityId", CapabilityId.PhoneCall.id)
                .put("status", if (ok) "executed" else "failed")
                .put("executed", ok)
                .put(
                    "message",
                    when {
                        ok && direct -> "正在拨打「${resolved.name}」$masked…"
                        ok -> "已打开拨号盘，「${resolved.name}」$masked 已预填，按拨打即可。"
                        else -> "这台设备打不开拨号界面。"
                    },
                ),
        )
    }

    private fun failPhone(
        pending: PendingCapabilityStore.Pending,
        code: String,
        message: String,
    ) {
        resolvedCalls.remove(pending.requestId)
        pendingStore.remove(pending.requestId)
        pushHostEvent(
            JSONObject()
                .put("type", "capabilityResult")
                .put("requestId", pending.requestId)
                .put("capabilityId", pending.capabilityId)
                .put("status", "failed")
                .put("executed", false)
                .put("code", code)
                .put("message", message),
        )
    }

    /** LL4-styled human rationale shown before any phone permission ask. */
    private fun showPhoneRationale(
        title: String,
        message: String,
        confirmLabel: String,
        onConfirm: () -> Unit,
        onCancel: () -> Unit,
    ) {
        Ll4Dialog.show(
            this,
            title = title,
            message = message,
            actions = listOf(
                Ll4Dialog.Action("取消") { onCancel(); true },
                Ll4Dialog.Action(confirmLabel, primary = true) { onConfirm(); true },
            ),
            onCancel = onCancel,
        )
    }

    private fun ensureMicThenStart() {
        val granted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            pushHostEvent(voice.handle("start"))
        } else {
            pendingVoiceAfterPermission = true
            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    private fun installMessageChannel(wv: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(
            wv,
            HostBridge.CHANNEL_NAME,
            setOf(HostBridge.ORIGIN),
        ) { _, message, sourceOrigin, isMainFrame, replyProxy ->
            if (!isMainFrame || sourceOrigin.toString() != HostBridge.ORIGIN) {
                replyProxy.postMessage(
                    JSONObject().put("type", "error").put("code", "origin_rejected").toString(),
                )
                return@addWebMessageListener
            }
            val raw = message.data ?: return@addWebMessageListener
            // Intercept voice start to request permission from Activity context.
            val json = runCatching { JSONObject(raw) }.getOrNull()
            val replyId = json?.remove("replyId")
            fun sendReply(response: String) {
                val result = if (replyId is Number) JSONObject(response).put("replyId", replyId).toString() else response
                replyProxy.postMessage(result)
            }
            if (json?.optString("type") == "voiceSession") {
                val action = json.optString("action")
                if (action == "start" || action == "toggle" || action == "resume") {
                    val granted = ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.RECORD_AUDIO,
                    ) == PackageManager.PERMISSION_GRANTED
                    if (!granted) {
                        pendingVoiceAfterPermission = true
                        micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        sendReply(
                            JSONObject()
                                .put("type", "voiceState")
                                .put("state", "idle")
                                .put("reason", "permission_needed")
                                .put("asr", false)
                                .put("tts", false)
                                .put("stub", false)
                                .put("preview", false)
                                .put("mode", "LIVE")
                                .put("audioLevel", 0)
                                .put("caption", "正在请求麦克风权限…语音仅在你主动开始后使用麦克风。")
                                .toString(),
                        )
                        return@addWebMessageListener
                    }
                }
            }
            if (json?.optString("type") == "audioDiag") {
                val action = json.optString("action", "query")
                if (action == "startCapture" || action == "startAsr") {
                    val granted = ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.RECORD_AUDIO,
                    ) == PackageManager.PERMISSION_GRANTED
                    if (!granted) {
                        pendingAudioDiagAction = action
                        micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        sendReply(
                            JSONObject()
                                .put("type", "audioDiag")
                                .put("ok", false)
                                .put("micPermission", false)
                                .put("captureStatus", "permission_needed")
                                .put("lastError", "正在请求麦克风权限（诊断页，不默认录音）")
                                .toString(),
                        )
                        return@addWebMessageListener
                    }
                }
            }
            bridge.handle(json?.toString() ?: raw) { response ->
                runOnUiThread { sendReply(response) }
            }
        }
    }

    private fun assetText(path: String): String? =
        runCatching { assets.open(path).bufferedReader().use { it.readText() } }.getOrNull()

    private fun injectOverlay(view: WebView) {
        // LL4 now ships inside index.html itself (plain link/script tags), so
        // this injection is only a safety net for a page that somehow loaded
        // without the shell. Idempotent: if the shell is already running,
        // do not inject CSS/engine/shell a second time.
        view.evaluateJavascript(
            "window.__lumivanceU02Shell ? '1' : '0'",
        ) { result ->
            if (result != "\"1\"") injectOverlayNow(view)
            pushBuildVersion(view)
        }
    }

    /**
     * About-page version comes from the installed package itself, never a
     * hand-synced string in the Web assets (a stale marker once made a
     * successfully updated phone look like the old build).
     */
    private fun pushBuildVersion(view: WebView) {
        val label = JSONObject.quote(
            "${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})",
        )
        view.evaluateJavascript("window.__LL4_BUILD__ = $label;", null)
    }

    private fun injectOverlayNow(view: WebView) {
        // U03 Lumi Visual Engine — local assets only (no CDN).
        val css = listOf(
            "living/lumi-engine/strands.css",
            "living/lumi-engine/electric-border.css",
            "living/lumi-engine/lumi-surface.css",
            "living/u07-polish.css",
            "living/ll4.css",
        ).mapNotNull { assetText(it) }.joinToString("\n")
        if (css.isNotBlank()) {
            val cssJson = JSONObject.quote(css)
            view.evaluateJavascript(
                """
                try{
                  var s=document.getElementById('lumi-engine-css');
                  if(!s){s=document.createElement('style');s.id='lumi-engine-css';document.head.appendChild(s);}
                  s.textContent=$cssJson;
                }catch(e){}
                """.trimIndent(),
                null,
            )
        }
        // Single bundle avoids evaluateJavascript race between dependent modules.
        val engine = assetText("living/lumi-engine/lumi-bundle.js")
        if (engine != null) {
            view.evaluateJavascript(engine, null)
        }
        // Boot first: it defines the globals the shell expects. On the normal
        // path both already loaded via script tags and we never get here.
        val boot = assetText("living/ll4-boot.js")
        if (boot != null) {
            view.evaluateJavascript(boot, null)
        }
        val overlay = assetText("living/living-shell.js")
            ?: assetText("visualparity/hybrid-overlay.js")
            ?: return
        val wrapped = "(function(){\n$overlay\n})();"
        view.evaluateJavascript(wrapped, null)
    }

    private fun pushAllProjections(view: WebView? = webView) {
        val target = view ?: return
        listOf("today", "life", "memory", "me", "experience").forEach { resource ->
            val raw = JSONObject()
                .put("type", "queryProjection")
                .put("resource", resource)
                .toString()
            bridge.handle(raw) { response ->
                runOnUiThread {
                    val payload = JSONObject.quote(response)
                    target.evaluateJavascript(
                        """
                        try {
                          var p = JSON.parse($payload);
                          window.__lumiPendingProjection = window.__lumiPendingProjection || {};
                          if (p && p.resource) window.__lumiPendingProjection[p.resource] = p;
                          if (window.__lumivanceOnHostEvent) window.__lumivanceOnHostEvent(p);
                        } catch (e) {}
                        """.trimIndent(),
                        null,
                    )
                }
            }
        }
    }

    private fun readAttachmentMeta(uri: Uri): JSONObject {
        var name = "attachment"
        var size = 0L
        contentResolver.query(uri, null, null, null, null)?.use { c ->
            val nameIdx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            val sizeIdx = c.getColumnIndex(OpenableColumns.SIZE)
            if (c.moveToFirst()) {
                if (nameIdx >= 0) name = c.getString(nameIdx) ?: name
                if (sizeIdx >= 0) size = c.getLong(sizeIdx)
            }
        }
        val mime = contentResolver.getType(uri) ?: "application/octet-stream"
        // Soft cap: refuse huge files from being marked ready for remote send.
        val maxBytes = 8L * 1024L * 1024L
        return JSONObject()
            .put("id", UUID.randomUUID().toString())
            .put("name", name.take(120))
            .put("mime", mime)
            .put("size", size)
            .put("uri", uri.toString())
            .put("tooLarge", size > maxBytes)
            .put(
                "notice",
                "发送前将提示：文件会进入你配置的模型服务商处理范围；当前视觉上游为 BLOCKED，不会假装已完成图像理解。",
            )
    }

    // ---- phone.call settings -------------------------------------------
    // Only the dial-without-confirmation boolean crosses the bridge.
    private fun handlePhoneCallSettings(json: JSONObject): JSONObject {
        return when (json.optString("action")) {
            "get" -> JSONObject()
                .put("type", "phoneCallSettings")
                .put("ok", true)
                .put(
                    "dialWithoutConfirmation",
                    PhoneCallPrefs.dialWithoutConfirmation(applicationContext),
                )
            "set" -> {
                val enabled = json.optBoolean("enabled", false)
                PhoneCallPrefs.setDialWithoutConfirmation(applicationContext, enabled)
                PhoneCallAudit(applicationContext).record(
                    event = "setting",
                    name = "",
                    maskedNumber = "",
                    detail = if (enabled) "dial_without_confirmation_on" else "dial_without_confirmation_off",
                )
                JSONObject()
                    .put("type", "phoneCallSettings")
                    .put("ok", true)
                    .put("dialWithoutConfirmation", enabled)
            }
            else -> JSONObject().put("type", "error").put("code", "action_not_allowed")
        }
    }

    // ---- phone control (accessibility) ----------------------------------
    // Screen text never leaves native; Web gets redacted summaries only.
    private fun handlePhoneControl(json: JSONObject): JSONObject {
        return when (json.optString("action")) {
            "status", "audit" -> PhoneControlController.statusJson(applicationContext)
            "start" -> {
                // Overlays must be posted from the main thread; bridge
                // messages may arrive off it, so wait briefly for the result.
                val task = json.optString("task").trim()
                if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) {
                    PhoneControlController.start(applicationContext, task)
                } else {
                    val latch = java.util.concurrent.CountDownLatch(1)
                    var result = JSONObject()
                        .put("type", "phoneControl").put("ok", true)
                        .put("status", "starting")
                    runOnUiThread {
                        result = PhoneControlController.start(applicationContext, task)
                        latch.countDown()
                    }
                    latch.await(2, java.util.concurrent.TimeUnit.SECONDS)
                    result
                }
            }
            "stop" -> {
                runOnUiThread { PhoneControlController.stop("你停止了任务。") }
                JSONObject().put("type", "phoneControl").put("ok", true)
                    .put("status", "stopped")
            }
            "pause" -> {
                PhoneControlPrefs.setPaused(applicationContext, true)
                runOnUiThread { PhoneControlController.stop("手机操控已暂停。") }
                PhoneControlController.statusJson(applicationContext)
            }
            "resume" -> {
                PhoneControlPrefs.setPaused(applicationContext, false)
                PhoneControlController.statusJson(applicationContext)
            }
            "openSettings" -> {
                runOnUiThread {
                    runCatching {
                        startActivity(
                            Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS)
                                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                        )
                    }
                }
                JSONObject().put("type", "phoneControl").put("ok", true)
                    .put("status", "opening_accessibility_settings")
                    .put(
                        "message",
                        "在系统设置里找到「Lumi 手机操控」并开启，然后回到 Lumivance。",
                    )
            }
            "clearAudit" -> {
                PhoneControlAudit(applicationContext).clear()
                PhoneControlController.statusJson(applicationContext)
            }
            else -> JSONObject().put("type", "error").put("code", "action_not_allowed")
        }
    }

    private fun pushHostEvent(evt: JSONObject) {
        val w = webView ?: return
        val payload = JSONObject.quote(evt.toString())
        w.post {
            w.evaluateJavascript(
                "try{window.__lumivanceOnHostEvent && window.__lumivanceOnHostEvent(JSON.parse($payload))}catch(e){}",
                null,
            )
        }
    }

    override fun onDestroy() {
        if (::travelAtlas.isInitialized) travelAtlas.close()
        if (::voice.isInitialized) voice.release()
        if (::audioDiag.isInitialized) audioDiag.release()
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
        super.onDestroy()
    }

    companion object {
        const val EXTRA_OPEN = "open"
        const val EXTRA_PAGE = "page"
        const val EXTRA_THEME = "theme"
        const val EXTRA_LARGE = "large"
        const val EXTRA_REDUCE_MOTION = "reduceMotion"
        const val EXTRA_SEED_TODO = "seedTodo"
        const val EXTRA_SEED_TITLE = "seedTitle"
        const val EXTRA_FROM_IDENTITY = "fromIdentity"
        const val EXTRA_AUDIO_DIAG_AUTO = "audioDiagAuto"
    }
}

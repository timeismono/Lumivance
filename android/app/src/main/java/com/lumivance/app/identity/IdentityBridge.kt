package com.lumivance.app.identity

import android.util.Log
import org.json.JSONObject
import java.io.File
import java.time.Instant
import java.util.concurrent.Executors

/**
 * Whitelist-only host router for trusted Identity Web asset (I01/I02).
 * Never returns access/refresh tokens or secrets to the Web layer.
 */
class IdentityBridge(
    private val appFilesDir: File,
    private val api: IdentityApi,
    private val sessionStore: SecureSessionStore,
    private val onboarding: OnboardingStore,
    private val onEnterApp: (source: String) -> Unit,
    private val onOpenLegal: (kind: String) -> Unit,
    private val appContext: android.content.Context? = null,
) {
    private val io = Executors.newSingleThreadExecutor()

    // Guest entry is single-flight: repeat taps join the in-flight request
    // and share its result instead of creating/overwriting guest sessions.
    private val guestGate = GuestEnterGate()

    private data class GuestOutcome(val json: String, val enterSource: String?)
    var localLockStore: LocalLockStore? = null
    /** Orbit Cinematic splash gate events: splashDone / splashRetry / splashWelcome. */
    var onSplashEvent: ((String) -> Unit)? = null
    /** Identity center opened from the app shell asks to close back to it. */
    var onCloseIdentity: (() -> Unit)? = null
    var identityStateProvider: (() -> IdentitySessionState)? = null

    fun handle(raw: String, reply: (String) -> Unit) {
        val json = runCatching { JSONObject(raw) }.getOrNull()
        if (json == null) {
            reply(error("invalid_json"))
            return
        }
        val type = json.optString("type").trim()
        if (type !in ALLOWED) {
            audit("reject", type, "type_not_allowed")
            reply(error("type_not_allowed"))
            return
        }
        when (type) {
            "ping" -> reply(JSONObject().put("type", "pong").put("bridge", BRIDGE_VERSION).toString())
            "ready", "pageChanged" -> {
                audit("ok", type, json.optString("page").ifBlank { null })
                reply(JSONObject().put("type", "ack").put("ok", true).toString())
            }
            "splashDone", "splashRetry", "splashWelcome" -> {
                audit("ok", type, json.optString("reason").ifBlank { null })
                onSplashEvent?.invoke(type)
                reply(JSONObject().put("type", "ack").put("ok", true).toString())
            }
            "closeIdentity" -> {
                audit("ok", type, null)
                reply(JSONObject().put("type", "ack").put("ok", true).toString())
                onCloseIdentity?.invoke()
            }
            "openLegal" -> {
                val kind = json.optString("kind", "privacy")
                if (kind !in setOf("privacy", "terms")) {
                    reply(error("legal_kind_invalid"))
                    return
                }
                audit("ok", type, kind)
                onOpenLegal(kind)
                reply(JSONObject().put("type", "ack").put("opened", kind).toString())
            }
            "guestEnter" -> {
                if (localLockStore?.requiresPrompt() == true) {
                    reply(authError("LOCAL_LOCK_REQUIRED", "请先解锁生活空间"))
                    return
                }
                audit("ok", type, null)
                if (guestGate.join(reply)) {
                    io.execute {
                        val outcome = runGuestEnter()
                        val callbacks = guestGate.complete()
                        // Reply to the page BEFORE navigating: onEnterApp
                        // finishes this Activity and destroys the WebView,
                        // which used to race/lose the success reply and
                        // surface a bogus failure toast next to 身份已就绪.
                        callbacks.forEach { runCatching { it(outcome.json) } }
                        outcome.enterSource?.let(onEnterApp)
                    }
                }
            }
            "emailOtpRequest" -> {
                val email = json.optString("email").trim()
                val purpose = json.optString("purpose", "login").ifBlank { "login" }
                if (email.isBlank() || email.length > 254 || '@' !in email) {
                    reply(authError("invalid_email", "请输入有效邮箱地址"))
                    return
                }
                if (purpose !in setOf("login", "register", "recovery")) {
                    reply(authError("invalid_purpose", "不支持的认证用途"))
                    return
                }
                io.execute { reply(runOtpRequest(email, purpose)) }
            }
            "emailOtpVerify" -> {
                val challengeId = json.optString("challengeId").trim()
                val code = json.optString("code").trim()
                val consent = json.optBoolean("consentAccepted", false)
                if (challengeId.isBlank() || !challengeId.matches(Regex("^[0-9a-fA-F-]{36}$"))) {
                    reply(authError("invalid_challenge", "验证会话无效，请重新获取验证码"))
                    return
                }
                if (!code.matches(Regex("^\\d{6}$"))) {
                    reply(authError("invalid_code", "请输入 6 位验证码"))
                    return
                }
                io.execute { reply(runOtpVerify(challengeId, code, consent)) }
            }
            "passwordRegister", "passwordLogin" -> {
                if (localLockStore?.requiresPrompt() == true) {
                    reply(authError("LOCAL_LOCK_REQUIRED", "请先解锁生活空间"))
                    return
                }
                val account = json.optString("account").trim()
                val password = json.optString("password")
                val consent = json.optBoolean("consentAccepted", false)
                if (!account.matches(Regex("^[A-Za-z0-9_]{4,32}$"))) {
                    reply(authError("ACCOUNT_INVALID", "账号需为 4-32 位字母、数字或下划线"))
                    return
                }
                if (password.length !in 8..128) {
                    reply(authError("PASSWORD_WEAK", "密码至少 8 位，且需同时包含字母和数字"))
                    return
                }
                if (type == "passwordRegister" && !consent) {
                    reply(authError("CONSENT_REQUIRED", "注册需先同意用户协议"))
                    return
                }
                val register = type == "passwordRegister"
                io.execute {
                    val outcome = runPasswordAuth(register, account, password, consent)
                    // Reply before navigating (same race fix as guestEnter).
                    reply(outcome.first)
                    if (outcome.second) onEnterApp("server")
                }
            }
            "logout" -> io.execute { reply(runLogout()) }
            "authStatus" -> reply(authStatusJson())
            "getProfile" -> io.execute { reply(runAuthedJson("getProfile") { api.profile(it) }) }
            "updateProfile" -> {
                val name = json.optString("displayName", "").ifBlank { null }
                val emoji = json.optString("avatarEmoji", "").ifBlank { null }
                if (name != null && name.length > 64) {
                    reply(authError("invalid_name", "昵称过长"))
                    return
                }
                io.execute {
                    reply(
                        runAuthedJson("updateProfile") {
                            api.updateProfile(it, name, emoji)
                        },
                    )
                }
            }
            "listSessions" -> io.execute { reply(runAuthedJson("listSessions") { api.listSessions(it) }) }
            "revokeSession" -> {
                val sid = json.optString("sessionId").trim()
                if (!sid.matches(Regex("^[0-9a-fA-F-]{36}$"))) {
                    reply(authError("invalid_session", "会话无效"))
                    return
                }
                io.execute {
                    reply(runAuthedJson("revokeSession") { api.revokeSession(it, sid) })
                }
            }
            "revokeOtherSessions" ->
                io.execute {
                    reply(runAuthedJson("revokeOtherSessions") { api.revokeOtherSessions(it) })
                }
            "securityEvents" ->
                io.execute { reply(runAuthedJson("securityEvents") { api.securityEvents(it) }) }
            "migrationCatalog" ->
                io.execute {
                    reply(
                        try {
                            api.migrationCatalog().put("type", "migrationCatalog").put("ok", true).toString()
                        } catch (e: Exception) {
                            authError("network_error", e.message ?: "失败", "migrationCatalog")
                        },
                    )
                }
            "migrationScan" -> {
                val spaceId = json.optString("spaceId").ifBlank { null }
                io.execute {
                    reply(runAuthedJson("migrationScan") { api.migrationScan(it, spaceId) })
                }
            }
            "migrationPreview" -> {
                val sourceSpaceId = json.optString("sourceSpaceId").trim()
                val categories = json.optJSONArray("categories") ?: org.json.JSONArray()
                val idem = json.optString("idempotencyKey").ifBlank {
                    "android:${System.currentTimeMillis()}"
                }
                if (sourceSpaceId.isBlank()) {
                    reply(authError("invalid_source", "缺少源空间"))
                    return
                }
                val proof =
                    json.optString("sourceGuestAccessToken").ifBlank { null }
                        ?: sessionStore.read()?.previousGuestAccessToken
                if (proof.isNullOrBlank()) {
                    reply(authError("source_proof_required", "缺少访客源凭证，无法证明空间所有权"))
                    return
                }
                io.execute {
                    reply(
                        runAuthedJson("migrationPreview") {
                            api.migrationPreview(it, sourceSpaceId, categories, idem, proof)
                        },
                    )
                }
            }
            "migrationExecute" -> {
                val jobId = json.optString("jobId").trim()
                val categories = json.optJSONArray("categories") ?: org.json.JSONArray()
                val policy = json.optString("conflictPolicy", "keep_both")
                val disposition = json.optString("sourceDisposition", "retain")
                val confirm = json.optString("confirmPhrase").ifBlank { null }
                if (!jobId.matches(Regex("^[0-9a-fA-F-]{36}$"))) {
                    reply(authError("invalid_job", "迁移任务无效"))
                    return
                }
                if (policy !in setOf("keep_both", "skip", "keep_target", "replace_target")) {
                    reply(authError("invalid_policy", "冲突策略无效"))
                    return
                }
                io.execute {
                    reply(
                        runAuthedJson("migrationExecute") {
                            api.migrationExecute(it, jobId, categories, policy, disposition, confirm)
                        },
                    )
                }
            }
            "biometricStatus" -> {
                val ctx = appContext
                if (ctx == null) {
                    reply(
                        JSONObject()
                            .put("type", "biometricStatus")
                            .put("ok", true)
                            .put("available", false)
                            .put("serverAuthenticated", false)
                            .put("message", "上下文不可用")
                            .toString(),
                    )
                } else {
                    reply(LocalBiometricGate.statusJson(ctx))
                }
            }
            "biometricUnlock" -> {
                onBiometricUnlock?.invoke { ok, msg ->
                    if (ok) localLockStore?.markUnlocked()
                    reply(
                        JSONObject()
                            .put("type", "biometricUnlockResult")
                            .put("ok", ok)
                            .put("message", msg)
                            .put("serverAuthenticated", false)
                            .toString(),
                    )
                } ?: reply(
                    JSONObject()
                        .put("type", "biometricUnlockResult")
                        .put("ok", false)
                        .put("message", "当前界面未绑定生物识别提示")
                        .put("serverAuthenticated", false)
                        .toString(),
                )
            }
            "setLocalLock" -> {
                val enabled = json.optBoolean("enabled", false)
                localLockStore?.enabled = enabled
                if (!enabled) localLockStore?.markUnlocked()
                else localLockStore?.markLocked()
                audit("ok", "setLocalLock", "enabled=$enabled")
                reply(
                    JSONObject()
                        .put("type", "setLocalLockResult")
                        .put("ok", true)
                        .put("enabled", enabled)
                        .put("serverAuthenticated", false)
                        .toString(),
                )
            }
            "identityState" -> {
                val st = identityStateProvider?.invoke()
                reply(
                    JSONObject()
                        .put("type", "identityState")
                        .put("ok", true)
                        .put("onboardingDone", st?.onboardingDone == true)
                        .put("auth", st?.auth?.name ?: "NONE")
                        .put("localLock", st?.localLock?.name ?: "OFF")
                        .put("network", st?.network?.name ?: "UNKNOWN")
                        .put("migration", st?.migration?.name ?: "IDLE")
                        .put("service", st?.service?.name ?: "OK")
                        .put("suggestedRoute", st?.suggestedRoute())
                        .put("canAccessAppShell", st?.canAccessAppShell() == true)
                        .toString(),
                )
            }
            else -> reply(error("type_not_allowed"))
        }
    }

    var onBiometricUnlock: (((ok: Boolean, message: String) -> Unit) -> Unit)? = null

    private fun runAuthedJson(type: String, block: (String) -> JSONObject): String {
        val s = sessionStore.read()
        if (s == null || s.accessToken.startsWith("local.")) {
            return authError("auth_required", "需要登录后才能使用", type)
        }
        return try {
            ensureSessionFresh()
            val token = sessionStore.read()?.accessToken ?: s.accessToken
            val json = block(token)
            // Never attach tokens; strip if any leaked field names appear.
            json.remove("accessToken")
            json.remove("refreshToken")
            json.remove("sessionToken")
            json.put("type", type + "Result")
            if (!json.has("ok")) json.put("ok", true)
            audit("ok", type, null)
            json.toString()
        } catch (e: IdentityHttpException) {
            audit("error", type, e.apiCode)
            mapHttpAuthError(e, type + "Result")
        } catch (e: Exception) {
            audit("error", type, e.message)
            authError("network_error", e.message ?: "请求失败", type + "Result")
        }
    }

    /** Ensure durable session is still valid; rotate refresh when access expired. */
    fun ensureSessionFresh(): Boolean {
        val s = sessionStore.read() ?: return false
        if (s.source == "local_offline") return true
        return try {
            api.me(s.accessToken)
            true
        } catch (e: IdentityHttpException) {
            if (e.httpCode != 401) {
                Log.w(TAG, "me() transient: ${e.message}")
                return true // keep local session on network/server hiccup
            }
            val refresh = s.refreshToken ?: run {
                Log.w(TAG, "access expired, no refresh — clear auth session only")
                if (s.kind != "guest") sessionStore.clear()
                return false
            }
            try {
                val bundle = api.refresh(refresh)
                persistBundle(bundle, "server")
                true
            } catch (re: Exception) {
                Log.w(TAG, "refresh failed: ${re.message}")
                // Do not wipe guest local life data; only clear expired auth credentials.
                sessionStore.clear()
                false
            }
        } catch (e: Exception) {
            Log.w(TAG, "ensureSessionFresh network: ${e.message}")
            true
        }
    }

    private fun runGuestEnter(): GuestOutcome {
        fun success(source: String, message: String) = GuestOutcome(
            JSONObject()
                .put("type", "guestResult")
                .put("ok", true)
                .put("source", source)
                .put("allowLocal", true)
                .put("message", message)
                .toString(),
            source,
        )
        return try {
            // Reuse an existing session: re-entering as guest must never
            // mint a second guest space or overwrite an account session
            // (a space change bounces Hybrid back to Identity).
            val existing = sessionStore.read()
            if (existing != null && existing.kind != "guest") {
                onboarding.onboardingCompleted = true
                onboarding.welcomeSeen = true
                audit("ok", "guestEnter", "reuse_account")
                return success(existing.source, "已登录，正在进入")
            }
            if (existing != null && existing.kind == "guest") {
                val fresh = existing.source == "local_offline" || ensureSessionFresh()
                val current = sessionStore.read()
                if (fresh && current != null && current.kind == "guest") {
                    onboarding.onboardingCompleted = true
                    onboarding.welcomeSeen = true
                    audit("ok", "guestEnter", "reuse_guest source=${current.source}")
                    return success(
                        current.source,
                        if (current.source == "server") "访客空间已就绪" else "本地访客已就绪",
                    )
                }
            }
            val bundle = try {
                api.createGuest()
            } catch (e: Exception) {
                Log.w(TAG, "guest API unavailable, local offline guest: ${e.message}")
                if (sessionStore.read()?.source == "local_offline") {
                    return success("local_offline", "本地访客已就绪")
                }
                api.localOfflineGuest()
            }
            val source = if (bundle.accessToken.startsWith("local.")) "local_offline" else "server"
            persistBundle(bundle, source)
            if (source == "server") {
                runCatching { api.me(bundle.accessToken) }
                    .onFailure { Log.w(TAG, "me() failed after guest: ${it.message}") }
            }
            onboarding.onboardingCompleted = true
            onboarding.welcomeSeen = true
            audit("ok", "guestEnter", "source=$source")
            success(
                source,
                if (source == "server") {
                    "访客空间已就绪"
                } else {
                    "服务不可达，已启用本地访客（无云端恢复）"
                },
            )
        } catch (e: Exception) {
            audit("error", "guestEnter", e.message)
            GuestOutcome(
                JSONObject()
                    .put("type", "guestResult")
                    .put("ok", false)
                    .put("allowLocal", false)
                    .put("message", "访客空间暂时没创建成功，请再试一次")
                    .toString(),
                null,
            )
        }
    }

    private fun runOtpRequest(email: String, purpose: String): String {
        return try {
            val ch = api.requestOtp(email, purpose)
            audit("ok", "emailOtpRequest", "purpose=$purpose")
            JSONObject()
                .put("type", "otpRequestResult")
                .put("ok", true)
                .put("challengeId", ch.challengeId)
                .put("expiresInSec", ch.expiresInSec)
                .put("resendAfterSec", ch.resendAfterSec)
                .put("purpose", ch.purpose)
                .put("message", "验证码已发送，请查收邮箱")
                .toString()
        } catch (e: IdentityHttpException) {
            audit("error", "emailOtpRequest", e.apiCode)
            mapHttpAuthError(e, "otpRequestResult")
        } catch (e: Exception) {
            audit("error", "emailOtpRequest", e.message)
            authError("network_error", "网络不可用，请稍后重试", "otpRequestResult")
        }
    }

    private fun runOtpVerify(challengeId: String, code: String, consent: Boolean): String {
        return try {
            val existing = sessionStore.read()
            val wasGuest = existing?.kind == "guest"
            val prevGuestSpace =
                if (wasGuest) existing?.spaceId else existing?.previousGuestSpaceId
            val prevGuestAccess =
                if (wasGuest) existing?.accessToken else existing?.previousGuestAccessToken
            val bundle = api.verifyOtp(challengeId, code, consent)
            // I03 owns guest→account data migration. Do not auto-merge or delete local life data.
            persistBundle(
                bundle,
                "server",
                previousGuestSpaceId = prevGuestSpace,
                previousGuestAccessToken = prevGuestAccess,
            )
            onboarding.onboardingCompleted = true
            onboarding.welcomeSeen = true
            audit("ok", "emailOtpVerify", "new=${bundle.isNewUser}")
            onEnterApp("server")
            JSONObject()
                .put("type", "otpVerifyResult")
                .put("ok", true)
                .put("isNewUser", bundle.isNewUser)
                .put("kind", bundle.kind)
                .put("guestPreserved", wasGuest)
                .put("previousGuestSpaceId", prevGuestSpace)
                .put(
                    "message",
                    if (bundle.isNewUser) "账户已创建，欢迎加入 Lumivance"
                    else "登录成功",
                )
                .put(
                    "notice",
                    if (wasGuest) {
                        "访客空间未自动合并。可在身份中心选择迁移范围。"
                    } else {
                        JSONObject.NULL
                    },
                )
                .toString()
        } catch (e: IdentityHttpException) {
            audit("error", "emailOtpVerify", e.apiCode)
            mapHttpAuthError(e, "otpVerifyResult")
        } catch (e: Exception) {
            audit("error", "emailOtpVerify", e.message)
            authError("network_error", "网络不可用，请稍后重试", "otpVerifyResult")
        }
    }

    /**
     * Account+password register/login. The password transits Web -> native
     * bridge -> trusted local server only; it is never logged, audited,
     * echoed back, or stored on device. Tokens stay in SecureSessionStore.
     * Returns (replyJson, shouldEnterApp).
     */
    private fun runPasswordAuth(
        register: Boolean,
        account: String,
        password: String,
        consent: Boolean,
    ): Pair<String, Boolean> {
        val type = if (register) "passwordRegister" else "passwordLogin"
        return try {
            val existing = sessionStore.read()
            val wasGuest = existing?.kind == "guest"
            val prevGuestSpace =
                if (wasGuest) existing?.spaceId else existing?.previousGuestSpaceId
            val prevGuestAccess =
                if (wasGuest) existing?.accessToken else existing?.previousGuestAccessToken
            val bundle = if (register) {
                api.registerWithPassword(account, password, consent)
            } else {
                api.loginWithPassword(account, password)
            }
            // Guest data is preserved, never auto-merged (same as OTP).
            persistBundle(
                bundle,
                "server",
                previousGuestSpaceId = prevGuestSpace,
                previousGuestAccessToken = prevGuestAccess,
            )
            onboarding.onboardingCompleted = true
            onboarding.welcomeSeen = true
            audit("ok", type, "new=${bundle.isNewUser}")
            JSONObject()
                .put("type", type + "Result")
                .put("ok", true)
                .put("isNewUser", bundle.isNewUser)
                .put("kind", bundle.kind)
                .put("guestPreserved", wasGuest)
                .put(
                    "message",
                    if (bundle.isNewUser) "账户已创建，欢迎加入 Lumivance" else "登录成功",
                )
                .put(
                    "notice",
                    if (wasGuest) {
                        "访客空间未自动合并。可在身份中心选择迁移范围。"
                    } else {
                        JSONObject.NULL
                    },
                )
                .toString() to true
        } catch (e: IdentityHttpException) {
            audit("error", type, e.apiCode)
            mapHttpAuthError(e, type + "Result") to false
        } catch (e: Exception) {
            audit("error", type, "network")
            authError(
                "network_error",
                "连不上本机服务，请确认电脑上的 Lumivance 服务已启动",
                type + "Result",
            ) to false
        }
    }

    private fun runLogout(): String {
        return try {
            val s = sessionStore.read()
            if (s != null && s.source == "server" && !s.accessToken.startsWith("local.")) {
                runCatching { api.logout(s.accessToken) }
                    .onFailure { Log.w(TAG, "server logout: ${it.message}") }
            }
            sessionStore.clear()
            onboarding.onboardingCompleted = false
            audit("ok", "logout", null)
            JSONObject()
                .put("type", "logoutResult")
                .put("ok", true)
                .put("message", "已退出登录；本地生活数据未删除")
                .toString()
        } catch (e: Exception) {
            audit("error", "logout", e.message)
            authError("logout_failed", e.message ?: "退出失败", "logoutResult")
        }
    }

    private fun persistBundle(
        bundle: IdentityApi.SessionBundle,
        source: String,
        previousGuestSpaceId: String? = sessionStore.read()?.previousGuestSpaceId,
        previousGuestAccessToken: String? = sessionStore.read()?.previousGuestAccessToken,
    ) {
        sessionStore.write(
            SecureSessionStore.Session(
                userId = bundle.userId,
                spaceId = bundle.spaceId,
                accessToken = bundle.accessToken,
                refreshToken = bundle.refreshToken,
                expiresAt = bundle.expiresAt,
                refreshExpiresAt = bundle.refreshExpiresAt,
                kind = bundle.kind,
                source = source,
                previousGuestSpaceId = previousGuestSpaceId,
                previousGuestAccessToken = previousGuestAccessToken,
            ),
        )
    }

    private fun authStatusJson(): String {
        val s = sessionStore.read()
        return JSONObject()
            .put("type", "authStatus")
            .put("authenticated", s != null)
            .put("kind", s?.kind)
            .put("source", s?.source)
            .put("hasRefresh", !s?.refreshToken.isNullOrBlank())
            .put("hasPreviousGuestSpace", !s?.previousGuestSpaceId.isNullOrBlank())
            // previousGuestSpaceId is a migration handle; server re-checks ownership.
            .put("previousGuestSpaceId", s?.previousGuestSpaceId)
            // Never include tokens.
            .toString()
    }

    private fun mapHttpAuthError(e: IdentityHttpException, type: String): String {
        val code = e.apiCode ?: "http_${e.httpCode}"
        val message = when (code) {
            "RATE_LIMITED", "OTP_RATE_LIMITED", "RESEND_COOLDOWN" -> "发送过于频繁，请稍后再试"
            "EMAIL_INVALID", "INVALID_EMAIL" -> "请输入有效邮箱地址"
            "OTP_INVALID", "OTP_MISMATCH" -> "验证码不正确"
            "OTP_EXPIRED" -> "验证码已过期，请重新获取"
            "OTP_CONSUMED", "OTP_REPLAY" -> "验证码已使用，请重新获取"
            "OTP_LOCKED", "OTP_ATTEMPTS_EXCEEDED" -> "尝试次数过多，请稍后再试"
            "CONSENT_REQUIRED" -> "注册需先同意用户协议"
            "ACCOUNT_TAKEN" -> "该账号已被注册，换一个试试"
            "ACCOUNT_INVALID" -> "账号需为 4-32 位字母、数字或下划线"
            "PASSWORD_WEAK" -> "密码至少 8 位，且需同时包含字母和数字"
            "INVALID_CREDENTIALS" -> "账号或密码不正确"
            "ACCOUNT_LOCKED" -> "尝试次数过多，请 15 分钟后再试"
            "INVALID_EMAIL" -> "请输入有效邮箱地址"
            "DATABASE_REQUIRED" -> "身份服务暂不可用"
            else -> when (e.httpCode) {
                429 -> "操作过于频繁，请稍后再试"
                401, 403 -> "认证失败，请重试"
                in 500..599 -> "服务暂时不可用"
                else -> "请求失败，请稍后重试"
            }
        }
        // Anti-enumeration: never reveal whether email exists.
        return authError(code, message, type)
    }

    private fun authError(code: String, message: String, type: String = "error"): String =
        JSONObject()
            .put("type", type)
            .put("ok", false)
            .put("code", code)
            .put("message", message)
            .toString()

    private fun error(code: String): String =
        JSONObject().put("type", "error").put("code", code).toString()

    private fun audit(result: String, type: String, detail: String?) {
        val line = JSONObject()
            .put("ts", Instant.now().toString())
            .put("result", result)
            .put("type", type)
            .put("detail", detail)
            .toString()
        Log.i(TAG, line)
        runCatching {
            File(appFilesDir, AUDIT_FILE).appendText(line + "\n")
        }
    }

    companion object {
        const val BRIDGE_VERSION = "identity-3"
        const val CHANNEL_NAME = "LumivanceIdentityHost"
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val ORIGIN = "https://$ASSET_HOST"
        const val ENTRY_URL = "https://$ASSET_HOST/assets/identity/index.html"
        private const val TAG = "LumivanceIdentityBridge"
        private const val AUDIT_FILE = "identity-bridge-audit.jsonl"
        val ALLOWED = setOf(
            "ping",
            "ready",
            "pageChanged",
            "guestEnter",
            "openLegal",
            "emailOtpRequest",
            "emailOtpVerify",
            "passwordRegister",
            "passwordLogin",
            "logout",
            "authStatus",
            "getProfile",
            "updateProfile",
            "listSessions",
            "revokeSession",
            "revokeOtherSessions",
            "securityEvents",
            "migrationCatalog",
            "migrationScan",
            "migrationPreview",
            "migrationExecute",
            "biometricStatus",
            "biometricUnlock",
            "setLocalLock",
            "identityState",
            "splashDone",
            "splashRetry",
            "splashWelcome",
            "closeIdentity",
        )
    }
}

/**
 * Single-flight gate for guest entry. The first caller becomes leader and
 * runs the work; concurrent callers join as waiters and receive the same
 * result. [complete] releases the gate so a later retry can lead again.
 */
internal class GuestEnterGate {
    private var waiters: MutableList<(String) -> Unit>? = null

    /** Returns true when [reply] is the leader and must run the work. */
    @Synchronized
    fun join(reply: (String) -> Unit): Boolean {
        val current = waiters
        return if (current != null) {
            current.add(reply)
            false
        } else {
            waiters = mutableListOf(reply)
            true
        }
    }

    /** Clears the in-flight request and returns every waiting reply. */
    @Synchronized
    fun complete(): List<(String) -> Unit> {
        val current = waiters ?: emptyList()
        waiters = null
        return current
    }
}

package com.lumivance.app.identity

import android.util.Log
import org.json.JSONObject
import java.io.File
import java.time.Instant
import java.util.concurrent.Executors

/**
 * Whitelist-only host router for trusted Identity I01 Web asset.
 * Never returns session tokens / secrets to the Web layer.
 */
class IdentityBridge(
    private val appFilesDir: File,
    private val api: IdentityApi,
    private val sessionStore: SecureGuestSessionStore,
    private val onboarding: OnboardingStore,
    private val onEnterApp: (source: String) -> Unit,
    private val onOpenLegal: (kind: String) -> Unit,
) {
    private val io = Executors.newSingleThreadExecutor()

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
                audit("ok", type, null)
                io.execute {
                    val result = runGuestEnter()
                    reply(result)
                }
            }
            else -> reply(error("type_not_allowed"))
        }
    }

    private fun runGuestEnter(): String {
        return try {
            val bundle = try {
                api.createGuest()
            } catch (e: Exception) {
                Log.w(TAG, "guest API unavailable, local offline guest: ${e.message}")
                api.localOfflineGuest()
            }
            val source = if (bundle.sessionToken.startsWith("local.")) "local_offline" else "server"
            sessionStore.write(
                SecureGuestSessionStore.Session(
                    userId = bundle.userId,
                    spaceId = bundle.spaceId,
                    sessionToken = bundle.sessionToken,
                    expiresAt = bundle.expiresAt,
                    kind = bundle.kind,
                    source = source,
                ),
            )
            // Verify me() only for server tokens (never send local.* to server).
            if (source == "server") {
                runCatching { api.me(bundle.sessionToken) }
                    .onFailure { Log.w(TAG, "me() failed after guest: ${it.message}") }
            }
            onboarding.onboardingCompleted = true
            onboarding.welcomeSeen = true
            audit("ok", "guestEnter", "source=$source")
            // Navigate on main via callback — Activity posts to UI thread.
            onEnterApp(source)
            JSONObject()
                .put("type", "guestResult")
                .put("ok", true)
                .put("source", source)
                .put("allowLocal", true)
                .put(
                    "message",
                    if (source == "server") {
                        "访客会话已创建（服务端内存会话，非永久账户）"
                    } else {
                        "服务不可达，已启用本地访客（无云端恢复）"
                    },
                )
                // Deliberately omit token / userId / spaceId from Web reply.
                .toString()
        } catch (e: Exception) {
            audit("error", "guestEnter", e.message)
            JSONObject()
                .put("type", "guestResult")
                .put("ok", false)
                .put("allowLocal", false)
                .put("message", e.message ?: "guest_failed")
                .toString()
        }
    }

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
            val file = File(appFilesDir, AUDIT_FILE)
            file.appendText(line + "\n")
        }
    }

    companion object {
        const val BRIDGE_VERSION = "identity-1"
        const val CHANNEL_NAME = "LumivanceIdentityHost"
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val ORIGIN = "https://$ASSET_HOST"
        const val ENTRY_URL = "https://$ASSET_HOST/assets/identity/index.html"
        private const val TAG = "LumivanceIdentityBridge"
        private const val AUDIT_FILE = "identity-bridge-audit.jsonl"
        val ALLOWED = setOf("ping", "ready", "pageChanged", "guestEnter", "openLegal")
    }
}

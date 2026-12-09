package com.lumivance.app.hybrid

import android.content.Context
import android.util.Log
import com.lumivance.app.BuildConfig
import com.lumivance.app.data.ChatApi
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
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.Instant
import java.util.concurrent.Executors

/**
 * Controlled host message router for the trusted Living Light Web UI (U02).
 * Tokens never returned to Web.
 */
class HostBridge(
    private val appContext: Context,
    private val lifeStore: LocalLifeStore,
    private val pendingStore: PendingCapabilityStore,
    private val voice: VoiceSessionController,
    private val personalStore: LocalPersonalStore,
    private val memoryStore: LocalMemoryStore,
    private val homeStore: LocalHomeStore,
    private val sensitiveStore: LocalSensitiveStore,
    private val modulesStore: LocalModulesStore,
    private val experienceStore: LocalExperienceStore,
    private val sessionStore: SecureSessionStore,
    private val onboardingStore: OnboardingStore,
    private val localLockStore: LocalLockStore,
    private val onOpenComposeLegacy: () -> Unit = {},
    private val onRequestApproval: (PendingCapabilityStore.Pending) -> Unit = {},
    private val onOpenIdentity: () -> Unit = {},
    private val onOpenGenerativeSandbox: (String?) -> Unit = {},
    private val onUiCacheCleared: () -> Unit = {},
) {
    private val io = Executors.newSingleThreadExecutor()
    @Volatile private var chatSessionId: String? = null

    fun handle(raw: String, reply: (String) -> Unit) {
        val json = runCatching { JSONObject(raw) }.getOrNull()
        if (json == null) {
            reply(error("invalid_json"))
            return
        }
        val type = json.optString("type").trim()
        if (type.isEmpty()) {
            reply(error("missing_type"))
            return
        }
        if (type !in ALLOWED_TYPES) {
            audit("reject", type, "type_not_allowed")
            reply(error("type_not_allowed"))
            return
        }
        if (!HostBridgeSchema.validate(type, json)) {
            audit("reject", type, "schema_invalid")
            reply(error("schema_invalid"))
            return
        }
        when (type) {
            "ping" -> {
                audit("ok", type, null)
                reply(
                    JSONObject()
                        .put("type", "pong")
                        .put("host", "hybrid")
                        .put("bridge", BRIDGE_VERSION)
                        .toString(),
                )
            }
            "ready" -> {
                audit("ok", type, json.optString("page").ifBlank { null })
                reply(JSONObject().put("type", "ack").put("ok", true).put("bridge", BRIDGE_VERSION).toString())
            }
            "pageChanged" -> {
                val page = json.getString("page")
                audit("ok", type, page)
                reply(JSONObject().put("type", "ack").put("page", page).toString())
            }
            "themeChanged" -> {
                val theme = json.getString("theme")
                when (theme) {
                    "light" -> experienceStore.setThemeMode(LocalExperienceStore.ThemeMode.LIGHT)
                    "dark" -> experienceStore.setThemeMode(LocalExperienceStore.ThemeMode.DARK)
                    "system" -> experienceStore.setThemeMode(LocalExperienceStore.ThemeMode.SYSTEM)
                    "contrast" -> experienceStore.setHighContrast(true)
                }
                audit("ok", type, theme)
                reply(JSONObject().put("type", "ack").put("theme", theme).toString())
            }
            "requestHaptic" -> {
                audit("ok", type, json.optString("style").ifBlank { "light" })
                reply(JSONObject().put("type", "ack").put("haptic", false).toString())
            }
            "openComposeLegacy" -> {
                audit("ok", type, null)
                onOpenComposeLegacy()
                reply(JSONObject().put("type", "ack").put("opened", "compose_legacy").toString())
            }
            "queryProjection" -> {
                val resource = json.getString("resource")
                audit("ok", type, resource)
                reply(projection(resource).toString())
            }
            "capabilityIntent" -> reply(handleCapabilityIntent(json))
            "voiceSession" -> {
                val action = json.getString("action")
                audit("ok", type, action)
                reply(voice.handle(action).toString())
            }
            "openIdentity" -> {
                audit("ok", type, null)
                onOpenIdentity()
                reply(JSONObject().put("type", "ack").put("opened", "identity_gate").toString())
            }
            "openGenerativeSandbox" -> {
                val plan = json.optJSONObject("plan")
                audit("ok", type, plan?.optString("planId")?.ifBlank { null })
                onOpenGenerativeSandbox(plan?.toString())
                reply(JSONObject().put("type", "ack").put("opened", "generative_sandbox").toString())
            }
            "authSnapshot" -> {
                audit("ok", type, null)
                reply(ShellProjections.me(sessionStore.read(), onboardingStore, localLockStore, experienceStore).toString())
            }
            "clearUiCache" -> {
                chatSessionId = null
                onUiCacheCleared()
                audit("ok", type, "cleared")
                reply(
                    JSONObject()
                        .put("type", "ack")
                        .put("cleared", true)
                        .put("note", "页面缓存已清；本机生活原始数据未删除")
                        .toString(),
                )
            }
            "setExperienceFlag" -> {
                val key = json.getString("key")
                val value = json.getBoolean("value")
                when (key) {
                    "reduceMotion" -> experienceStore.setReduceMotion(value)
                    "highContrast" -> experienceStore.setHighContrast(value)
                    "lowPowerVisuals" -> experienceStore.setLowPowerVisuals(value)
                    else -> {
                        reply(error("flag_not_allowed"))
                        return
                    }
                }
                audit("ok", type, "$key=$value")
                reply(JSONObject().put("type", "ack").put("key", key).put("value", value).toString())
            }
            "assistantSend" -> {
                val text = json.getString("text").trim()
                io.execute {
                    reply(runAssistantSend(text))
                }
            }
            else -> reply(error("type_not_allowed"))
        }
    }

    /** Sync handle for callers that still expect String (tests / legacy). */
    fun handle(raw: String): String {
        var out = error("no_reply")
        handle(raw) { out = it }
        return out
    }

    private fun projection(resource: String): JSONObject {
        val session = sessionStore.read()
        return when (resource) {
            "today" -> ShellProjections.today(lifeStore, homeStore, memoryStore, personalStore, session)
            "life" -> ShellProjections.life(lifeStore, homeStore, sensitiveStore, modulesStore, personalStore)
            "memory" -> ShellProjections.memory(personalStore, memoryStore)
            "me" -> ShellProjections.me(session, onboardingStore, localLockStore, experienceStore)
            "experience" -> ShellProjections.experience(experienceStore)
            else -> JSONObject().put("type", "error").put("code", "resource_not_allowed")
        }
    }

    private fun runAssistantSend(text: String): String {
        if (text.isBlank() || text.length > 4000) {
            return JSONObject()
                .put("type", "assistantResult")
                .put("ok", false)
                .put("code", "invalid_text")
                .put("message", "请输入有效内容")
                .toString()
        }
        val session = sessionStore.read()
        if (session == null || session.source != "server" || session.accessToken.startsWith("local.")) {
            return JSONObject()
                .put("type", "assistantResult")
                .put("ok", false)
                .put("code", "auth_required")
                .put("pending", false)
                .put("message", "需要有效服务端会话才能调用真实 AI；访客/离线模式不会伪造回答")
                .toString()
        }
        return try {
            val api = ChatApi(BuildConfig.IDENTITY_API_BASE, session.accessToken)
            var sid = chatSessionId
            if (sid.isNullOrBlank()) {
                sid = api.createSession("Lumivance Assistant").optString("id").ifBlank {
                    api.createSession("Lumivance Assistant").optString("sessionId")
                }
                if (sid.isBlank()) throw IllegalStateException("no session id")
                chatSessionId = sid
            }
            val res = api.send(sid!!, text)
            val replyText = res.optString("reply")
                .ifBlank { res.optJSONObject("message")?.optString("content") }
                .orEmpty()
                .ifBlank { res.optString("content") }
                .ifBlank { res.toString().take(500) }
            audit("ok", "assistantSend", "len=${text.length}")
            JSONObject()
                .put("type", "assistantResult")
                .put("ok", true)
                .put("pending", false)
                .put("sessionId", sid)
                .put("reply", replyText)
                .put("source", "server_chat")
                .toString()
        } catch (e: Exception) {
            audit("error", "assistantSend", e.message)
            JSONObject()
                .put("type", "assistantResult")
                .put("ok", false)
                .put("pending", false)
                .put("code", "chat_failed")
                .put("message", e.message ?: "AI 服务暂不可用")
                .toString()
        }
    }

    private fun handleCapabilityIntent(json: JSONObject): String {
        val capabilityId = json.getString("capabilityId")
        val params = json.optJSONObject("params") ?: JSONObject()
        if (!CapabilityCatalog.isAllowed(capabilityId)) {
            audit("reject", "capabilityIntent", "capability_not_allowed:$capabilityId")
            return error("capability_not_allowed")
        }
        if (!CapabilityCatalog.validateParams(capabilityId, params)) {
            audit("reject", "capabilityIntent", "params_invalid:$capabilityId")
            return error("params_invalid")
        }
        val pending = pendingStore.enqueue(capabilityId, params)
        audit(
            "intent",
            "capabilityIntent",
            "requestId=${pending.requestId};capabilityId=$capabilityId",
        )
        onRequestApproval(pending)
        return JSONObject()
            .put("type", "capabilityResult")
            .put("capabilityId", capabilityId)
            .put("requestId", pending.requestId)
            .put("status", "pending_approval")
            .put("executed", false)
            .put("message", "waiting for native approval")
            .toString()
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
            val file = File(appContext.filesDir, AUDIT_FILE)
            file.appendText(line + "\n")
            if (file.length() > 200_000) {
                val keep = file.readLines().takeLast(400)
                file.writeText(keep.joinToString("\n", postfix = "\n"))
            }
        }
    }

    fun recentAudit(limit: Int = 50): JSONArray {
        val arr = JSONArray()
        val file = File(appContext.filesDir, AUDIT_FILE)
        if (!file.exists()) return arr
        file.readLines().takeLast(limit).forEach { arr.put(it) }
        return arr
    }

    companion object {
        const val BRIDGE_VERSION = "u02-1"
        const val CHANNEL_NAME = "LumivanceHost"
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val ORIGIN = "https://$ASSET_HOST"
        const val ENTRY_URL = "https://$ASSET_HOST/assets/living/index.html"
        private const val TAG = "LumivanceHostBridge"
        private const val AUDIT_FILE = "hybrid-bridge-audit.jsonl"

        val ALLOWED_TYPES = setOf(
            "ping",
            "ready",
            "pageChanged",
            "themeChanged",
            "requestHaptic",
            "openComposeLegacy",
            "queryProjection",
            "capabilityIntent",
            "voiceSession",
            "openIdentity",
            "openGenerativeSandbox",
            "authSnapshot",
            "clearUiCache",
            "setExperienceFlag",
            "assistantSend",
        )
    }
}

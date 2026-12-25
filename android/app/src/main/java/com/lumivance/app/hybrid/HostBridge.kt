package com.lumivance.app.hybrid

import android.content.Context
import android.util.Log
import com.lumivance.app.data.ServiceConnection
import com.lumivance.app.data.ChatApi
import com.lumivance.app.data.LocalAlbumStore
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.data.LocalHomeStore
import com.lumivance.app.data.LocalLifeStore
import com.lumivance.app.data.LocalMemoryStore
import com.lumivance.app.data.LocalModulesStore
import com.lumivance.app.data.LocalPersonalStore
import com.lumivance.app.data.LocalSensitiveStore
import com.lumivance.app.data.ServerApi
import com.lumivance.app.identity.LocalLockStore
import com.lumivance.app.identity.OnboardingStore
import com.lumivance.app.identity.SecureSessionStore
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.time.Instant
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Controlled host message router for the trusted Living Light Web UI (U02/U04).
 * Tokens / API keys never returned to Web.
 */
class HostBridge(
    private val appContext: Context,
    private val lifeStore: LocalLifeStore,
    private val pendingStore: PendingCapabilityStore,
    private val voice: VoiceSessionController,
    private val audioDiag: AudioDiagnosticController? = null,
    private val personalStore: LocalPersonalStore,
    private val memoryStore: LocalMemoryStore,
    private val homeStore: LocalHomeStore,
    private val sensitiveStore: LocalSensitiveStore,
    private val modulesStore: LocalModulesStore,
    private val experienceStore: LocalExperienceStore,
    private val sessionStore: SecureSessionStore,
    private val onboardingStore: OnboardingStore,
    private val localLockStore: LocalLockStore,
    private val onOpenSettings: (Boolean) -> Unit = {},
    private val onOpenComposeLegacy: () -> Unit = {},
    private val onRequestApproval: (PendingCapabilityStore.Pending) -> Unit = {},
    private val onOpenIdentity: () -> Unit = {},
    private val onOpenGenerativeSandbox: (String?) -> Unit = {},
    private val onUiCacheCleared: () -> Unit = {},
    private val onHostEvent: (JSONObject) -> Unit = {},
    private val onPageChanged: (String) -> Unit = {},
    private val onPickAttachment: ((mime: String) -> Unit)? = null,
    private val albumStore: LocalAlbumStore? = null,
    private val travelAtlas: TravelAtlasHost? = null,
    private val onPickAlbum: (() -> Unit)? = null,
    private val onPhoneControl: ((JSONObject) -> JSONObject)? = null,
    private val onPhoneCallSettings: ((JSONObject) -> JSONObject)? = null,
) {
    private val io = Executors.newSingleThreadExecutor()
    @Volatile private var chatSessionId: String? = null
    @Volatile private var pendingAttachment: JSONObject? = null
    private val queuedStreams = java.util.concurrent.ConcurrentHashMap.newKeySet<String>()
    private val streamCancel = AtomicBoolean(false)
    private val streamConn = AtomicReference<HttpURLConnection?>(null)
    @Volatile private var activeRequestId: String? = null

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
        if (localLockStore.requiresPrompt() && type !in setOf("ping", "ready", "pageChanged")) {
            reply(error("LOCAL_LOCK_REQUIRED"))
            return
        }
        when (type) {
            "travelAtlas" -> if (travelAtlas != null) travelAtlas.request(json, reply) else reply(error("atlas_unavailable"))
            "openConnectionSettings", "openModelSettings" -> {
                if (localLockStore.requiresPrompt()) {
                    reply(error("LOCAL_LOCK_REQUIRED"))
                } else {
                    onOpenSettings(type == "openModelSettings")
                    reply(JSONObject().put("ok", true).toString())
                }
            }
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
                onPageChanged(page)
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
            "phoneControl" -> {
                // Accessibility phone control. Screen text stays native;
                // only redacted summaries/audit return to Web.
                val handler = onPhoneControl
                if (handler == null) {
                    reply(error("phone_control_unavailable"))
                } else {
                    audit("ok", type, json.optString("action"))
                    reply(handler(json).toString())
                }
            }
            "phoneCallSettings" -> {
                val handler = onPhoneCallSettings
                if (handler == null) {
                    reply(error("phone_call_settings_unavailable"))
                } else {
                    audit("ok", type, json.optString("action"))
                    reply(handler(json).toString())
                }
            }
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
                cancelActiveStream()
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
            "chatHistory" -> io.execute { reply(runChatHistory(json)) }
            "assistantSend" -> {
                val text = json.getString("text").trim()
                val stream = json.optBoolean("stream", false)
                io.execute {
                    if (stream) {
                        reply(runAssistantStream(text))
                    } else {
                        reply(runAssistantSend(text))
                    }
                }
            }
            "assistantStream" -> {
                val action = json.optString("action").ifBlank { "send" }
                if (action == "cancel") {
                    val target = json.optString("requestId")
                    if (target.isNotBlank() && queuedStreams.remove(target)) {
                        emitStream(JSONObject().put("phase", "cancelled").put("requestId", target))
                    } else if (target.isBlank() || target == activeRequestId) {
                        cancelActiveStream()
                    } else {
                        reply(error("request_not_active"))
                        return
                    }
                    pushAiState("IDLE", "cancelled")
                    audit("ok", type, "cancel")
                    reply(
                        JSONObject()
                            .put("type", "assistantStreamAck")
                            .put("ok", true)
                            .put("cancelled", true)
                            .put("requestId", json.optString("requestId").ifBlank { activeRequestId })
                            .toString(),
                    )
                } else {
                    val text = json.getString("text").trim()
                    val id = json.optString("requestId").takeIf {
                        runCatching { UUID.fromString(it).toString() == it }.getOrDefault(false)
                    } ?: UUID.randomUUID().toString()
                    queuedStreams.add(id)
                    io.execute {
                        try {
                            reply(runAssistantStream(text, requestId = id, queued = true))
                        } finally {
                            queuedStreams.remove(id)
                        }
                    }
                }
            }
            "modelCenter" -> {
                val action = json.getString("action")
                io.execute {
                    reply(runModelCenter(action))
                }
            }
            "pickAttachment" -> {
                val mime = json.optString("mime", "image/*").ifBlank { "image/*" }
                val picker = onPickAttachment
                if (picker == null) {
                    reply(
                        JSONObject()
                            .put("type", "attachment")
                            .put("ok", false)
                            .put("code", "PICKER_UNAVAILABLE")
                            .toString(),
                    )
                } else {
                    audit("ok", type, mime)
                    reply(
                        JSONObject()
                            .put("type", "attachment")
                            .put("ok", true)
                            .put("status", "opening_picker")
                            .put("mime", mime)
                            .toString(),
                    )
                    picker.invoke(mime)
                }
            }
            "album" -> {
                // Device-local album only. Photos are never sent to the AI;
                // image understanding remains BLOCKED.
                when (json.optString("action")) {
                    "pick" -> {
                        val picker = onPickAlbum
                        if (picker == null || albumStore == null) {
                            reply(JSONObject().put("type", "album").put("ok", false)
                                .put("code", "PICKER_UNAVAILABLE").toString())
                        } else {
                            audit("ok", type, "pick")
                            reply(JSONObject().put("type", "album").put("ok", true)
                                .put("status", "opening_picker").toString())
                            picker.invoke()
                        }
                    }
                    "delete" -> {
                        val id = json.optString("id")
                        val deleted = albumStore?.delete(id) ?: false
                        audit(if (deleted) "ok" else "reject", type, "delete")
                        if (deleted) {
                            onHostEvent(JSONObject().put("type", "projectionDirty")
                                .put("resource", "memory"))
                        }
                        reply(JSONObject().put("type", "album").put("ok", deleted)
                            .put("deleted", deleted)
                            .put("code", if (deleted) JSONObject.NULL else "not_found")
                            .toString())
                    }
                    else -> reply(error("action_not_allowed"))
                }
            }
            "clearAttachment" -> {
                pendingAttachment = null
                reply(JSONObject().put("type", "attachment").put("ok", true).put("cleared", true).toString())
            }
            "audioDiag" -> {
                val action = json.optString("action", "query")
                val text = json.optString("text").ifBlank { null }
                val diag = audioDiag
                if (diag == null) {
                    reply(
                        JSONObject()
                            .put("type", "audioDiag")
                            .put("ok", false)
                            .put("code", "DIAG_UNAVAILABLE")
                            .toString(),
                    )
                } else {
                    audit("ok", type, action)
                    reply(diag.handle(action, text).put("ok", true).toString())
                }
            }
            "agent", "studio", "approvals", "automation", "modules", "personalConfig" -> {
                val action = json.optString("action")
                io.execute {
                    audit("ok", type, action)
                    reply(runServerDomain(type, json))
                }
            }
            else -> reply(error("type_not_allowed"))
        }
    }

    fun setPendingAttachment(meta: JSONObject) {
        pendingAttachment = meta
        onHostEvent(
            JSONObject()
                .put("type", "attachment")
                .put("ok", true)
                .put("status", "selected")
                .put("attachment", meta),
        )
    }

    fun consumeAttachmentForPrompt(): JSONObject? {
        val a = pendingAttachment
        pendingAttachment = null
        return a
    }

    /** Sync handle for callers that still expect String (tests / legacy). */
    fun handle(raw: String): String {
        var out = error("no_reply")
        handle(raw) { out = it }
        return out
    }

    /**
     * Voice turn → stream chat → callback with final reply text for TTS.
     * Never returns tokens to the callback.
     */
    fun handleVoiceUtterance(text: String, onReply: (String) -> Unit) {
        io.execute {
            val result = StringBuilder()
            var failed: String? = null
            runAssistantStream(text.trim(), collect = { delta -> result.append(delta) }, onTerminal = { ok, err ->
                if (!ok) failed = err
            })
            val replyText = result.toString().trim()
            // Always call back: a silent empty reply left the voice state
            // machine stuck in THINKING until its watchdog fired.
            when {
                replyText.isNotEmpty() -> onReply(replyText)
                !failed.isNullOrBlank() -> onReply("抱歉，暂时无法回答：$failed")
                else -> onReply("抱歉，我没有生成回复，请再说一次。")
            }
        }
    }

    private fun projection(resource: String): JSONObject {
        val session = sessionStore.read()
        return when (resource) {
            "today" -> ShellProjections.today(lifeStore, homeStore, memoryStore, personalStore, session)
                .put("atlasPinned", travelAtlas?.pinned() == true)
            "life" -> mergeServerModules(
                ShellProjections.life(lifeStore, homeStore, sensitiveStore, modulesStore, personalStore),
            )
            "memory" -> ShellProjections.memory(personalStore, memoryStore, albumStore)
            "me" -> ShellProjections.me(session, onboardingStore, localLockStore, experienceStore)
            "experience" -> ShellProjections.experience(experienceStore)
            "agent", "approvals", "studio", "automation" -> projectServerResource(resource).put("type", "projection")
            else -> JSONObject().put("type", "error").put("code", "resource_not_allowed")
        }
    }

    private fun requireServerApi(): Pair<ChatApi, String>? {
        val session = sessionStore.read()
        if (localLockStore.requiresPrompt() || session == null || session.source != "server" || session.accessToken.startsWith("local.")) {
            return null
        }
        return ChatApi(ServiceConnection.baseUrl, session.accessToken) to session.accessToken
    }

    private fun mergeServerModules(base: JSONObject): JSONObject {
        val api = requireAgentApi() ?: return base
        return try {
            val remote = api.get("/v1/modules")
            val items = remote.optJSONArray("items") ?: return base
            val registry = base.optJSONArray("modules") ?: base.optJSONArray("registry")
                ?: org.json.JSONArray().also { base.put("modules", it) }
            for (i in 0 until items.length()) {
                val m = items.optJSONObject(i) ?: continue
                val manifest = m.optJSONObject("manifest") ?: continue
                registry.put(
                    JSONObject()
                        .put("moduleId", manifest.optString("id"))
                        .put("title", manifest.optString("displayName"))
                        .put("icon", "leaf")
                        .put("availability", "available")
                        .put("version", manifest.optString("version"))
                        .put("ownerScope", "personal")
                        .put("status", m.optString("status"))
                        .put(
                            "displayConfig",
                            JSONObject()
                                .put("category", "私人")
                                .put("subtitle", if (m.optString("status") == "active") "私人模块 · 已发布" else "私人模块 · ${m.optString("status")}"),
                        )
                        .put("route", "module:${manifest.optString("id")}")
                        .put("manifest", manifest),
                )
            }
            base.put("serverModulesMerged", true)
            base
        } catch (_: Exception) {
            base
        }
    }

    private fun requireAgentApi(): ServerApi? {
        val session = sessionStore.read()
        if (session == null || session.source != "server" || session.accessToken.startsWith("local.")) {
            return null
        }
        if (localLockStore.requiresPrompt()) return null
        return ServerApi(ServiceConnection.baseUrl, session.accessToken)
    }

    private fun projectServerResource(resource: String): JSONObject {
        val api = requireAgentApi()
            ?: return JSONObject()
                .put("resource", resource)
                .put("ok", false)
                .put("code", "AUTH_REQUIRED")
                .put("items", org.json.JSONArray())
                .put("note", "需要已登录服务端身份；本地访客无法投影 Agent/Studio")
        return try {
            when (resource) {
                "agent" -> api.get("/v1/agent/runs").put("resource", "agent").put("ok", true)
                "approvals" -> api.get("/v1/gateway/approvals?status=pending")
                    .put("resource", "approvals").put("ok", true)
                "studio" -> api.get("/v1/studio/candidates").put("resource", "studio").put("ok", true)
                "automation" -> api.get("/v1/automation").put("resource", "automation").put("ok", true)
                else -> JSONObject().put("resource", resource).put("ok", false)
            }
        } catch (e: Exception) {
            JSONObject()
                .put("resource", resource)
                .put("ok", false)
                .put("code", "PROJECTION_FAILED")
                .put("message", e.message?.take(200))
                .put("items", org.json.JSONArray())
        }
    }

    private fun runServerDomain(type: String, json: JSONObject): String {
        val api = requireAgentApi()
            ?: return JSONObject()
                .put("type", type)
                .put("ok", false)
                .put("code", "AUTH_REQUIRED")
                .put("message", "需要服务端登录会话；未暴露令牌给 Web")
                .toString()
        return try {
            val out = when (type) {
                "agent" -> runAgent(api, json)
                "studio" -> runStudio(api, json)
                "approvals" -> runApprovals(api, json)
                "automation" -> runAutomation(api, json)
                "modules" -> runModules(api, json)
                "personalConfig" -> runPersonalConfig(api, json)
                else -> JSONObject().put("ok", false).put("code", "type_not_allowed")
            }
            out.put("type", type).put("ok", out.optBoolean("ok", true))
            // Push live agent state for shell subscription (no tokens)
            if (type == "agent" && out.has("id")) {
                onHostEvent(
                    JSONObject()
                        .put("type", "agentRun")
                        .put("run", stripSecrets(out)),
                )
            }
            if (type == "approvals") {
                onHostEvent(JSONObject().put("type", "projectionDirty").put("resource", "approvals"))
            }
            if (type == "personalConfig") {
                onHostEvent(JSONObject().put("type", "projectionDirty").put("resource", "experience"))
            }
            out.toString()
        } catch (e: Exception) {
            JSONObject()
                .put("type", type)
                .put("ok", false)
                .put("code", "SERVER_ERROR")
                .put("message", e.message?.take(240))
                .toString()
        }
    }

    private fun stripSecrets(obj: JSONObject): JSONObject {
        val copy = JSONObject(obj.toString())
        copy.remove("approvalToken")
        copy.remove("token")
        copy.remove("accessToken")
        return copy
    }

    private fun runAgent(api: ServerApi, json: JSONObject): JSONObject {
        return when (json.getString("action")) {
            "policy" -> api.get("/v1/agent/policy")
            "list" -> api.get("/v1/agent/runs")
            "get" -> api.get("/v1/agent/runs/${json.getString("runId")}")
            "events" -> {
                val run = api.get("/v1/agent/runs/${json.getString("runId")}")
                JSONObject()
                    .put("runId", run.optString("id"))
                    .put("status", run.optString("status"))
                    .put("events", run.optJSONArray("events") ?: org.json.JSONArray())
                    .put("steps", run.optJSONArray("steps") ?: org.json.JSONArray())
            }
            "plan" -> api.post(
                "/v1/agent/plan",
                JSONObject().put("goal", json.getString("goal")),
            )
            "createFromGoal" -> api.post(
                "/v1/agent/runs/from-goal",
                JSONObject()
                    .put("goal", json.getString("goal"))
                    .put("title", json.optString("title"))
                    .put("includeWrite", json.optBoolean("includeWrite", false)),
            )
            "morningBrief" -> api.post(
                "/v1/agent/runs/morning-brief",
                JSONObject()
                    .put("includeTodoWrite", json.optBoolean("includeTodoWrite", false)),
            )
            "create" -> api.post(
                "/v1/agent/runs",
                JSONObject()
                    .put("title", json.optString("title", "任务"))
                    .put("goal", json.optString("goal"))
                    .put("steps", json.optJSONArray("steps") ?: org.json.JSONArray())
                    .put("maxWrites", json.optInt("maxWrites", 1)),
            )
            "tick" -> {
                val body = JSONObject()
                if (json.has("approvalToken")) body.put("approvalToken", json.getString("approvalToken"))
                if (json.has("stepId")) body.put("stepId", json.getString("stepId"))
                api.post("/v1/agent/runs/${json.getString("runId")}/tick", body)
            }
            "pause" -> api.post("/v1/agent/runs/${json.getString("runId")}/pause", JSONObject())
            "resume" -> api.post("/v1/agent/runs/${json.getString("runId")}/resume", JSONObject())
            "cancel" -> api.post("/v1/agent/runs/${json.getString("runId")}/cancel", JSONObject())
            else -> JSONObject().put("ok", false).put("code", "unknown_action")
        }
    }

    private fun runStudio(api: ServerApi, json: JSONObject): JSONObject {
        return when (json.getString("action")) {
            "policy" -> api.get("/v1/studio/policy")
            "list" -> api.get("/v1/studio/candidates")
            "get" -> api.get("/v1/studio/candidates/${json.getString("candidateId")}")
            "propose" -> api.post(
                "/v1/studio/propose",
                JSONObject().put("requirement", json.getString("requirement")),
            )
            "proposeAi" -> {
                val body = JSONObject().put("requirement", json.getString("requirement"))
                val model = json.optString("model").trim()
                if (model.isNotEmpty()) body.put("model", model)
                api.post("/v1/studio/propose-ai", body)
            }
            "installTest" -> api.post(
                "/v1/studio/candidates/${json.getString("candidateId")}/install-test",
                JSONObject(),
            )
            "publish" -> api.post(
                "/v1/studio/candidates/${json.getString("candidateId")}/publish",
                JSONObject().put("approvalToken", json.optString("approvalToken")),
            )
            "reject" -> api.post(
                "/v1/studio/candidates/${json.getString("candidateId")}/reject",
                JSONObject(),
            )
            "rollback" -> api.post(
                "/v1/studio/modules/${json.getString("moduleId")}/rollback",
                JSONObject().put("approvalToken", json.optString("approvalToken")),
            )
            else -> JSONObject().put("ok", false).put("code", "unknown_action")
        }
    }

    private fun runApprovals(api: ServerApi, json: JSONObject): JSONObject {
        return when (json.getString("action")) {
            "list" -> {
                val status = json.optString("status")
                val path =
                    if (status.isBlank()) "/v1/gateway/approvals"
                    else "/v1/gateway/approvals?status=$status"
                api.get(path)
            }
            "get" -> api.get("/v1/gateway/approvals/${json.getString("approvalId")}")
            "issue" -> api.post(
                "/v1/gateway/approvals",
                JSONObject()
                    .put("capabilityId", json.getString("capabilityId"))
                    .put("params", json.optJSONObject("params") ?: JSONObject()),
            )
            "deny" -> api.post(
                "/v1/gateway/approvals/${json.getString("approvalId")}/deny",
                JSONObject().put("reason", json.optString("reason", "user_denied")),
            )
            "revoke" -> api.post(
                "/v1/gateway/approvals/${json.getString("approvalId")}/revoke",
                JSONObject(),
            )
            "execute" -> api.post(
                "/v1/gateway/execute",
                JSONObject()
                    .put("capabilityId", json.getString("capabilityId"))
                    .put("params", json.optJSONObject("params") ?: JSONObject())
                    .put("approvalToken", json.optString("approvalToken")),
            )
            else -> JSONObject().put("ok", false).put("code", "unknown_action")
        }
    }

    private fun runAutomation(api: ServerApi, json: JSONObject): JSONObject {
        return when (json.getString("action")) {
            "policy" -> api.get("/v1/automation/policy")
            "seed" -> api.post("/v1/automation/seed", JSONObject())
            "list" -> api.get("/v1/automation")
            "runs" -> api.get("/v1/automation/runs")
            "poll" -> api.post("/v1/automation/poll/due", JSONObject())
            "run" -> api.post(
                "/v1/automation/${json.getString("id")}/run",
                JSONObject()
                    .put("writeGroceryTodo", json.optBoolean("writeGroceryTodo", false))
                    .put("approvalToken", json.optString("approvalToken").ifBlank { null }),
            )
            "pause" -> api.post("/v1/automation/${json.getString("id")}/pause", JSONObject())
            "resume" -> api.post("/v1/automation/${json.getString("id")}/resume", JSONObject())
            "delete" -> api.delete("/v1/automation/${json.getString("id")}")
            else -> JSONObject().put("ok", false).put("code", "unknown_action")
        }
    }

    private fun runModules(api: ServerApi, json: JSONObject): JSONObject {
        return when (json.getString("action")) {
            "list" -> api.get("/v1/modules")
            "records" -> {
                val env = json.optString("env")
                val q = if (env.isBlank()) "" else "?env=$env"
                api.get("/v1/modules/${json.getString("moduleId")}/records$q")
            }
            "createRecord" -> api.post(
                "/v1/modules/${json.getString("moduleId")}/records",
                JSONObject().put("values", json.optJSONObject("values") ?: JSONObject()),
            )
            "updateRecord" -> api.patch(
                "/v1/modules/${json.getString("moduleId")}/records/${json.getString("recordId")}",
                JSONObject().put("values", json.optJSONObject("values") ?: JSONObject()),
            )
            "deleteRecord" -> api.delete(
                "/v1/modules/${json.getString("moduleId")}/records/${json.getString("recordId")}",
            )
            "upgradePreview" -> api.post(
                "/v1/modules/${json.getString("moduleId")}/upgrade/preview",
                JSONObject().put("manifest", json.optJSONObject("manifest") ?: JSONObject()),
            )
            "upgradeConfirm" -> api.post(
                "/v1/modules/${json.getString("moduleId")}/upgrade/confirm",
                JSONObject()
                    .put("manifest", json.optJSONObject("manifest") ?: JSONObject())
                    .put("confirmDestructive", json.optBoolean("confirmDestructive", false))
                    .put(
                        "confirmPermissionExpansion",
                        json.optBoolean("confirmPermissionExpansion", false),
                    ),
            )
            "uninstall" -> api.delete(
                "/v1/modules/${json.getString("moduleId")}?deleteData=${if (json.optBoolean("deleteData")) "1" else "0"}",
            )
            else -> JSONObject().put("ok", false).put("code", "unknown_action")
        }
    }

    private fun cacheAppliedConfig(out: JSONObject) {
        val applied = out.optJSONObject("applied") ?: out.optJSONObject("config")
        val spaceId = sessionStore.read()?.spaceId
        if (applied != null && !spaceId.isNullOrBlank()) {
            experienceStore.setPersonalConfigJson(spaceId, applied.toString())
            when (applied.optString("themeMode")) {
                "light" -> experienceStore.setThemeMode(LocalExperienceStore.ThemeMode.LIGHT)
                "dark" -> experienceStore.setThemeMode(LocalExperienceStore.ThemeMode.DARK)
                "system" -> experienceStore.setThemeMode(LocalExperienceStore.ThemeMode.SYSTEM)
            }
            val typo = applied.optJSONObject("typography")
            if (typo != null) {
                experienceStore.setDensity(
                    if (typo.optString("density") == "compact") {
                        LocalExperienceStore.Density.COMPACT
                    } else {
                        LocalExperienceStore.Density.COMFORTABLE
                    },
                )
            }
            val a11y = applied.optJSONObject("accessibility")
            if (a11y != null) {
                experienceStore.setHighContrast(a11y.optBoolean("highContrast"))
                experienceStore.setReduceMotion(a11y.optBoolean("reduceMotion"))
            }
            val motion = applied.optJSONObject("motion")
            if (motion != null) {
                experienceStore.setLowPowerVisuals(motion.optBoolean("lowPowerVisuals"))
                if (motion.optBoolean("reduceMotion")) experienceStore.setReduceMotion(true)
            }
            val nav = applied.optJSONObject("navigation")
            if (nav != null) {
                val order = nav.optJSONArray("order")
                if (order != null) {
                    val list = (0 until order.length()).map { order.getString(it) }
                    experienceStore.setNavOrder(list)
                }
            }
        }
    }

    private fun runPersonalConfig(api: ServerApi, json: JSONObject): JSONObject {
        val out = when (json.getString("action")) {
            "policy" -> api.get("/v1/experience/policy")
            "get" -> api.get("/v1/experience/config")
            "saveDraft" -> api.put(
                "/v1/experience/config/draft",
                json.optJSONObject("patch") ?: JSONObject(),
            )
            "cancelDraft" -> api.post("/v1/experience/config/draft/cancel", JSONObject())
            "apply" -> {
                val body = JSONObject()
                if (json.has("name")) body.put("name", json.getString("name"))
                if (json.has("patch")) body.put("patch", json.getJSONObject("patch"))
                api.post("/v1/experience/config/apply", body)
            }
            "reset" -> api.post("/v1/experience/config/reset", JSONObject())
            "preset" -> {
                val id = java.net.URLEncoder.encode(json.getString("presetId"), "UTF-8")
                api.post("/v1/experience/config/presets/$id", JSONObject())
            }
            "history" -> api.get("/v1/experience/config/history")
            "restore" -> api.post(
                "/v1/experience/config/history/${json.getString("snapshotId")}/restore",
                JSONObject(),
            )
            "themes" -> api.get("/v1/experience/themes")
            "saveTheme" -> api.post(
                "/v1/experience/themes",
                JSONObject().put("name", json.optString("name", "私人主题")),
            )
            "applyTheme" -> api.post(
                "/v1/experience/themes/${json.getString("themeId")}/apply",
                JSONObject(),
            )
            "deleteTheme" -> api.delete("/v1/experience/themes/${json.getString("themeId")}")
            "exportPack" -> {
                val name = json.optString("name")
                val q = if (name.isBlank()) "" else "?name=${java.net.URLEncoder.encode(name, "UTF-8")}"
                api.get("/v1/experience/theme-pack$q")
            }
            "importPack" -> api.post(
                "/v1/experience/theme-pack/import",
                JSONObject()
                    .put("pack", json.optJSONObject("pack") ?: JSONObject())
                    .put("apply", json.optBoolean("apply", false)),
            )
            "recover" -> api.post("/v1/experience/config/recover", JSONObject())
            "diff" -> api.post(
                "/v1/experience/config/diff",
                JSONObject().put("other", json.optJSONObject("other") ?: JSONObject.NULL),
            )
            "design" -> {
                val body = JSONObject().put("requirement", json.getString("requirement"))
                val model = json.optString("model").trim()
                if (model.isNotEmpty()) body.put("model", model)
                api.post("/v1/experience/design", body)
            }
            else -> JSONObject().put("ok", false).put("code", "unknown_action")
        }
        if (json.optString("action") in setOf(
                "get", "apply", "reset", "preset", "restore", "applyTheme", "recover", "importPack",
            )
        ) {
            cacheAppliedConfig(out)
        }
        return out
    }

    private fun runChatHistory(json: JSONObject): String {
        val api = requireServerApi()?.first ?: return error("AUTH_REQUIRED")
        return runCatching {
            val result = JSONObject().put("ok", true)
            when (json.optString("action")) {
                "new" -> chatSessionId = null
                "list" -> {
                    val entries = api.listSessions()
                    val rows = JSONArray()
                    for (i in 0 until entries.length()) {
                        val item = entries.optJSONObject(i) ?: continue
                        rows.put(JSONObject().put("id", item.optString("id"))
                            .put("updatedAt", item.optString("updatedAt").take(16)).put("title", item.optString("title").take(80)))
                    }
                    result.put("items", rows)
                }
                "open" -> {
                    val id = json.getString("id")
                    val session = api.getSession(id)
                    val source = session.optJSONArray("messages") ?: JSONArray()
                    val messages = JSONArray()
                    for (i in 0 until source.length()) {
                        val message = source.optJSONObject(i) ?: continue
                        val role = message.optString("role")
                        if (role == "user" || role == "assistant") {
                            messages.put(JSONObject().put("role", role).put("text", message.optString("content")))
                        }
                    }
                    chatSessionId = id
                    result.put("messages", messages)
                }
            }
            result.toString()
        }.getOrElse { error("HISTORY_UNAVAILABLE") }
    }

    private fun ensureChatSession(api: ChatApi): String {
        var sid = chatSessionId
        if (sid.isNullOrBlank()) {
            val created = api.createSession("Lumivance Assistant")
            sid = created.optString("id").ifBlank { created.optString("sessionId") }
            if (sid.isBlank()) throw IllegalStateException("no session id")
            chatSessionId = sid
        }
        return sid!!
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
        val pair = requireServerApi()
            ?: return JSONObject()
                .put("type", "assistantResult")
                .put("ok", false)
                .put("code", "auth_required")
                .put("pending", false)
                .put("message", "需要有效服务端会话才能调用真实 AI；访客/离线模式不会伪造回答")
                .toString()
        return try {
            val api = pair.first
            val sid = ensureChatSession(api)
            val res = api.send(sid, text)
            val replyText = extractReplyText(res)
            val uiPlan = res.optJSONObject("uiPlan")
            audit("ok", "assistantSend", "len=${text.length}")
            JSONObject()
                .put("type", "assistantResult")
                .put("ok", true)
                .put("pending", false)
                .put("sessionId", sid)
                .put("reply", replyText)
                .put("source", "server_chat")
                .put("uiPlan", uiPlan)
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

    private fun runAssistantStream(
        text: String,
        requestId: String = UUID.randomUUID().toString(),
        queued: Boolean = false,
        collect: ((String) -> Unit)? = null,
        onTerminal: ((ok: Boolean, err: String?) -> Unit)? = null,
    ): String {
        if (text.isBlank() || text.length > 4000) {
            onTerminal?.invoke(false, "invalid_text")
            return JSONObject()
                .put("type", "assistantStreamAck")
                .put("ok", false)
                .put("code", "invalid_text")
                .put("message", "请输入有效内容")
                .toString()
        }
        val pair = requireServerApi()
        if (pair == null) {
            if (com.lumivance.app.BuildConfig.DEBUG) Log.i("H01Chat","id=$requestId stage=identity code=auth_required")
            onTerminal?.invoke(false, "auth_required")
            pushAiState("ERROR", "auth_required")
            emitStream(
                JSONObject()
                    .put("phase", "error")
                    .put("requestId", requestId)
                    .put("code", "auth_required")
                    .put("message", "需要有效服务端会话才能调用真实 AI；访客/离线模式不会伪造回答"),
            )
            return JSONObject()
                .put("type", "assistantStreamAck")
                .put("ok", false)
                .put("requestId", requestId)
                    .put("code", "auth_required")
                .put("message", "需要有效服务端会话才能调用真实 AI")
                .toString()
        }
        cancelActiveStream()
        streamCancel.set(false)
        activeRequestId = requestId
        return try {
            if (queued && !queuedStreams.remove(requestId)) {
                return JSONObject().put("type", "assistantStreamAck").put("cancelled", true).toString()
            }
            val api = pair.first
            val sid = ensureChatSession(api)
            if (streamCancel.get()) throw java.util.concurrent.CancellationException()
            val attachment = consumeAttachmentForPrompt()
            val outbound =
                if (attachment != null) {
                    val name = attachment.optString("name")
                    val mime = attachment.optString("mime")
                    val size = attachment.optLong("size")
                    buildString {
                        append(text)
                        append("\n\n[附件元数据 name=")
                        append(name)
                        append(" mime=")
                        append(mime)
                        append(" size=")
                        append(size)
                        append("] 注意：当前配置网关视觉能力为 BLOCKED，请勿假装已看到图片像素；仅可基于文件名与用户文字回答，并明确说明未完成真实图像理解。")
                    }
                } else {
                    text
                }
            pushAiState("THINKING", "stream_start")
            emitStream(
                JSONObject()
                    .put("phase", "started")
                    .put("sessionId", sid)
                    .put("requestId", requestId)
                    .put("hasAttachment", attachment != null),
            )
            var sawFirstText = false
            var sawTerminal = false
            var lastUiPlan: JSONObject? = null
            api.streamSend(
                sessionId = sid,
                content = outbound,
                requestId = requestId,
                cancelled = streamCancel,
                connectionHolder = streamConn,
                onEvent = { event, data ->
                    if (com.lumivance.app.BuildConfig.DEBUG && event in setOf("response.route", "response.completed", "response.failed", "response.cancelled")) Log.i("H01Chat","id=$requestId stage=$event")
                    when (event) {
                        "response.started", "response.route" -> {
                            pushAiState("THINKING", event)
                            emitStream(
                                JSONObject()
                                    .put("phase", "started")
                                    .put("event", event)
                                    .put("sessionId", sid)
                                    .put("requestId", data.optString("requestId").ifBlank { requestId })
                                    .put("model", data.optString("model")),
                            )
                        }
                        "response.text.delta" -> {
                            val delta = data.optString("text")
                                .ifBlank { data.optString("delta") }
                            if (delta.isNotEmpty()) {
                                if (!sawFirstText && com.lumivance.app.BuildConfig.DEBUG) Log.i("H01Chat", "id=$requestId stage=first_text")
                                sawFirstText = true
                                collect?.invoke(delta)
                                pushAiState("THINKING", "delta")
                                emitStream(
                                    JSONObject()
                                        .put("phase", "delta")
                                        .put("event", event)
                                        .put("delta", delta)
                                        .put("sessionId", sid)
                                        .put("requestId", data.optString("requestId").ifBlank { requestId }),
                                )
                            }
                        }
                        "response.artifact.created" -> {
                            val plan = data.optJSONObject("uiPlan")
                            if (plan != null) {
                                lastUiPlan = sanitizeUiPlan(plan)
                                emitStream(
                                    JSONObject()
                                        .put("phase", "artifact")
                                        .put("kind", data.optString("kind"))
                                        .put("uiPlan", lastUiPlan)
                                        .put("sessionId", sid)
                                        .put("requestId", requestId),
                                )
                            }
                        }
                        "response.completed" -> {
                            sawTerminal = true
                            val plan = data.optJSONObject("uiPlan")?.let { sanitizeUiPlan(it) } ?: lastUiPlan
                            val message = data.optJSONObject("message")
                            val full = message?.optString("content").orEmpty()
                            pushAiState("IDLE", "done")
                            emitStream(
                                JSONObject()
                                    .put("phase", "done")
                                    .put("event", event)
                                    .put("sessionId", sid)
                                    .put("requestId", data.optString("requestId").ifBlank { requestId })
                                    .put("reply", full)
                                    .put("truncated", data.optBoolean("truncated", false))
                                    .put("studioProposal", sanitizeStudioProposal(data.optJSONObject("studioProposal")))
                                    .put("intent", data.optJSONObject("intent"))
                                    .put("uiPlan", plan),
                            )
                            onTerminal?.invoke(true, null)
                        }
                        "response.cancelled" -> {
                            sawTerminal = true
                            pushAiState("IDLE", "cancelled")
                            emitStream(
                                JSONObject()
                                    .put("phase", "cancelled")
                                    .put("sessionId", sid)
                                    .put("requestId", requestId),
                            )
                            onTerminal?.invoke(false, "cancelled")
                        }
                        "response.failed" -> {
                            sawTerminal = true
                            val msg = data.optString("message")
                                .ifBlank { data.optString("code") }
                                .ifBlank { "stream_failed" }
                            pushAiState("ERROR", "failed")
                            emitStream(
                                JSONObject()
                                    .put("phase", "error")
                                    .put("code", data.optString("code").ifBlank { "stream_failed" })
                                    .put("message", msg)
                                    .put("sessionId", sid)
                                    .put("requestId", requestId),
                            )
                            onTerminal?.invoke(false, msg)
                        }
                    }
                },
            )
            if (streamCancel.get()) {
                pushAiState("IDLE", "cancelled")
                if (!sawTerminal) {
                    emitStream(
                        JSONObject()
                            .put("phase", "cancelled")
                            .put("sessionId", sid)
                            .put("requestId", requestId),
                    )
                    onTerminal?.invoke(false, "cancelled")
                }
                runCatching { api.cancelRequest(requestId) }
            } else if (!sawTerminal) {
                pushAiState("ERROR", "stream_interrupted")
                emitStream(
                    JSONObject()
                        .put("phase", "error")
                        .put("code", "STREAM_INTERRUPTED")
                        .put("sessionId", sid)
                        .put("requestId", requestId),
                )
                onTerminal?.invoke(false, "STREAM_INTERRUPTED")
            }
            audit("ok", "assistantStream", "requestId=$requestId")
            JSONObject()
                .put("type", "assistantStreamAck")
                .put("ok", true)
                .put("sessionId", sid)
                .put("requestId", requestId)
                .put("streaming", true)
                .toString()
        } catch (e: Exception) {
            if (streamCancel.get()) {
                pushAiState("IDLE", "cancelled")
                emitStream(JSONObject().put("phase", "cancelled").put("requestId", requestId))
                onTerminal?.invoke(false, "cancelled")
                return JSONObject()
                    .put("type", "assistantStreamAck")
                    .put("ok", true)
                    .put("cancelled", true)
                    .put("requestId", requestId)
                    .toString()
            }
            val code = when (e) {
                is java.net.SocketTimeoutException -> "connection_timeout"
                is java.io.IOException -> "connection_failed"
                else -> "chat_failed"
            }
            if (com.lumivance.app.BuildConfig.DEBUG) Log.i("H01Chat", "id=$requestId stage=response.failed code=$code")
            audit("error", "assistantStream", "requestId=$requestId")
            pushAiState("ERROR", "exception")
            emitStream(
                JSONObject()
                    .put("phase", "error")
                    .put("code", code)
                    .put("message", "AI 服务暂不可用")
                    .put("requestId", requestId),
            )
            onTerminal?.invoke(false, code)
            JSONObject()
                .put("type", "assistantStreamAck")
                .put("ok", false)
                .put("code", code)
                .put("message", "AI 服务暂不可用")
                .put("requestId", requestId)
                .toString()
        } finally {
            activeRequestId = null
            streamConn.set(null)
        }
    }

    private fun cancelActiveStream() {
        streamCancel.set(true)
        streamConn.getAndSet(null)?.let { runCatching { it.disconnect() } }
        val rid = activeRequestId
        if (!rid.isNullOrBlank()) {
            runCatching {
                requireServerApi()?.first?.cancelRequest(rid)
            }
        }
    }

    private fun sanitizeStudioProposal(raw: JSONObject?): JSONObject? {
        if (raw == null) return null
        return JSONObject()
            .put("ok", raw.optBoolean("ok", false))
            .put("candidateId", raw.optString("candidateId"))
            .put("moduleId", raw.optString("moduleId"))
            .put("displayName", raw.optString("displayName"))
            .put("checkinDays", raw.optInt("checkinDays", 0))
            .put("note", raw.optString("note"))
    }

    private fun emitStream(payload: JSONObject) {
        onHostEvent(payload.put("type", "assistantStream"))
    }

    private fun pushAiState(state: String, reason: String) {
        onHostEvent(
            JSONObject()
                .put("type", "aiState")
                .put("state", state)
                .put("reason", reason)
                .put("source", "host_chat")
                .put("preview", false)
                .put("mode", "LIVE"),
        )
    }

    private fun extractReplyText(res: JSONObject): String {
        return res.optString("reply")
            .ifBlank { res.optJSONObject("message")?.optString("content") }
            .orEmpty()
            .ifBlank { res.optString("content") }
            .ifBlank { res.toString().take(500) }
    }

    /** Strip unknown / unsafe uiPlan nodes; never echo secrets. */
    private fun sanitizeUiPlan(plan: JSONObject): JSONObject {
        val allowed = setOf(
            "TextBlock", "ListBlock", "TableBlock", "BudgetTable",
            "TimelineBlock", "StatCard", "ButtonBlock",
            "Text", "List", "Table", "Budget", "Timeline", "Stat", "Button",
        )
        val out = JSONObject()
        out.put("schemaVersion", plan.optString("schemaVersion").take(32))
        out.put("planId", plan.optString("planId").take(64))
        val comps = plan.optJSONArray("components") ?: JSONArray()
        val safe = JSONArray()
        for (i in 0 until minOf(comps.length(), 40)) {
            val c = comps.optJSONObject(i) ?: continue
            val ctype = c.optString("type")
            if (ctype !in allowed) continue
            val node = JSONObject()
                .put("id", c.optString("id").take(64))
                .put("type", ctype)
                .put("source", c.optString("source").take(32))
            val props = c.optJSONObject("props") ?: JSONObject()
            node.put("props", scrubSecrets(props))
            val action = c.optJSONObject("action")
            if (action != null && (ctype == "ButtonBlock" || ctype == "Button")) {
                val aid = action.optString("capabilityId").ifBlank { action.optString("actionId") }
                if (aid.isNotBlank() && !aid.contains("sql", true) && !aid.contains("shell", true)) {
                    node.put(
                        "action",
                        JSONObject()
                            .put("capabilityId", aid.take(96))
                            .put("params", scrubSecrets(action.optJSONObject("params") ?: JSONObject()))
                            .put("requiresApproval", action.optBoolean("requiresApproval", true)),
                    )
                }
            }
            safe.put(node)
        }
        out.put("components", safe)
        return out
    }

    private fun scrubSecrets(obj: JSONObject): JSONObject {
        val out = JSONObject()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            if (k != "hasApiKey" && listOf("token", "password", "secret", "apikey", "api_key", "authorization", "cookie")
                    .any { k.contains(it, ignoreCase = true) }
            ) {
                continue
            }
            when (val v = obj.get(k)) {
                is JSONObject -> out.put(k, scrubSecrets(v))
                is JSONArray -> out.put(k, scrubArray(v))
                is String -> out.put(k, v.take(4000))
                else -> out.put(k, v)
            }
        }
        return out
    }

    private fun scrubArray(arr: JSONArray): JSONArray {
        val out = JSONArray()
        for (i in 0 until minOf(arr.length(), 40)) {
            when (val v = arr.get(i)) {
                is JSONObject -> out.put(scrubSecrets(v))
                is String -> out.put(v.take(400))
                else -> out.put(v)
            }
        }
        return out
    }

    private fun runModelCenter(action: String): String {
        val pair = requireServerApi()
            ?: return JSONObject()
                .put("type", "modelCenterResult")
                .put("ok", false)
                .put("code", "auth_required")
                .put("message", "需要有效服务端会话")
                .toString()
        val api = pair.first
        return try {
            val raw = when (action) {
                "listProviders" -> api.modelCenterGet("/v1/ai/center/providers")
                "listModels" -> api.modelCenterGet("/v1/ai/center/models")
                "usage" -> api.modelCenterGet("/v1/ai/center/usage")
                "route" -> api.modelCenterGet("/v1/ai/center/route")
                else -> throw IllegalArgumentException("action_not_allowed")
            }
            val sanitized = sanitizeModelCenter(raw)
            audit("ok", "modelCenter", action)
            JSONObject()
                .put("type", "modelCenterResult")
                .put("ok", true)
                .put("action", action)
                .put("data", sanitized)
                .toString()
        } catch (e: Exception) {
            audit("error", "modelCenter", e.message)
            JSONObject()
                .put("type", "modelCenterResult")
                .put("ok", false)
                .put("action", action)
                .put("code", "model_center_failed")
                .put("message", e.message ?: "模型中心不可用")
                .toString()
        }
    }

    /** Ensure no apiKey/token fields leak to Web — only hasApiKey boolean. */
    private fun sanitizeModelCenter(obj: JSONObject): JSONObject {
        val out = scrubSecrets(obj)
        // Normalize providers arrays
        fun normalizeProvider(p: JSONObject): JSONObject {
            val n = scrubSecrets(p)
            if (n.has("apiKey")) n.remove("apiKey")
            if (n.has("apiKeyEnc")) n.remove("apiKeyEnc")
            if (!n.has("hasApiKey")) {
                n.put("hasApiKey", false)
            } else {
                n.put("hasApiKey", n.optBoolean("hasApiKey", false))
            }
            return n
        }
        val system = out.optJSONObject("system")
        if (system != null) out.put("system", normalizeProvider(system))
        val providers = out.optJSONArray("providers")
        if (providers != null) {
            val arr = JSONArray()
            for (i in 0 until providers.length()) {
                val p = providers.optJSONObject(i) ?: continue
                arr.put(normalizeProvider(p))
            }
            out.put("providers", arr)
        }
        return out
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
        const val BRIDGE_VERSION = "u09-rc1"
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
            "phoneControl",
            "phoneCallSettings",
            "voiceSession",
            "openIdentity",
            "openGenerativeSandbox",
            "authSnapshot",
            "clearUiCache",
            "setExperienceFlag",
            "assistantSend",
            "chatHistory",
            "assistantStream",
            "modelCenter",
            "openConnectionSettings",
            "openModelSettings",
            "travelAtlas",
            "pickAttachment",
            "album",
            "clearAttachment",
            "audioDiag",
            "agent",
            "studio",
            "approvals",
            "automation",
            "modules",
            "personalConfig",
        )
    }
}

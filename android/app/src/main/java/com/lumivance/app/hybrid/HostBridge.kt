package com.lumivance.app.hybrid

import android.content.Context
import android.util.Log
import com.lumivance.app.data.LocalLifeStore
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.Instant

/**
 * Controlled host message router for the trusted local Web UI (P3).
 */
class HostBridge(
    private val appContext: Context,
    private val lifeStore: LocalLifeStore,
    private val pendingStore: PendingCapabilityStore,
    private val voice: VoiceSessionController,
    private val onOpenComposeLegacy: () -> Unit = {},
    private val onRequestApproval: (PendingCapabilityStore.Pending) -> Unit = {},
    private val onOpenIdentity: () -> Unit = {},
    private val onOpenGenerativeSandbox: (String?) -> Unit = {},
) {
    fun handle(raw: String): String {
        val json = runCatching { JSONObject(raw) }.getOrNull()
            ?: return error("invalid_json")
        val type = json.optString("type").trim()
        if (type.isEmpty()) return error("missing_type")
        if (type !in ALLOWED_TYPES) {
            audit("reject", type, "type_not_allowed")
            return error("type_not_allowed")
        }
        if (!HostBridgeSchema.validate(type, json)) {
            audit("reject", type, "schema_invalid")
            return error("schema_invalid")
        }
        return when (type) {
            "ping" -> {
                audit("ok", type, null)
                JSONObject()
                    .put("type", "pong")
                    .put("host", "hybrid")
                    .put("bridge", BRIDGE_VERSION)
                    .toString()
            }
            "ready" -> {
                audit("ok", type, json.optString("page").ifBlank { null })
                JSONObject().put("type", "ack").put("ok", true).put("bridge", BRIDGE_VERSION).toString()
            }
            "pageChanged" -> {
                val page = json.getString("page")
                audit("ok", type, page)
                JSONObject().put("type", "ack").put("page", page).toString()
            }
            "themeChanged" -> {
                val theme = json.getString("theme")
                audit("ok", type, theme)
                JSONObject().put("type", "ack").put("theme", theme).toString()
            }
            "requestHaptic" -> {
                audit("ok", type, json.optString("style").ifBlank { "light" })
                JSONObject().put("type", "ack").put("haptic", false).toString()
            }
            "openComposeLegacy" -> {
                audit("ok", type, null)
                onOpenComposeLegacy()
                JSONObject().put("type", "ack").put("opened", "compose_legacy").toString()
            }
            "queryProjection" -> {
                val resource = json.getString("resource")
                audit("ok", type, resource)
                when (resource) {
                    "today" -> LifeProjection.today(lifeStore).toString()
                    else -> error("resource_not_allowed")
                }
            }
            "capabilityIntent" -> handleCapabilityIntent(json)
            "voiceSession" -> {
                val action = json.getString("action")
                audit("ok", type, action)
                voice.handle(action).toString()
            }
            "openIdentity" -> {
                audit("ok", type, null)
                onOpenIdentity()
                JSONObject().put("type", "ack").put("opened", "identity_gate").toString()
            }
            "openGenerativeSandbox" -> {
                val plan = json.optJSONObject("plan")
                audit("ok", type, plan?.optString("planId")?.ifBlank { null })
                onOpenGenerativeSandbox(plan?.toString())
                JSONObject().put("type", "ack").put("opened", "generative_sandbox").toString()
            }
            else -> error("type_not_allowed")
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
        const val BRIDGE_VERSION = "3"
        const val CHANNEL_NAME = "LumivanceHost"
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val ORIGIN = "https://$ASSET_HOST"
        const val ENTRY_URL = "https://$ASSET_HOST/assets/visualparity/index.html"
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
        )
    }
}

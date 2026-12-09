package com.lumivance.app.hybrid

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.Instant

/**
 * Controlled host message router for the trusted local Web UI.
 *
 * - Whitelist types only
 * - JSON shape checks (lightweight schema)
 * - Append-only local audit (no secrets)
 * - Never returns tokens, paths, DB rows, or shell output
 */
class HostBridge(
    private val appContext: Context,
    private val onOpenComposeLegacy: () -> Unit = {},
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
                // v1: acknowledge without guaranteeing hardware haptic
                JSONObject().put("type", "ack").put("haptic", false).toString()
            }
            "openComposeLegacy" -> {
                audit("ok", type, null)
                onOpenComposeLegacy()
                JSONObject().put("type", "ack").put("opened", "compose_legacy").toString()
            }
            "capabilityIntent" -> {
                val capabilityId = json.getString("capabilityId")
                val requiresApproval = json.optBoolean("requiresApproval", true)
                audit(
                    "intent",
                    type,
                    "capabilityId=$capabilityId;requiresApproval=$requiresApproval",
                )
                // P1: never auto-execute. Native approval + execution lands in P2+.
                JSONObject()
                    .put("type", "capabilityResult")
                    .put("capabilityId", capabilityId)
                    .put("status", "needs_approval")
                    .put("executed", false)
                    .put("message", "v1 bridge records intent only; native approval required")
                    .toString()
            }
            else -> error("type_not_allowed")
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
            val file = File(appContext.filesDir, AUDIT_FILE)
            file.appendText(line + "\n")
            // Keep file bounded (~200KB)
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
        const val BRIDGE_VERSION = "1"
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
            "capabilityIntent",
        )
    }
}

package com.lumivance.app.hybrid

import org.json.JSONArray
import org.json.JSONObject

/** Pure schema checks for [HostBridge] (unit-testable without Android runtime). */
object HostBridgeSchema {
    private val PAGE_ID = Regex("^[a-z][a-z0-9_-]{0,63}$")
    private val CAPABILITY_ID = Regex("^[a-z][a-z0-9_.-]{0,95}$")
    private val FORBIDDEN_PARAM_KEYS = listOf(
        "token", "password", "secret", "apikey", "api_key", "authorization", "cookie",
    )
    private val VOICE_ACTIONS = setOf("start", "stop", "pause", "resume", "toggle", "query", "finish")
    private val AUDIO_DIAG_ACTIONS = setOf(
        "query", "snapshot", "startCapture", "stopCapture",
        "startAsr", "stopAsr", "speak", "stopTts", "release",
    )
    private val SANDBOX_COMPONENT_TYPES = setOf("title", "text", "list", "note")
    private val PROJECTION_RESOURCES = setOf(
        "today", "life", "memory", "me", "experience",
        "agent", "approvals", "studio", "automation",
    )
    private val MODEL_CENTER_ACTIONS = setOf("listProviders", "listModels", "usage", "route")
    private val AGENT_ACTIONS = setOf(
        "policy", "list", "get", "plan", "createFromGoal", "morningBrief",
        "create", "tick", "pause", "resume", "cancel", "events",
    )
    private val STUDIO_ACTIONS = setOf(
        "policy", "proposeAi", "propose", "list", "get", "installTest",
        "publish", "reject", "rollback",
    )
    private val APPROVAL_ACTIONS = setOf("list", "get", "issue", "deny", "revoke", "execute")
    private val AUTOMATION_ACTIONS = setOf(
        "policy", "seed", "list", "run", "pause", "resume", "delete", "poll", "runs",
    )
    private val MODULES_ACTIONS = setOf(
        "list", "records", "createRecord", "updateRecord", "deleteRecord", "upgradePreview", "upgradeConfirm", "uninstall",
    )
    private val PERSONAL_CONFIG_ACTIONS = setOf(
        "policy", "get", "saveDraft", "cancelDraft", "apply", "reset", "preset",
        "history", "restore", "themes", "saveTheme", "applyTheme", "deleteTheme",
        "exportPack", "importPack", "recover", "diff", "design",
    )

    fun validate(type: String, json: JSONObject): Boolean {
        if (type !in HostBridge.ALLOWED_TYPES) return false
        return when (type) {
            "openConnectionSettings", "openModelSettings" -> json.length() == 1
            "ping", "ready", "openComposeLegacy", "openIdentity", "authSnapshot", "clearUiCache" -> true
            "pageChanged" -> {
                val page = json.optString("page")
                page.isNotBlank() && page.length <= 64 && PAGE_ID.matches(page)
            }
            "themeChanged" -> json.optString("theme") in setOf("light", "dark", "contrast", "system")
            "requestHaptic" -> {
                val style = json.optString("style", "light")
                style in setOf("light", "medium", "heavy")
            }
            "travelAtlas" -> when (json.optString("action")) {
                "list", "pick", "pickFile" -> json.length() == 2
                "pin" -> json.length()==3 && json.opt("value") is Boolean
                "quality" -> json.length()==3 && json.optString("value") in setOf("Ultra","High","Balanced","Eco","Static")
                "delete","memory" -> json.length()==3 && com.lumivance.app.data.LocalAlbumStore.isValidId(json.optString("id"))
                "save" -> json.length()<=10 && com.lumivance.app.data.LocalAlbumStore.isValidId(json.optString("id")) &&
                    json.toString().length<=2048 && json.keys().asSequence().all { it in setOf("type","action","id","latitude","longitude","regionId","placeId","title","capturedAt") }
                else -> false
            }
            "queryProjection" -> json.optString("resource") in PROJECTION_RESOURCES
            "capabilityIntent" -> {
                val id = json.optString("capabilityId")
                if (id.isBlank() || id.length > 96 || !CAPABILITY_ID.matches(id)) return false
                if (!CapabilityCatalog.isAllowed(id)) return false
                if (json.has("params") && json.opt("params") !is JSONObject) return false
                val params = json.optJSONObject("params") ?: JSONObject()
                val keys = params.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    if (FORBIDDEN_PARAM_KEYS.any { k.contains(it, ignoreCase = true) }) {
                        return false
                    }
                }
                CapabilityCatalog.validateParams(id, params)
            }
            "voiceSession" -> json.optString("action") in VOICE_ACTIONS
            "phoneCallSettings" -> when (json.optString("action")) {
                // Only the dial-without-confirmation boolean crosses the
                // bridge; numbers/contacts never do.
                "get" -> json.length() == 2
                "set" -> json.length() == 3 && json.opt("enabled") is Boolean
                else -> false
            }
            "phoneControl" -> {
                val action = json.optString("action")
                action in setOf(
                    "status", "start", "stop", "pause", "resume",
                    "openSettings", "audit", "clearAudit",
                ) && (!json.has("task") || json.optString("task").length <= 200) &&
                    (action != "start" || json.optString("task").trim().isNotEmpty())
            }
            "openGenerativeSandbox" -> {
                if (!json.has("plan")) return true
                val plan = json.optJSONObject("plan") ?: return false
                validateSandboxPlan(plan)
            }
            "setExperienceFlag" -> {
                json.optString("key") in setOf("reduceMotion", "highContrast", "lowPowerVisuals") &&
                    json.has("value")
            }
            "chatHistory" -> when (json.optString("action")) {
                "list", "new" -> json.length() == 2
                "open" -> json.length() == 3 && runCatching {
                    java.util.UUID.fromString(json.getString("id")).toString() == json.getString("id")
                }.getOrDefault(false)
                else -> false
            }
            "assistantSend" -> {
                val text = json.optString("text").trim()
                text.isNotEmpty() && text.length <= 4000
            }
            "assistantStream" -> {
                val action = json.optString("action").ifBlank { "send" }
                when (action) {
                    "cancel" -> true
                    "send" -> {
                        val text = json.optString("text").trim()
                        text.isNotEmpty() && text.length <= 4000
                    }
                    else -> false
                }
            }
            "modelCenter" -> json.optString("action") in MODEL_CENTER_ACTIONS
            "pickAttachment" -> {
                val mime = json.optString("mime", "image/*")
                mime.length <= 80
            }
            "clearAttachment" -> true
            "album" -> when (json.optString("action")) {
                "pick" -> json.length() <= 3
                "delete" -> runCatching {
                    java.util.UUID.fromString(json.getString("id")).toString() == json.getString("id")
                }.getOrDefault(false)
                else -> false
            }
            "audioDiag" -> {
                val action = json.optString("action", "query")
                action in AUDIO_DIAG_ACTIONS &&
                    (!json.has("text") || json.optString("text").length <= 400)
            }
            "agent" -> {
                val action = json.optString("action")
                action in AGENT_ACTIONS &&
                    (!json.has("goal") || json.optString("goal").length <= 500) &&
                    (!json.has("title") || json.optString("title").length <= 80) &&
                    (!json.has("runId") || json.optString("runId").length <= 64) &&
                    (!json.has("approvalToken") || json.optString("approvalToken").length <= 200)
            }
            "studio" -> {
                val action = json.optString("action")
                action in STUDIO_ACTIONS &&
                    (!json.has("requirement") || json.optString("requirement").length <= 2000) &&
                    (!json.has("candidateId") || json.optString("candidateId").length <= 64) &&
                    (!json.has("moduleId") || json.optString("moduleId").length <= 96) &&
                    (!json.has("approvalToken") || json.optString("approvalToken").length <= 200)
            }
            "approvals" -> {
                val action = json.optString("action")
                action in APPROVAL_ACTIONS &&
                    (!json.has("capabilityId") || CAPABILITY_ID.matches(json.optString("capabilityId"))) &&
                    (!json.has("approvalId") || json.optString("approvalId").length <= 64) &&
                    (!json.has("approvalToken") || json.optString("approvalToken").length <= 200) &&
                    (!json.has("params") || json.opt("params") is JSONObject)
            }
            "automation" -> {
                val action = json.optString("action")
                action in AUTOMATION_ACTIONS &&
                    (!json.has("id") || json.optString("id").length <= 64) &&
                    (!json.has("approvalToken") || json.optString("approvalToken").length <= 200)
            }
            "modules" -> {
                val action = json.optString("action")
                action in MODULES_ACTIONS &&
                    (!json.has("moduleId") || json.optString("moduleId").length <= 96) &&
                    (!json.has("recordId") || json.optString("recordId").length <= 64) &&
                    (!json.has("manifest") || json.opt("manifest") is JSONObject) &&
                    (!json.has("values") || json.opt("values") is JSONObject)
            }
            "personalConfig" -> {
                val action = json.optString("action")
                action in PERSONAL_CONFIG_ACTIONS &&
                    (!json.has("requirement") || json.optString("requirement").length <= 2000) &&
                    (!json.has("name") || json.optString("name").length <= 80) &&
                    (!json.has("presetId") || json.optString("presetId").length <= 40) &&
                    (!json.has("themeId") || json.optString("themeId").length <= 64) &&
                    (!json.has("snapshotId") || json.optString("snapshotId").length <= 64) &&
                    (!json.has("patch") || json.opt("patch") is JSONObject) &&
                    (!json.has("pack") || json.opt("pack") is JSONObject)
            }
            else -> false
        }
    }

    fun validateSandboxPlan(plan: JSONObject): Boolean {
        val ver = plan.optString("schemaVersion")
        if (ver.isBlank() || ver.length > 32) return false
        if (plan.has("planId")) {
            val id = plan.optString("planId")
            if (id.length > 64) return false
        }
        val components = plan.opt("components")
        if (components !is JSONArray) return false
        if (components.length() > 40) return false
        for (i in 0 until components.length()) {
            val c = components.optJSONObject(i) ?: return false
            val ctype = c.optString("type")
            if (ctype !in SANDBOX_COMPONENT_TYPES) return false
            if (c.has("action")) return false
            if (c.has("capabilityId")) return false
            val props = c.optJSONObject("props") ?: JSONObject()
            val keys = props.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                if (FORBIDDEN_PARAM_KEYS.any { k.contains(it, ignoreCase = true) }) return false
            }
            when (ctype) {
                "title", "text", "note" -> {
                    val text = props.optString("text")
                    if (text.length > 500) return false
                }
                "list" -> {
                    val items = props.opt("items")
                    if (items !is JSONArray || items.length() > 30) return false
                    for (j in 0 until items.length()) {
                        if (items.optString(j).length > 200) return false
                    }
                }
            }
        }
        return true
    }
}

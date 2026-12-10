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
    private val VOICE_ACTIONS = setOf("start", "stop", "pause", "resume", "toggle", "query")
    private val AUDIO_DIAG_ACTIONS = setOf(
        "query", "snapshot", "startCapture", "stopCapture",
        "startAsr", "stopAsr", "speak", "stopTts", "release",
    )
    private val SANDBOX_COMPONENT_TYPES = setOf("title", "text", "list", "note")
    private val PROJECTION_RESOURCES = setOf("today", "life", "memory", "me", "experience")
    private val MODEL_CENTER_ACTIONS = setOf("listProviders", "listModels", "usage", "route")

    fun validate(type: String, json: JSONObject): Boolean {
        if (type !in HostBridge.ALLOWED_TYPES) return false
        return when (type) {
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
            "openGenerativeSandbox" -> {
                if (!json.has("plan")) return true
                val plan = json.optJSONObject("plan") ?: return false
                validateSandboxPlan(plan)
            }
            "setExperienceFlag" -> {
                json.optString("key") in setOf("reduceMotion", "highContrast", "lowPowerVisuals") &&
                    json.has("value")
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
            "audioDiag" -> {
                val action = json.optString("action", "query")
                action in AUDIO_DIAG_ACTIONS &&
                    (!json.has("text") || json.optString("text").length <= 400)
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

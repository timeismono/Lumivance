package com.lumivance.app.hybrid

import org.json.JSONObject

/** Pure schema checks for [HostBridge] (unit-testable without Android runtime). */
object HostBridgeSchema {
    private val PAGE_ID = Regex("^[a-z][a-z0-9_-]{0,63}$")
    private val CAPABILITY_ID = Regex("^[a-z][a-z0-9_.-]{0,95}$")
    private val FORBIDDEN_PARAM_KEYS = listOf(
        "token", "password", "secret", "apikey", "api_key", "authorization", "cookie",
    )

    fun validate(type: String, json: JSONObject): Boolean {
        if (type !in HostBridge.ALLOWED_TYPES) return false
        return when (type) {
            "ping", "ready", "openComposeLegacy" -> true
            "pageChanged" -> {
                val page = json.optString("page")
                page.isNotBlank() && page.length <= 64 && PAGE_ID.matches(page)
            }
            "themeChanged" -> json.optString("theme") in setOf("light", "dark", "contrast", "system")
            "requestHaptic" -> {
                val style = json.optString("style", "light")
                style in setOf("light", "medium", "heavy")
            }
            "queryProjection" -> json.optString("resource") in setOf("today")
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
            else -> false
        }
    }
}

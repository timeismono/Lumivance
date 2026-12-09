package com.lumivance.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** Long-term memory — default OFF (PD-05). */
class LocalMemoryStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.memory", Context.MODE_PRIVATE)

    data class Memory(
        val id: String,
        val content: String,
        val purpose: String,
        val status: String,
    )

    fun isEnabled(): Boolean = prefs.getBoolean(KEY_ENABLED, false)

    fun setEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_ENABLED, enabled).apply()
    }

    fun list(includeRevoked: Boolean = false): List<Memory> {
        val arr = JSONArray(prefs.getString(KEY_ITEMS, "[]"))
        return (0 until arr.length()).mapNotNull { i ->
            val o = arr.getJSONObject(i)
            val status = o.optString("status", "confirmed")
            if (!includeRevoked && status == "revoked") null
            else Memory(
                id = o.getString("id"),
                content = o.getString("content"),
                purpose = o.optString("purpose", "general"),
                status = status,
            )
        }
    }

    fun create(content: String, purpose: String = "general"): Memory? {
        if (!isEnabled()) return null
        val row = Memory(UUID.randomUUID().toString(), content.trim(), purpose.trim(), "confirmed")
        val existing = rawItems()
        val merged = mutableListOf(toJson(row))
        for (i in 0 until existing.length()) {
            merged.add(existing.getJSONObject(i))
        }
        save(merged)
        return row
    }

    fun correct(id: String, content: String): Boolean {
        val items = rawItems()
        var found = false
        val next = JSONArray()
        for (i in 0 until items.length()) {
            val o = items.getJSONObject(i)
            if (o.getString("id") == id && o.optString("status") != "revoked") {
                o.put("content", content.trim())
                found = true
            }
            next.put(o)
        }
        if (found) prefs.edit().putString(KEY_ITEMS, next.toString()).apply()
        return found
    }

    fun revoke(id: String): Boolean {
        val items = rawItems()
        var found = false
        val next = JSONArray()
        for (i in 0 until items.length()) {
            val o = items.getJSONObject(i)
            if (o.getString("id") == id) {
                o.put("status", "revoked")
                found = true
            }
            next.put(o)
        }
        if (found) prefs.edit().putString(KEY_ITEMS, next.toString()).apply()
        return found
    }

    fun search(query: String): List<Memory> {
        val q = query.trim().lowercase()
        return list().filter {
            q.isBlank() ||
                it.content.lowercase().contains(q) ||
                it.purpose.lowercase().contains(q)
        }
    }

    private fun rawItems(): JSONArray = JSONArray(prefs.getString(KEY_ITEMS, "[]"))

    private fun toJson(m: Memory): JSONObject =
        JSONObject()
            .put("id", m.id)
            .put("content", m.content)
            .put("purpose", m.purpose)
            .put("status", m.status)

    private fun save(items: List<JSONObject>) {
        val arr = JSONArray()
        items.forEach { arr.put(it) }
        prefs.edit().putString(KEY_ITEMS, arr.toString()).apply()
    }

    companion object {
        private const val KEY_ENABLED = "enabled"
        private const val KEY_ITEMS = "items"
    }
}

package com.lumivance.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Local registry of declarative personal modules (no code exec). */
class LocalModulesStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.modules", Context.MODE_PRIVATE)

    data class Installed(
        val id: String,
        val displayName: String,
        val status: String,
    )

    fun list(): List<Installed> {
        val arr = JSONArray(prefs.getString(KEY, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Installed(o.getString("id"), o.getString("displayName"), o.optString("status", "active"))
        }
    }

    fun installFishingLogDemo() {
        if (list().any { it.id == "personal.fishing_log" }) return
        val arr = JSONArray(prefs.getString(KEY, "[]"))
        arr.put(
            JSONObject()
                .put("id", "personal.fishing_log")
                .put("displayName", "钓鱼日志")
                .put("status", "active"),
        )
        prefs.edit().putString(KEY, arr.toString()).apply()
    }

    fun setStatus(id: String, status: String) {
        val arr = JSONArray(prefs.getString(KEY, "[]"))
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            if (o.getString("id") == id) o.put("status", status)
        }
        prefs.edit().putString(KEY, arr.toString()).apply()
    }

    fun uninstall(id: String) {
        val arr = JSONArray(prefs.getString(KEY, "[]"))
        val next = JSONArray()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            if (o.getString("id") != id) next.put(o)
        }
        prefs.edit().putString(KEY, next.toString()).apply()
    }

    companion object {
        private const val KEY = "installed"
    }
}

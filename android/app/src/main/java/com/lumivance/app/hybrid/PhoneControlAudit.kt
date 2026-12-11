package com.lumivance.app.hybrid

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.Instant

/**
 * On-device audit log for phone control: every proposed/executed/blocked
 * step is recorded locally so the user can review exactly what Lumi did.
 * Never uploaded; user can view and clear it from the control page.
 */
class PhoneControlAudit(context: Context) {
    private val file = File(context.filesDir, FILE_NAME)

    @Synchronized
    fun record(action: String, detail: String, result: String) {
        runCatching {
            val line = JSONObject()
                .put("ts", Instant.now().toString())
                .put("action", action)
                .put("detail", PhoneControlGuard.redact(detail).take(300))
                .put("result", result)
                .toString()
            file.appendText(line + "\n")
            if (file.length() > 300_000) {
                val keep = file.readLines().takeLast(500)
                file.writeText(keep.joinToString("\n", postfix = "\n"))
            }
        }
    }

    @Synchronized
    fun recent(limit: Int = 50): JSONArray {
        val arr = JSONArray()
        if (!file.exists()) return arr
        runCatching {
            file.readLines().takeLast(limit).reversed().forEach { line ->
                runCatching { arr.put(JSONObject(line)) }
            }
        }
        return arr
    }

    @Synchronized
    fun clear() {
        runCatching { if (file.exists()) file.delete() }
    }

    companion object {
        private const val FILE_NAME = "phone-control-audit.jsonl"
    }
}

/** App-level pause switch for phone control (separate from system toggle). */
object PhoneControlPrefs {
    private const val PREFS = "lumivance.phone.control"
    private const val KEY_PAUSED = "paused"

    fun isPaused(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getBoolean(KEY_PAUSED, false)

    fun setPaused(context: Context, paused: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putBoolean(KEY_PAUSED, paused).apply()
    }
}

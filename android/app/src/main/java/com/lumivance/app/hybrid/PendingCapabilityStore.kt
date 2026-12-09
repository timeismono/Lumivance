package com.lumivance.app.hybrid

import android.content.Context
import org.json.JSONObject
import java.util.UUID

class PendingCapabilityStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.hybrid.pending", Context.MODE_PRIVATE)

    data class Pending(
        val requestId: String,
        val capabilityId: String,
        val paramsJson: String,
        val summary: String,
        val createdAt: String,
    )

    fun enqueue(capabilityId: String, params: JSONObject): Pending {
        val id = UUID.randomUUID().toString()
        val pending = Pending(
            requestId = id,
            capabilityId = capabilityId,
            paramsJson = params.toString(),
            summary = CapabilityCatalog.summary(capabilityId, params),
            createdAt = java.time.Instant.now().toString(),
        )
        prefs.edit()
            .putString(id, JSONObject()
                .put("requestId", pending.requestId)
                .put("capabilityId", pending.capabilityId)
                .put("paramsJson", pending.paramsJson)
                .put("summary", pending.summary)
                .put("createdAt", pending.createdAt)
                .toString())
            .apply()
        return pending
    }

    fun get(requestId: String): Pending? {
        val raw = prefs.getString(requestId, null) ?: return null
        val o = JSONObject(raw)
        return Pending(
            requestId = o.getString("requestId"),
            capabilityId = o.getString("capabilityId"),
            paramsJson = o.getString("paramsJson"),
            summary = o.getString("summary"),
            createdAt = o.getString("createdAt"),
        )
    }

    fun remove(requestId: String) {
        prefs.edit().remove(requestId).apply()
    }
}

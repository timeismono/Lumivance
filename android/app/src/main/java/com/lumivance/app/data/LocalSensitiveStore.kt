package com.lumivance.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * Local-first finance/health store.
 * Sync/upload off by default; deletes require explicit UI confirmation.
 */
class LocalSensitiveStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.sensitive", Context.MODE_PRIVATE)

    data class Expense(
        val id: String,
        val amountCents: Int,
        val category: String,
        val note: String?,
        val spentAt: String,
    )

    data class HealthMetric(
        val id: String,
        val kind: String,
        val value: Double?,
        val note: String?,
        val recordedAt: String,
    )

    fun listExpenses(): List<Expense> {
        val arr = JSONArray(prefs.getString(KEY_EXPENSES, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Expense(
                id = o.getString("id"),
                amountCents = o.getInt("amountCents"),
                category = o.getString("category"),
                note = o.optString("note").ifBlank { null },
                spentAt = o.getString("spentAt"),
            )
        }
    }

    fun addExpense(amountYuan: Double, category: String, note: String? = null): Expense {
        val now = java.time.Instant.now().toString()
        val row = Expense(
            id = UUID.randomUUID().toString(),
            amountCents = Math.round(amountYuan * 100).toInt(),
            category = category.trim(),
            note = note,
            spentAt = now,
        )
        saveExpenses(listOf(row) + listExpenses())
        return row
    }

    fun deleteExpense(id: String): Boolean {
        val next = listExpenses().filterNot { it.id == id }
        if (next.size == listExpenses().size) return false
        saveExpenses(next)
        return true
    }

    fun listHealth(): List<HealthMetric> {
        val arr = JSONArray(prefs.getString(KEY_HEALTH, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            HealthMetric(
                id = o.getString("id"),
                kind = o.getString("kind"),
                value = if (o.has("value") && !o.isNull("value")) o.getDouble("value") else null,
                note = o.optString("note").ifBlank { null },
                recordedAt = o.getString("recordedAt"),
            )
        }
    }

    fun addHealth(kind: String, value: Double?, note: String? = null): HealthMetric {
        val now = java.time.Instant.now().toString()
        val row = HealthMetric(
            id = UUID.randomUUID().toString(),
            kind = kind,
            value = value,
            note = note,
            recordedAt = now,
        )
        saveHealth(listOf(row) + listHealth())
        return row
    }

    fun deleteHealth(id: String): Boolean {
        val next = listHealth().filterNot { it.id == id }
        if (next.size == listHealth().size) return false
        saveHealth(next)
        return true
    }

    private fun saveExpenses(items: List<Expense>) {
        val arr = JSONArray()
        items.forEach {
            arr.put(
                JSONObject()
                    .put("id", it.id)
                    .put("amountCents", it.amountCents)
                    .put("category", it.category)
                    .put("note", it.note)
                    .put("spentAt", it.spentAt),
            )
        }
        prefs.edit().putString(KEY_EXPENSES, arr.toString()).apply()
    }

    private fun saveHealth(items: List<HealthMetric>) {
        val arr = JSONArray()
        items.forEach {
            arr.put(
                JSONObject()
                    .put("id", it.id)
                    .put("kind", it.kind)
                    .put("value", it.value)
                    .put("note", it.note)
                    .put("recordedAt", it.recordedAt),
            )
        }
        prefs.edit().putString(KEY_HEALTH, arr.toString()).apply()
    }

    companion object {
        private const val KEY_EXPENSES = "expenses"
        private const val KEY_HEALTH = "health"
    }
}

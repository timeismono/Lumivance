package com.lumivance.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.util.UUID

/**
 * Local-first life data (todos / schedules).
 * SharedPreferences JSON interim — Room deferred until SDK available (P15 PARTIAL note).
 */
class LocalLifeStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.life", Context.MODE_PRIVATE)

    data class Todo(
        val id: String,
        val title: String,
        val done: Boolean,
        val dueDate: String?,
        val createdAt: String,
        val updatedAt: String,
    )

    data class Schedule(
        val id: String,
        val title: String,
        val startAt: String,
        val endAt: String?,
        val note: String?,
        val createdAt: String,
        val updatedAt: String,
    )

    fun listTodos(): List<Todo> {
        val arr = JSONArray(prefs.getString(KEY_TODOS, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Todo(
                id = o.getString("id"),
                title = o.getString("title"),
                done = o.optBoolean("done", false),
                dueDate = o.optString("dueDate").ifBlank { null },
                createdAt = o.getString("createdAt"),
                updatedAt = o.getString("updatedAt"),
            )
        }.sortedByDescending { it.updatedAt }
    }

    fun createTodo(title: String, dueDate: String? = null): Todo {
        val now = nowIso()
        val todo = Todo(
            id = UUID.randomUUID().toString(),
            title = title.trim(),
            done = false,
            dueDate = dueDate,
            createdAt = now,
            updatedAt = now,
        )
        saveTodos(listOf(todo) + listTodos())
        return todo
    }

    fun updateTodo(id: String, title: String? = null, done: Boolean? = null): Todo? {
        val list = listTodos().toMutableList()
        val idx = list.indexOfFirst { it.id == id }
        if (idx < 0) return null
        val cur = list[idx]
        val next = cur.copy(
            title = title?.trim() ?: cur.title,
            done = done ?: cur.done,
            updatedAt = nowIso(),
        )
        list[idx] = next
        saveTodos(list)
        return next
    }

    fun deleteTodo(id: String): Boolean {
        val list = listTodos()
        val next = list.filterNot { it.id == id }
        if (next.size == list.size) return false
        saveTodos(next)
        return true
    }

    fun listSchedules(): List<Schedule> {
        val arr = JSONArray(prefs.getString(KEY_SCHEDULES, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Schedule(
                id = o.getString("id"),
                title = o.getString("title"),
                startAt = o.getString("startAt"),
                endAt = o.optString("endAt").ifBlank { null },
                note = o.optString("note").ifBlank { null },
                createdAt = o.getString("createdAt"),
                updatedAt = o.getString("updatedAt"),
            )
        }.sortedBy { it.startAt }
    }

    fun createSchedule(
        title: String,
        startAt: String,
        endAt: String? = null,
        note: String? = null,
    ): Schedule {
        val now = nowIso()
        val row = Schedule(
            id = UUID.randomUUID().toString(),
            title = title.trim(),
            startAt = startAt,
            endAt = endAt,
            note = note,
            createdAt = now,
            updatedAt = now,
        )
        saveSchedules(listOf(row) + listSchedules())
        return row
    }

    fun deleteSchedule(id: String): Boolean {
        val list = listSchedules()
        val next = list.filterNot { it.id == id }
        if (next.size == list.size) return false
        saveSchedules(next)
        return true
    }

    fun todayTodos(dayKey: String = LocalLifeDates.today()): List<Todo> =
        listTodos().filter { t ->
            when {
                t.dueDate == null -> !t.done
                t.dueDate.take(10) == dayKey -> true
                !t.done && t.dueDate.take(10) <= dayKey -> true
                else -> false
            }
        }

    fun todaySchedules(dayKey: String = LocalLifeDates.today()): List<Schedule> =
        listSchedules().filter { LocalLifeDates.scheduleDay(it.startAt) == dayKey }

    fun isModuleHidden(moduleId: String): Boolean =
        prefs.getStringSet(KEY_HIDDEN_MODULES, emptySet())?.contains(moduleId) == true

    fun setModuleHidden(moduleId: String, hidden: Boolean) {
        val set = prefs.getStringSet(KEY_HIDDEN_MODULES, emptySet())?.toMutableSet() ?: mutableSetOf()
        if (hidden) set.add(moduleId) else set.remove(moduleId)
        prefs.edit().putStringSet(KEY_HIDDEN_MODULES, set).apply()
    }

    private fun saveTodos(items: List<Todo>) {
        val arr = JSONArray()
        items.forEach { t ->
            arr.put(
                JSONObject()
                    .put("id", t.id)
                    .put("title", t.title)
                    .put("done", t.done)
                    .put("dueDate", t.dueDate)
                    .put("createdAt", t.createdAt)
                    .put("updatedAt", t.updatedAt),
            )
        }
        prefs.edit().putString(KEY_TODOS, arr.toString()).apply()
    }

    private fun saveSchedules(items: List<Schedule>) {
        val arr = JSONArray()
        items.forEach { s ->
            arr.put(
                JSONObject()
                    .put("id", s.id)
                    .put("title", s.title)
                    .put("startAt", s.startAt)
                    .put("endAt", s.endAt)
                    .put("note", s.note)
                    .put("createdAt", s.createdAt)
                    .put("updatedAt", s.updatedAt),
            )
        }
        prefs.edit().putString(KEY_SCHEDULES, arr.toString()).apply()
    }

    private fun nowIso(): String = java.time.Instant.now().toString()

    companion object {
        private const val KEY_TODOS = "todos"
        private const val KEY_SCHEDULES = "schedules"
        private const val KEY_HIDDEN_MODULES = "hiddenModules"
    }
}

/** Calendar dates follow the device time zone. Todo due dates are stored as
 * calendar dates, while schedule start times are instants. */
internal object LocalLifeDates {
    fun today(now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): String =
        now.atZone(zone).toLocalDate().toString()

    fun scheduleDay(startAt: String, zone: ZoneId = ZoneId.systemDefault()): String =
        runCatching { Instant.parse(startAt).atZone(zone).toLocalDate().toString() }
            // Preserve visibility of older date-like records that lack a zone.
            .getOrElse { startAt.take(10) }
}

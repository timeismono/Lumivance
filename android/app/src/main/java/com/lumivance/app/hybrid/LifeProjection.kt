package com.lumivance.app.hybrid

import com.lumivance.app.data.LocalLifeStore
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

object LifeProjection {
    private const val MAX_ITEMS = 40

    fun today(lifeStore: LocalLifeStore): JSONObject {
        val zone = ZoneId.systemDefault()
        val dayKey = Instant.now().atZone(zone).toLocalDate().toString()
        val timeFmt = DateTimeFormatter.ofPattern("HH:mm").withZone(zone)
        val todos = JSONArray()
        lifeStore.todayTodos(dayKey).take(MAX_ITEMS).forEach { t ->
            todos.put(
                JSONObject()
                    .put("id", t.id)
                    .put("title", t.title)
                    .put("done", t.done)
                    .put("dueDate", t.dueDate),
            )
        }
        val schedules = JSONArray()
        lifeStore.todaySchedules(dayKey).take(MAX_ITEMS).forEach { s ->
            val time = runCatching { timeFmt.format(Instant.parse(s.startAt)) }.getOrNull()
            schedules.put(
                JSONObject()
                    .put("id", s.id)
                    .put("title", s.title)
                    .put("startAt", s.startAt)
                    .put("time", time),
            )
        }
        return JSONObject()
            .put("type", "projection")
            .put("resource", "today")
            .put("dayKey", dayKey)
            .put("todos", todos)
            .put("schedules", schedules)
            .put("source", "LocalLifeStore")
    }
}

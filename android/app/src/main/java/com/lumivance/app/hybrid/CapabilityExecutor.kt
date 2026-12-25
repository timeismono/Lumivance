package com.lumivance.app.hybrid

import com.lumivance.app.data.LocalLifeStore
import com.lumivance.app.data.LocalPersonalStore
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId

class CapabilityExecutor(
    private val lifeStore: LocalLifeStore,
    private val personalStore: LocalPersonalStore? = null,
) {
    data class Result(
        val ok: Boolean,
        val message: String,
        val entityId: String? = null,
    )

    fun execute(capabilityId: String, params: JSONObject): Result {
        if (!CapabilityCatalog.isAllowed(capabilityId)) {
            return Result(false, "capability_not_allowed")
        }
        if (!CapabilityCatalog.validateParams(capabilityId, params)) {
            return Result(false, "params_invalid")
        }
        return when (CapabilityId.from(capabilityId)) {
            CapabilityId.TodoCreate -> {
                val day = Instant.now().atZone(ZoneId.systemDefault()).toLocalDate().toString()
                val due = params.optString("dueDate").ifBlank { "${day}T12:00:00.000Z" }
                val todo = lifeStore.createTodo(params.getString("title").trim(), dueDate = due)
                Result(true, "created", todo.id)
            }
            CapabilityId.TodoUpdate -> {
                val id = params.optString("todoId").ifBlank { params.getString("id") }
                val updated = lifeStore.updateTodo(
                    id = id,
                    title = params.optString("title").ifBlank { null },
                    done = if (params.has("done")) params.getBoolean("done") else null,
                )
                if (updated == null) Result(false, "not_found") else Result(true, "updated", updated.id)
            }
            CapabilityId.TodoDelete -> {
                val ok = lifeStore.deleteTodo(params.getString("id"))
                if (ok) Result(true, "deleted") else Result(false, "not_found")
            }
            CapabilityId.ScheduleCreate -> {
                val start = params.optString("startAt").ifBlank {
                    Instant.now().atZone(ZoneId.systemDefault())
                        .withHour(10).withMinute(0).withSecond(0).toInstant().toString()
                }
                val row = lifeStore.createSchedule(params.getString("title").trim(), startAt = start)
                Result(true, "created", row.id)
            }
            CapabilityId.ScheduleDelete -> {
                val ok = lifeStore.deleteSchedule(params.getString("id"))
                if (ok) Result(true, "deleted") else Result(false, "not_found")
            }
            CapabilityId.DiaryCreate -> {
                val store = personalStore
                    ?: return Result(false, "personal_store_unavailable")
                val row = store.addDiary(
                    params.getString("title").trim(),
                    params.getString("body").trim(),
                )
                Result(true, "created", row.id)
            }
            CapabilityId.DiaryUpdate -> {
                val store = personalStore
                    ?: return Result(false, "personal_store_unavailable")
                val row = store.updateDiary(
                    params.getString("id"),
                    params.getString("title").trim(),
                    params.getString("body").trim(),
                )
                if (row == null) Result(false, "not_found") else Result(true, "updated", row.id)
            }
            CapabilityId.DiaryDelete -> {
                val store = personalStore
                    ?: return Result(false, "personal_store_unavailable")
                if (store.deleteDiary(params.getString("id"))) Result(true, "deleted")
                else Result(false, "not_found")
            }
            CapabilityId.PlanSave -> {
                val day = Instant.now().atZone(ZoneId.systemDefault()).toLocalDate().toString()
                val todo = lifeStore.createTodo(
                    params.getString("title").trim(),
                    dueDate = "${day}T12:00:00.000Z",
                )
                Result(true, "created", todo.id)
            }
            CapabilityId.TodoQuery,
            CapabilityId.ScheduleQuery,
            CapabilityId.LifeRecordsQuery,
            CapabilityId.StatsQuery,
            CapabilityId.MemoryQuery,
            CapabilityId.ModuleQuery,
            CapabilityId.ModuleRecordCreate,
            CapabilityId.ModulePublish,
            -> Result(false, "use_server_gateway")
            // Dialling needs Activity + runtime permissions; HybridActivity
            // executes phone.call itself after approval. Never dial here.
            CapabilityId.PhoneCall -> Result(false, "use_activity_dialer")
            null -> Result(false, "capability_not_allowed")
        }
    }
}

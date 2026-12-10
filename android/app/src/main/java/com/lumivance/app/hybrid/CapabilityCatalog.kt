package com.lumivance.app.hybrid

import org.json.JSONObject

enum class CapabilityId(val id: String) {
    TodoCreate("todo.create"),
    TodoUpdate("todo.update"),
    TodoDelete("todo.delete"),
    TodoQuery("todo.query"),
    ScheduleCreate("schedule.create"),
    ScheduleDelete("schedule.delete"),
    ScheduleQuery("schedule.query"),
    PlanSave("plan.save"),
    DiaryCreate("diary.create"),
    LifeRecordsQuery("life.records.query"),
    StatsQuery("stats.query"),
    MemoryQuery("memory.query"),
    ModuleQuery("module.query"),
    ModuleRecordCreate("module.record.create"),
    ;

    companion object {
        fun from(id: String): CapabilityId? = entries.firstOrNull { it.id == id }
    }
}

object CapabilityCatalog {
    fun isAllowed(id: String): Boolean = CapabilityId.from(id) != null

    fun validateParams(id: String, params: JSONObject): Boolean {
        return when (CapabilityId.from(id)) {
            CapabilityId.TodoCreate, CapabilityId.PlanSave -> {
                val title = params.optString("title").trim()
                title.isNotEmpty() && title.length <= 200 &&
                    (!params.has("idempotencyKey") || params.optString("idempotencyKey").length <= 80)
            }
            CapabilityId.TodoUpdate -> {
                val tid = params.optString("todoId").ifBlank { params.optString("id") }
                tid.isNotBlank() && tid.length <= 64 &&
                    (params.has("done") || params.has("title")) &&
                    (!params.has("title") || params.optString("title").trim().length in 1..200)
            }
            CapabilityId.TodoDelete, CapabilityId.ScheduleDelete -> {
                val tid = params.optString("id")
                tid.isNotBlank() && tid.length <= 64
            }
            CapabilityId.ScheduleCreate -> {
                val title = params.optString("title").trim()
                title.isNotEmpty() && title.length <= 200 &&
                    (!params.has("idempotencyKey") || params.optString("idempotencyKey").length <= 80)
            }
            CapabilityId.DiaryCreate -> {
                val title = params.optString("title").trim()
                val body = params.optString("body").trim()
                title.isNotEmpty() && title.length <= 120 &&
                    body.isNotEmpty() && body.length <= 4000
            }
            CapabilityId.TodoQuery, CapabilityId.ScheduleQuery,
            CapabilityId.LifeRecordsQuery, CapabilityId.StatsQuery,
            CapabilityId.MemoryQuery, CapabilityId.ModuleQuery,
            -> true
            CapabilityId.ModuleRecordCreate -> {
                val mid = params.optString("moduleId")
                mid.isNotBlank() && mid.length <= 96 && params.has("values")
            }
            null -> false
        }
    }

    fun summary(id: String, params: JSONObject): String {
        return when (CapabilityId.from(id)) {
            CapabilityId.TodoCreate -> "创建待办：${params.optString("title")}"
            CapabilityId.TodoUpdate -> {
                val done = if (params.has("done")) "完成=${params.optBoolean("done")}" else ""
                val title = params.optString("title").ifBlank { "" }
                "更新待办 $done $title".trim()
            }
            CapabilityId.TodoDelete -> "删除待办"
            CapabilityId.ScheduleCreate -> "创建日程：${params.optString("title")}"
            CapabilityId.ScheduleDelete -> "删除日程"
            CapabilityId.PlanSave -> "保存方案：${params.optString("title")}"
            CapabilityId.DiaryCreate -> "写日记：${params.optString("title")}"
            CapabilityId.TodoQuery -> "查询待办"
            CapabilityId.ScheduleQuery -> "查询日程"
            CapabilityId.LifeRecordsQuery -> "查询生活记录"
            CapabilityId.StatsQuery -> "查询统计"
            CapabilityId.MemoryQuery -> "查询记忆"
            CapabilityId.ModuleQuery -> "查询私人模块"
            CapabilityId.ModuleRecordCreate -> "创建模块记录：${params.optString("moduleId")}"
            null -> "未知能力"
        }
    }
}

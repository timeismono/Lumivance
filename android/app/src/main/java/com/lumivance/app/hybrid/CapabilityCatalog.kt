package com.lumivance.app.hybrid

import org.json.JSONObject

enum class CapabilityId(val id: String) {
    TodoCreate("todo.create"),
    TodoUpdate("todo.update"),
    TodoDelete("todo.delete"),
    ScheduleCreate("schedule.create"),
    ScheduleDelete("schedule.delete"),
    DiaryCreate("diary.create"),
    ;

    companion object {
        fun from(id: String): CapabilityId? = entries.firstOrNull { it.id == id }
    }
}

object CapabilityCatalog {
    fun isAllowed(id: String): Boolean = CapabilityId.from(id) != null

    fun validateParams(id: String, params: JSONObject): Boolean {
        return when (CapabilityId.from(id)) {
            CapabilityId.TodoCreate -> {
                val title = params.optString("title").trim()
                title.isNotEmpty() && title.length <= 200
            }
            CapabilityId.TodoUpdate -> {
                val tid = params.optString("id")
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
                title.isNotEmpty() && title.length <= 200
            }
            CapabilityId.DiaryCreate -> {
                val title = params.optString("title").trim()
                val body = params.optString("body").trim()
                title.isNotEmpty() && title.length <= 120 &&
                    body.isNotEmpty() && body.length <= 4000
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
                "更新待办 $done ${title}".trim()
            }
            CapabilityId.TodoDelete -> "删除待办"
            CapabilityId.ScheduleCreate -> "创建日程：${params.optString("title")}"
            CapabilityId.ScheduleDelete -> "删除日程"
            CapabilityId.DiaryCreate -> "写日记：${params.optString("title")}"
            null -> "未知能力"
        }
    }
}

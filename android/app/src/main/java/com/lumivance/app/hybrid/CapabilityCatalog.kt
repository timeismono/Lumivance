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
    DiaryUpdate("diary.update"),
    DiaryDelete("diary.delete"),
    LifeRecordsQuery("life.records.query"),
    StatsQuery("stats.query"),
    MemoryQuery("memory.query"),
    ModuleQuery("module.query"),
    ModuleRecordCreate("module.record.create"),
    ModulePublish("module.publish"),
    PhoneCall("phone.call"),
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
            CapabilityId.DiaryUpdate -> {
                val id = params.optString("id")
                val title = params.optString("title").trim()
                val body = params.optString("body").trim()
                id.isNotBlank() && id.length <= 64 &&
                    title.isNotEmpty() && title.length <= 120 &&
                    body.isNotEmpty() && body.length <= 4000
            }
            CapabilityId.DiaryDelete -> {
                val id = params.optString("id")
                id.isNotBlank() && id.length <= 64
            }
            CapabilityId.TodoQuery, CapabilityId.ScheduleQuery,
            CapabilityId.LifeRecordsQuery, CapabilityId.StatsQuery,
            CapabilityId.MemoryQuery, CapabilityId.ModuleQuery,
            -> true
            CapabilityId.ModuleRecordCreate -> {
                val mid = params.optString("moduleId")
                mid.isNotBlank() && mid.length <= 96 && params.has("values")
            }
            CapabilityId.ModulePublish -> {
                val mid = params.optString("moduleId")
                val cid = params.optString("candidateId")
                mid.matches(Regex("personal\\.[a-z0-9_]+")) && cid.isNotBlank() && cid.length <= 64 &&
                    params.optString("displayName").length <= 80
            }
            CapabilityId.PhoneCall -> {
                // {name?, number?, candidateToken?} — at least one target.
                // candidateToken is an opaque native-issued handle for a
                // contact the user picked; the real number never reaches Web.
                val name = params.optString("name").trim()
                val number = params.optString("number").trim()
                val token = params.optString("candidateToken").trim()
                val hasTarget = name.isNotEmpty() || number.isNotEmpty() || token.isNotEmpty()
                hasTarget &&
                    name.length <= 40 &&
                    (number.isEmpty() || run {
                        val n = PhoneNumbers.normalize(number)
                        PhoneNumbers.isValid(n) && !PhoneNumbers.isBlocked(n)
                    }) &&
                    (token.isEmpty() || token.matches(Regex("[A-Za-z0-9_-]{16,64}")))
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
            CapabilityId.DiaryUpdate -> "编辑日记：${params.optString("title")}"
            CapabilityId.DiaryDelete -> "删除日记"
            CapabilityId.TodoQuery -> "查询待办"
            CapabilityId.ScheduleQuery -> "查询日程"
            CapabilityId.LifeRecordsQuery -> "查询生活记录"
            CapabilityId.StatsQuery -> "查询统计"
            CapabilityId.MemoryQuery -> "查询记忆"
            CapabilityId.ModuleQuery -> "查询私人模块"
            CapabilityId.ModuleRecordCreate -> "创建模块记录：${params.optString("moduleId")}"
            CapabilityId.ModulePublish ->
                "创建私人模块：${params.optString("displayName").ifBlank { params.optString("moduleId") }}"
            CapabilityId.PhoneCall -> {
                val name = params.optString("name").trim()
                val number = params.optString("number").trim()
                when {
                    name.isNotEmpty() -> "拨打电话：$name"
                    number.isNotEmpty() ->
                        "拨打电话：${PhoneNumbers.mask(PhoneNumbers.normalize(number))}"
                    else -> "拨打电话"
                }
            }
            null -> "未知能力"
        }
    }
}

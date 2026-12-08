package com.lumivance.app.ui.generative

import org.json.JSONArray
import org.json.JSONObject

object UiPlanParser {
    fun fromJson(raw: JSONObject?): UiPlan? {
        if (raw == null) return null
        val components = raw.optJSONArray("components") ?: JSONArray()
        return UiPlan(
            schemaVersion = raw.optString("schemaVersion", "0.1.0"),
            planId = raw.optString("planId").ifBlank { null },
            components = (0 until components.length()).map { i ->
                parseComponent(components.getJSONObject(i))
            },
        )
    }

    fun demoWeekendBudget(): UiPlan =
        UiPlan(
            schemaVersion = "0.1.0",
            planId = "weekend-budget-local-demo",
            components = listOf(
                UiComponent(
                    id = "t1",
                    type = "TextBlock",
                    source = "model",
                    props = mapOf("text" to "周末家庭活动草案（价格为估计，非实时报价）"),
                ),
                UiComponent(
                    id = "itin1",
                    type = "ItineraryBlock",
                    source = "model",
                    props = mapOf(
                        "items" to listOf(
                            mapOf("time" to "10:00", "title" to "公园散步"),
                            mapOf("time" to "12:30", "title" to "简餐"),
                            mapOf("time" to "15:00", "title" to "回家休息"),
                        ),
                    ),
                ),
                UiComponent(
                    id = "budget1",
                    type = "BudgetTable",
                    source = "estimate",
                    props = mapOf(
                        "currency" to "CNY",
                        "totalEstimate" to 800,
                        "rows" to listOf(
                            mapOf("item" to "交通", "amount" to 120),
                            mapOf("item" to "餐饮", "amount" to 320),
                            mapOf("item" to "活动", "amount" to 260),
                            mapOf("item" to "机动", "amount" to 100),
                        ),
                    ),
                ),
                UiComponent(
                    id = "img1",
                    type = "ImageBlock",
                    source = "generated",
                    props = mapOf("kind" to "generated"),
                ),
                UiComponent(
                    id = "btn1",
                    type = "ButtonBlock",
                    source = "system",
                    props = mapOf("label" to "确认写入待办"),
                    action = UiAction(
                        actionId = "todo.create",
                        capabilityId = "todo.create",
                        params = mapOf("title" to "周末家庭活动"),
                        requiresApproval = true,
                    ),
                ),
                UiComponent(
                    id = "todo1",
                    type = "TodoConfirmCard",
                    source = "system",
                    props = mapOf("title" to "待办确认卡"),
                    action = UiAction(
                        actionId = "todo.create",
                        capabilityId = "todo.create",
                        params = mapOf("title" to "周末家庭活动"),
                        requiresApproval = true,
                    ),
                ),
            ),
        )

    private fun parseComponent(obj: JSONObject): UiComponent {
        val propsObj = obj.optJSONObject("props")
        val actionObj = obj.optJSONObject("action")
        val children = obj.optJSONArray("children") ?: JSONArray()
        return UiComponent(
            id = obj.optString("id"),
            type = obj.optString("type"),
            source = obj.optString("source", "model"),
            props = propsObj?.toMap() ?: emptyMap(),
            action = actionObj?.let {
                UiAction(
                    actionId = it.optString("actionId").ifBlank { null },
                    capabilityId = it.optString("capabilityId").ifBlank { null },
                    params = it.optJSONObject("params")?.toMap() ?: emptyMap(),
                    requiresApproval = it.optBoolean("requiresApproval", false),
                )
            },
            children = (0 until children.length()).map { i ->
                parseComponent(children.getJSONObject(i))
            },
        )
    }

    private fun JSONObject.toMap(): Map<String, Any?> {
        val out = mutableMapOf<String, Any?>()
        keys().forEach { key ->
            out[key] = when (val v = get(key)) {
                JSONObject.NULL -> null
                is JSONObject -> v.toMap()
                is JSONArray -> v.toList()
                else -> v
            }
        }
        return out
    }

    private fun JSONArray.toList(): List<Any?> =
        (0 until length()).map { i ->
            when (val v = get(i)) {
                JSONObject.NULL -> null
                is JSONObject -> v.toMap()
                is JSONArray -> v.toList()
                else -> v
            }
        }
}

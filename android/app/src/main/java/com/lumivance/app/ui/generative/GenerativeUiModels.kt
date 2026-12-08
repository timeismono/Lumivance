package com.lumivance.app.ui.generative

data class UiAction(
    val actionId: String? = null,
    val capabilityId: String? = null,
    val params: Map<String, Any?> = emptyMap(),
    val requiresApproval: Boolean = false,
)

data class UiComponent(
    val id: String,
    val type: String,
    val source: String = "model",
    val props: Map<String, Any?> = emptyMap(),
    val action: UiAction? = null,
    val children: List<UiComponent> = emptyList(),
)

data class UiPlan(
    val schemaVersion: String,
    val planId: String? = null,
    val components: List<UiComponent> = emptyList(),
)

package com.lumivance.app.ui.settings

/**
 * Minimal model/permission settings model for ordinary users.
 * Advanced params stay hidden unless expert mode is enabled later.
 */
data class ModelSettingsState(
    val smartMode: Boolean = true,
    val primaryModel: String = "MiniMax-M3.1-Flash",
    val autonomyLabel: String = "逐次审批",
    val showExpertParams: Boolean = false,
)

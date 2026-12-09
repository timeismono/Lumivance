package com.lumivance.app.ui.designsystem.a11y

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import com.lumivance.app.ui.designsystem.theme.LumiTheme

/** Accessibility helpers aligned with Living Light spacing / contrast. */
object LumiA11y {
    val MinTouchTarget: Dp
        @Composable get() = LumiTheme.spacing.touchMin

    fun announceState(label: String, detail: String?): String =
        if (detail.isNullOrBlank()) label else "$label，$detail"
}

fun Modifier.lumiContentDescription(description: String): Modifier =
    semantics { contentDescription = description }

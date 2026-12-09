package com.lumivance.app.ui.a11y

import androidx.compose.foundation.layout.sizeIn
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Material / WCAG-oriented minimum touch target (P27). */
val MinTouchTarget: Dp = 48.dp

fun Modifier.minTouchTarget(size: Dp = MinTouchTarget): Modifier =
    this.then(Modifier.sizeIn(minWidth = size, minHeight = size))

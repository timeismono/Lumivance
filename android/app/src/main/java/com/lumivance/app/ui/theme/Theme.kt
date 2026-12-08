package com.lumivance.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val LightColors = lightColorScheme(
    primary = LvAccentLight,
    onPrimary = LvSurfaceLight,
    secondary = LvWarmLight,
    background = LvBgLight,
    surface = LvSurfaceLight,
    onBackground = LvInkLight,
    onSurface = LvInkLight,
    error = LvDangerLight,
    outline = LvBorderLight,
)

private val DarkColors = darkColorScheme(
    primary = LvAccentDark,
    onPrimary = LvBgDark,
    secondary = LvWarmDark,
    background = LvBgDark,
    surface = LvSurfaceDark,
    onBackground = LvInkDark,
    onSurface = LvInkDark,
    error = LvDangerDark,
    outline = LvBorderDark,
)

@Composable
fun LumivanceTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content,
    )
}

package com.lumivance.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.lumivance.app.data.LocalExperienceStore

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

private val LightHighContrast = lightColorScheme(
    primary = Color(0xFF3F4A36),
    onPrimary = Color(0xFFFFFDF9),
    secondary = Color(0xFF7A5538),
    background = Color(0xFFFFFDF9),
    surface = Color(0xFFFFFFF8),
    onBackground = Color(0xFF141210),
    onSurface = Color(0xFF141210),
    error = Color(0xFF7A2E24),
    outline = Color(0xFF2A2622),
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

private val DarkHighContrast = darkColorScheme(
    primary = Color(0xFFB5CFA0),
    onPrimary = Color(0xFF0C0B0A),
    secondary = Color(0xFFE0C4AE),
    background = Color(0xFF0C0B0A),
    surface = Color(0xFF161412),
    onBackground = Color(0xFFFFF8F0),
    onSurface = Color(0xFFFFF8F0),
    error = Color(0xFFFFB4A8),
    outline = Color(0xFFF3EEE6),
)

@Composable
fun LumivanceTheme(
    themeMode: LocalExperienceStore.ThemeMode = LocalExperienceStore.ThemeMode.SYSTEM,
    highContrast: Boolean = false,
    content: @Composable () -> Unit,
) {
    val systemDark = isSystemInDarkTheme()
    val darkTheme = when (themeMode) {
        LocalExperienceStore.ThemeMode.LIGHT -> false
        LocalExperienceStore.ThemeMode.DARK -> true
        LocalExperienceStore.ThemeMode.SYSTEM -> systemDark
    }
    val scheme = when {
        darkTheme && highContrast -> DarkHighContrast
        darkTheme -> DarkColors
        highContrast -> LightHighContrast
        else -> LightColors
    }
    MaterialTheme(
        colorScheme = scheme,
        typography = LumivanceTypography,
        content = content,
    )
}

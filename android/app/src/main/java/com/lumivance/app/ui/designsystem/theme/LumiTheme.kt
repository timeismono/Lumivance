package com.lumivance.app.ui.designsystem.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.designsystem.motion.LocalMotionPolicy
import com.lumivance.app.ui.designsystem.motion.MotionPolicy
import com.lumivance.app.ui.designsystem.tokens.LumiColorTokens
import com.lumivance.app.ui.designsystem.tokens.LumiPalette
import com.lumivance.app.ui.designsystem.tokens.LumiShapeTokens
import com.lumivance.app.ui.designsystem.tokens.LumiShapes
import com.lumivance.app.ui.designsystem.tokens.LumiSpacing
import com.lumivance.app.ui.designsystem.tokens.LumiSpacingTokens
import com.lumivance.app.ui.designsystem.tokens.LumiTypeTokens
import com.lumivance.app.ui.designsystem.tokens.livingLightTypeTokens
import com.lumivance.app.ui.designsystem.tokens.toMaterialTypography
import com.lumivance.app.ui.designsystem.tokens.withAccent

data class LumiThemeExtras(
    val colors: LumiColorTokens,
    val spacing: LumiSpacingTokens = LumiSpacing,
    val shapes: LumiShapeTokens = LumiShapes,
    val typography: LumiTypeTokens = livingLightTypeTokens(),
    val energyAccent: Color = LumiPalette.DefaultEnergyAccent,
    val isDark: Boolean = false,
    val isHighContrast: Boolean = false,
)

val LocalLumiTheme = staticCompositionLocalOf {
    LumiThemeExtras(colors = LumiPalette.Light)
}

object LumiTheme {
    val colors: LumiColorTokens
        @Composable @ReadOnlyComposable get() = LocalLumiTheme.current.colors

    val spacing: LumiSpacingTokens
        @Composable @ReadOnlyComposable get() = LocalLumiTheme.current.spacing

    val shapes: LumiShapeTokens
        @Composable @ReadOnlyComposable get() = LocalLumiTheme.current.shapes

    val typography: LumiTypeTokens
        @Composable @ReadOnlyComposable get() = LocalLumiTheme.current.typography

    val motion: MotionPolicy
        @Composable @ReadOnlyComposable get() = LocalMotionPolicy.current

    val energyAccent: Color
        @Composable @ReadOnlyComposable get() = LocalLumiTheme.current.energyAccent
}

fun resolveLumiColors(
    themeMode: LocalExperienceStore.ThemeMode,
    highContrast: Boolean,
    systemDark: Boolean,
    accentOverride: Color?,
): Pair<LumiColorTokens, Boolean> {
    val dark = when (themeMode) {
        LocalExperienceStore.ThemeMode.LIGHT -> false
        LocalExperienceStore.ThemeMode.DARK -> true
        LocalExperienceStore.ThemeMode.SYSTEM -> systemDark
    }
    val base = when {
        highContrast && !dark -> LumiPalette.HighContrast
        highContrast && dark -> LumiPalette.Dark.copy(
            background = Color(0xFF0A1210),
            surface = Color(0xFF0A1210),
            text = Color(0xFFF5FFF4),
            muted = Color(0xFFC5D6C8),
            line = Color(0xFF8FA896),
            accent = Color(0xFFD2F0DC),
        )
        dark -> LumiPalette.Dark
        else -> LumiPalette.Light
    }
    val colors = if (accentOverride != null) base.withAccent(accentOverride) else base
    return colors to dark
}

fun LumiColorTokens.toMaterialScheme(dark: Boolean): ColorScheme {
    return if (dark) {
        darkColorScheme(
            primary = accent,
            onPrimary = onAccent,
            secondary = gold,
            onSecondary = background,
            tertiary = soft,
            background = background,
            onBackground = text,
            surface = surface,
            onSurface = text,
            surfaceVariant = soft,
            onSurfaceVariant = muted,
            outline = line,
            error = danger,
            onError = onAccent,
        )
    } else {
        lightColorScheme(
            primary = accent,
            onPrimary = onAccent,
            secondary = gold,
            onSecondary = Color(0xFF201810),
            tertiary = soft,
            background = background,
            onBackground = text,
            surface = surface,
            onSurface = text,
            surfaceVariant = soft,
            onSurfaceVariant = muted,
            outline = line,
            error = danger,
            onError = onAccent,
        )
    }
}

@Composable
fun LumivanceTheme(
    themeMode: LocalExperienceStore.ThemeMode = LocalExperienceStore.ThemeMode.SYSTEM,
    highContrast: Boolean = false,
    accentOverride: Color? = null,
    energyAccent: Color = LumiPalette.DefaultEnergyAccent,
    motionPolicy: MotionPolicy = MotionPolicy(),
    content: @Composable () -> Unit,
) {
    val systemDark = isSystemInDarkTheme()
    val (colors, dark) = resolveLumiColors(themeMode, highContrast, systemDark, accentOverride)
    val type = livingLightTypeTokens()
    val extras = LumiThemeExtras(
        colors = colors,
        typography = type,
        energyAccent = energyAccent,
        isDark = dark,
        isHighContrast = highContrast,
    )
    CompositionLocalProvider(
        LocalLumiTheme provides extras,
        LocalMotionPolicy provides motionPolicy,
    ) {
        MaterialTheme(
            colorScheme = colors.toMaterialScheme(dark),
            typography = type.toMaterialTypography(),
            content = content,
        )
    }
}

package com.lumivance.app.ui.designsystem

import androidx.compose.ui.graphics.Color
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.designsystem.theme.resolveLumiColors
import com.lumivance.app.ui.designsystem.tokens.LumiPalette
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LumiThemeResolveTest {
    @Test
    fun lightModeUsesLivingLightWarmWhite() {
        val (colors, dark) = resolveLumiColors(
            themeMode = LocalExperienceStore.ThemeMode.LIGHT,
            highContrast = false,
            systemDark = true,
            accentOverride = null,
        )
        assertFalse(dark)
        assertEquals(LumiPalette.Light.background, colors.background)
        assertEquals(LumiPalette.Light.accent, colors.accent)
    }

    @Test
    fun darkModeUsesForestNight() {
        val (colors, dark) = resolveLumiColors(
            themeMode = LocalExperienceStore.ThemeMode.DARK,
            highContrast = false,
            systemDark = false,
            accentOverride = null,
        )
        assertTrue(dark)
        assertEquals(LumiPalette.Dark.background, colors.background)
    }

    @Test
    fun highContrastLightUsesHcPalette() {
        val (colors, _) = resolveLumiColors(
            themeMode = LocalExperienceStore.ThemeMode.LIGHT,
            highContrast = true,
            systemDark = false,
            accentOverride = null,
        )
        assertEquals(LumiPalette.HighContrast.text, colors.text)
    }

    @Test
    fun accentOverrideApplied() {
        val accent = Color(0xFF75C2D3)
        val (colors, _) = resolveLumiColors(
            themeMode = LocalExperienceStore.ThemeMode.LIGHT,
            highContrast = false,
            systemDark = false,
            accentOverride = accent,
        )
        assertEquals(accent, colors.accent)
    }
}

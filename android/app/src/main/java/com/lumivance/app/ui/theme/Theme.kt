package com.lumivance.app.ui.theme

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.designsystem.motion.MotionPolicy
import com.lumivance.app.ui.designsystem.tokens.LumiPalette

/**
 * Compatibility bridge — Living Light [com.lumivance.app.ui.designsystem.theme.LumivanceTheme].
 * Prefer importing the design-system theme in new code.
 */
@Composable
fun LumivanceTheme(
    themeMode: LocalExperienceStore.ThemeMode = LocalExperienceStore.ThemeMode.SYSTEM,
    highContrast: Boolean = false,
    accentOverride: Color? = null,
    energyAccent: Color = LumiPalette.DefaultEnergyAccent,
    motionPolicy: MotionPolicy = MotionPolicy(),
    content: @Composable () -> Unit,
) {
    com.lumivance.app.ui.designsystem.theme.LumivanceTheme(
        themeMode = themeMode,
        highContrast = highContrast,
        accentOverride = accentOverride,
        energyAccent = energyAccent,
        motionPolicy = motionPolicy,
        content = content,
    )
}

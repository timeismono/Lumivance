package com.lumivance.app.ui.designsystem.personalization

import androidx.compose.ui.graphics.Color
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.designsystem.motion.MotionPolicy

/** Snapshot of user visual prefs — never clears unrelated ExperienceStore keys. */
data class LumiPersonalization(
    val themeMode: LocalExperienceStore.ThemeMode,
    val highContrast: Boolean,
    val reduceMotion: Boolean,
    val lowPowerVisuals: Boolean,
    val accentArgb: Int?,
    val energyAccentArgb: Int,
    val energyStrengthPercent: Int,
    val energySpeedPercent: Int,
) {
    val accentColor: Color?
        get() = accentArgb?.let { Color(it) }

    val energyAccent: Color
        get() = Color(energyAccentArgb)

    fun motionPolicy(): MotionPolicy =
        MotionPolicy.fromPrefs(
            reduceMotion = reduceMotion,
            lowPower = lowPowerVisuals,
            strengthPercent = energyStrengthPercent,
            speedPercent = energySpeedPercent,
        )

    companion object {
        fun from(store: LocalExperienceStore): LumiPersonalization =
            LumiPersonalization(
                themeMode = store.themeMode(),
                highContrast = store.highContrast(),
                reduceMotion = store.reduceMotion(),
                lowPowerVisuals = store.lowPowerVisuals(),
                accentArgb = store.accentColorArgb(),
                energyAccentArgb = store.energyAccentArgb(),
                energyStrengthPercent = store.energyStrengthPercent(),
                energySpeedPercent = store.energySpeedPercent(),
            )

        fun defaults(): LumiPersonalization =
            LumiPersonalization(
                themeMode = LocalExperienceStore.ThemeMode.SYSTEM,
                highContrast = false,
                reduceMotion = false,
                lowPowerVisuals = false,
                accentArgb = null,
                energyAccentArgb = 0xFF6CAA92.toInt(),
                energyStrengthPercent = 45,
                energySpeedPercent = 40,
            )
    }
}

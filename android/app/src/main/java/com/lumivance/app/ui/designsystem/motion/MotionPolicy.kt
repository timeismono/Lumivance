package com.lumivance.app.ui.designsystem.motion

import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.TweenSpec
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf

enum class MotionLevel {
    /** Full Living Light motion within FPS caps. */
    FULL,
    /** Shorter / fewer loops — mid devices. */
    REDUCED,
    /** No infinite animation; instant or snap transitions. */
    NONE,
}

@Immutable
data class MotionPolicy(
    val level: MotionLevel = MotionLevel.FULL,
    /** Tap feedback 80–150ms (U07). */
    val pressMs: Int = 120,
    /** Component change / page fade 150–280ms. */
    val transitionMs: Int = 200,
    /** Sheet / reveal 250–350ms. */
    val revealMs: Int = 300,
    val orbIntroMs: Int = 520,
    val energyStrengthPercent: Int = 45,
    val energySpeedPercent: Int = 40,
    val orbIdleFpsCap: Int = 15,
    val orbActiveFpsTarget: Int = 30,
    val allowContinuousEffects: Boolean = true,
) {
    val animationsEnabled: Boolean get() = level != MotionLevel.NONE

    fun <T> pressSpec(): AnimationSpec<T> =
        if (!animationsEnabled) snap() else tween(pressMs, easing = FastOutSlowInEasing)

    fun <T> transitionSpec(): AnimationSpec<T> =
        when (level) {
            MotionLevel.NONE -> snap()
            MotionLevel.REDUCED -> tween((transitionMs * 0.7f).toInt(), easing = FastOutSlowInEasing)
            MotionLevel.FULL -> tween(transitionMs, easing = FastOutSlowInEasing)
        }

    fun <T> springSpec(
        damping: Float = Spring.DampingRatioNoBouncy,
        stiffness: Float = Spring.StiffnessMediumLow,
    ): AnimationSpec<T> =
        if (!animationsEnabled) snap() else spring(dampingRatio = damping, stiffness = stiffness)

    fun continuousAllowed(): Boolean = allowContinuousEffects && level == MotionLevel.FULL

    companion object {
        fun fromPrefs(
            reduceMotion: Boolean,
            lowPower: Boolean,
            strengthPercent: Int = 45,
            speedPercent: Int = 40,
        ): MotionPolicy {
            val level = when {
                reduceMotion -> MotionLevel.NONE
                lowPower -> MotionLevel.REDUCED
                else -> MotionLevel.FULL
            }
            return MotionPolicy(
                level = level,
                energyStrengthPercent = strengthPercent.coerceIn(0, 100),
                energySpeedPercent = speedPercent.coerceIn(0, 100),
                allowContinuousEffects = level == MotionLevel.FULL,
            )
        }
    }
}

val LocalMotionPolicy = staticCompositionLocalOf { MotionPolicy() }

/** Shared AI visual state contract for U03+ Orb/Energy/Voice. UI must not invent success. */
enum class LumiVisualState {
    Idle,
    Listening,
    Recognizing,
    Thinking,
    Speaking,
    Executing,
    AwaitingApproval,
    Succeeded,
    Failed,
    Paused,
    Unavailable,
}

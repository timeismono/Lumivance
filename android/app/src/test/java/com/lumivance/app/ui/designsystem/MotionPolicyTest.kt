package com.lumivance.app.ui.designsystem

import com.lumivance.app.ui.designsystem.motion.MotionLevel
import com.lumivance.app.ui.designsystem.motion.MotionPolicy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MotionPolicyTest {
    @Test
    fun reduceMotionDisablesContinuousEffects() {
        val p = MotionPolicy.fromPrefs(reduceMotion = true, lowPower = false)
        assertEquals(MotionLevel.NONE, p.level)
        assertFalse(p.animationsEnabled)
        assertFalse(p.continuousAllowed())
    }

    @Test
    fun lowPowerUsesReducedLevel() {
        val p = MotionPolicy.fromPrefs(reduceMotion = false, lowPower = true, strengthPercent = 60)
        assertEquals(MotionLevel.REDUCED, p.level)
        assertTrue(p.animationsEnabled)
        assertFalse(p.continuousAllowed())
        assertEquals(60, p.energyStrengthPercent)
    }

    @Test
    fun fullMotionAllowsContinuous() {
        val p = MotionPolicy.fromPrefs(reduceMotion = false, lowPower = false)
        assertEquals(MotionLevel.FULL, p.level)
        assertTrue(p.continuousAllowed())
    }
}

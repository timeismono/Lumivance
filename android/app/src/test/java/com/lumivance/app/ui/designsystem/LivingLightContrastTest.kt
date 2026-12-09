package com.lumivance.app.ui.designsystem

import com.lumivance.app.ui.a11y.Contrast
import com.lumivance.app.ui.a11y.LivingLightPalette
import org.junit.Assert.assertTrue
import org.junit.Test

class LivingLightContrastTest {
    @Test
    fun livingLightLightInkOnBg_passesAa() {
        assertTrue(Contrast.passesAa(LivingLightPalette.INK_LIGHT, LivingLightPalette.BG_LIGHT))
        assertTrue(Contrast.passesAa(LivingLightPalette.INK_LIGHT, LivingLightPalette.SURFACE_LIGHT))
    }

    @Test
    fun livingLightDarkInkOnBg_passesAa() {
        assertTrue(Contrast.passesAa(LivingLightPalette.INK_DARK, LivingLightPalette.BG_DARK))
        assertTrue(Contrast.passesAa(LivingLightPalette.INK_DARK, LivingLightPalette.SURFACE_DARK))
    }

    @Test
    fun livingLightHighContrast_passesAaaOrAa() {
        val ratio = Contrast.ratio(LivingLightPalette.HC_INK, LivingLightPalette.HC_BG)
        assertTrue(ratio >= Contrast.AA_NORMAL)
    }
}

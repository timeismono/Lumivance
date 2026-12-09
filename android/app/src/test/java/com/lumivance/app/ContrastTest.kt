package com.lumivance.app

import com.lumivance.app.ui.a11y.BrandPalette
import com.lumivance.app.ui.a11y.Contrast
import org.junit.Assert.assertTrue
import org.junit.Test

class ContrastTest {
    @Test
    fun lightInkOnBg_passesAa() {
        assertTrue(Contrast.passesAa(BrandPalette.INK_LIGHT, BrandPalette.BG_LIGHT))
        assertTrue(Contrast.passesAa(BrandPalette.INK_LIGHT, BrandPalette.SURFACE_LIGHT))
    }

    @Test
    fun darkInkOnBg_passesAa() {
        assertTrue(Contrast.passesAa(BrandPalette.INK_DARK, BrandPalette.BG_DARK))
        assertTrue(Contrast.passesAa(BrandPalette.INK_DARK, BrandPalette.SURFACE_DARK))
    }

    @Test
    fun dangerOnSurfaces_passesAa() {
        assertTrue(Contrast.passesAa(BrandPalette.DANGER_LIGHT, BrandPalette.SURFACE_LIGHT))
        assertTrue(Contrast.passesAa(BrandPalette.DANGER_DARK, BrandPalette.SURFACE_DARK))
    }

    @Test
    fun highContrastLight_strongerThanStandard() {
        val standard = Contrast.ratio(BrandPalette.INK_LIGHT, BrandPalette.BG_LIGHT)
        val hc = Contrast.ratio(BrandPalette.HC_INK_LIGHT, BrandPalette.HC_BG_LIGHT)
        assertTrue(hc >= standard)
        assertTrue(hc >= Contrast.AAA_NORMAL || hc >= Contrast.AA_NORMAL)
    }

    @Test
    fun mutedMayBeLargeTextOnly() {
        // Muted is intentionally softer; large text AA (3:1) is the bar we hold.
        assertTrue(
            Contrast.passesAa(BrandPalette.MUTED_LIGHT, BrandPalette.BG_LIGHT, largeText = true),
        )
        assertTrue(
            Contrast.passesAa(BrandPalette.MUTED_DARK, BrandPalette.BG_DARK, largeText = true),
        )
    }
}

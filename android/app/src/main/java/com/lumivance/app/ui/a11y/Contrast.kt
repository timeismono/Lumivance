package com.lumivance.app.ui.a11y

/**
 * WCAG 2.x contrast helpers (P27). Pure JVM — no Android Color dependency.
 * RGB channels are 0–255; packed colors are 0xRRGGBB.
 */
object Contrast {
    const val AA_NORMAL = 4.5
    const val AA_LARGE = 3.0
    const val AAA_NORMAL = 7.0

    fun relativeLuminance(r: Int, g: Int, b: Int): Double {
        fun channel(c: Int): Double {
            val s = c.coerceIn(0, 255) / 255.0
            return if (s <= 0.03928) s / 12.92 else Math.pow((s + 0.055) / 1.055, 2.4)
        }
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }

    fun ratio(fgRgb: Int, bgRgb: Int): Double {
        val l1 = relativeLuminance(fgRgb shr 16 and 0xff, fgRgb shr 8 and 0xff, fgRgb and 0xff)
        val l2 = relativeLuminance(bgRgb shr 16 and 0xff, bgRgb shr 8 and 0xff, bgRgb and 0xff)
        val lighter = maxOf(l1, l2)
        val darker = minOf(l1, l2)
        return (lighter + 0.05) / (darker + 0.05)
    }

    fun passesAa(fgRgb: Int, bgRgb: Int, largeText: Boolean = false): Boolean {
        val need = if (largeText) AA_LARGE else AA_NORMAL
        return ratio(fgRgb, bgRgb) >= need
    }
}

/**
 * Contrast-check RGB samples.
 * Legacy BrandPalette kept for P27 tests; LivingLight mirrors U01 tokens.
 */
object BrandPalette {
    const val BG_LIGHT = 0xF7F3EC
    const val INK_LIGHT = 0x2A2622
    const val MUTED_LIGHT = 0x6E675E
    const val ACCENT_LIGHT = 0x5F6F52
    const val SURFACE_LIGHT = 0xFFFCF7
    const val DANGER_LIGHT = 0x9B4A3C
    const val BG_DARK = 0x1C1A17
    const val INK_DARK = 0xF3EEE6
    const val MUTED_DARK = 0xA79F94
    const val ACCENT_DARK = 0x8FA37A
    const val SURFACE_DARK = 0x26221D
    const val DANGER_DARK = 0xD9897C
    /** High-contrast light overrides */
    const val HC_BG_LIGHT = 0xFFFDF9
    const val HC_INK_LIGHT = 0x141210
}

/** Living Light packed RGB — matches LumiPalette (U01). */
object LivingLightPalette {
    const val BG_LIGHT = 0xF7F7F2
    const val INK_LIGHT = 0x202925
    const val MUTED_LIGHT = 0x68766F
    const val ACCENT_LIGHT = 0x335E50
    const val SURFACE_LIGHT = 0xFFFEFA
    const val DANGER_LIGHT = 0x9B4A3C
    const val BG_DARK = 0x101D1A
    const val INK_DARK = 0xEDF2E7
    const val MUTED_DARK = 0xA2B6AA
    const val ACCENT_DARK = 0xB3D8C0
    const val SURFACE_DARK = 0x192B25
    const val DANGER_DARK = 0xD9897C
    const val HC_BG = 0xFFFFFF
    const val HC_INK = 0x101810
    const val HC_ACCENT = 0x154F36
}

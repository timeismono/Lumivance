package com.lumivance.app.ui.designsystem.tokens

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color

/** Living Light color roles — sourced from design-tokens.json. */
@Immutable
data class LumiColorTokens(
    val background: Color,
    val surface: Color,
    val surfaceElevated: Color,
    val text: Color,
    val muted: Color,
    val line: Color,
    val accent: Color,
    val soft: Color,
    val gold: Color,
    val onAccent: Color,
    val danger: Color,
    val success: Color,
    val glassFill: Color,
    val glassStroke: Color,
    val scrim: Color,
)

object LumiPalette {
    val Light = LumiColorTokens(
        background = Color(0xFFF7F7F2),
        surface = Color(0xFFFFFEFA),
        surfaceElevated = Color(0xFFFFFFFF),
        text = Color(0xFF202925),
        muted = Color(0xFF68766F),
        line = Color(0xFFDCE3D9),
        accent = Color(0xFF335E50),
        soft = Color(0xFFE3EDE3),
        gold = Color(0xFF927446),
        onAccent = Color(0xFFF7F7F2),
        danger = Color(0xFF9B4A3C),
        success = Color(0xFF2F6B4F),
        glassFill = Color(0xE6FFFEFA),
        glassStroke = Color(0x66DCE3D9),
        scrim = Color(0x66000000),
    )

    val Dark = LumiColorTokens(
        background = Color(0xFF101D1A),
        surface = Color(0xFF192B25),
        surfaceElevated = Color(0xFF21352E),
        text = Color(0xFFEDF2E7),
        muted = Color(0xFFA2B6AA),
        line = Color(0xFF354B42),
        accent = Color(0xFFB3D8C0),
        soft = Color(0xFF263F33),
        gold = Color(0xFFE0BC78),
        onAccent = Color(0xFF101D1A),
        danger = Color(0xFFD9897C),
        success = Color(0xFF8FCBAA),
        glassFill = Color(0xE6192B25),
        glassStroke = Color(0x66354B42),
        scrim = Color(0x99000000),
    )

    val HighContrast = LumiColorTokens(
        background = Color(0xFFFFFFFF),
        surface = Color(0xFFFFFFFF),
        surfaceElevated = Color(0xFFFFFFFF),
        text = Color(0xFF101810),
        muted = Color(0xFF303B32),
        line = Color(0xFF586A5D),
        accent = Color(0xFF154F36),
        soft = Color(0xFFE5F4E8),
        gold = Color(0xFF725000),
        onAccent = Color(0xFFFFFFFF),
        danger = Color(0xFF7A2E24),
        success = Color(0xFF0E5C38),
        glassFill = Color(0xF2FFFFFF),
        glassStroke = Color(0xFF586A5D),
        scrim = Color(0xB3000000),
    )

    /** Default energy accent (soft moss) — user-customizable. */
    val DefaultEnergyAccent = Color(0xFF6CAA92)

    val AccentSwatches = listOf(
        Color(0xFF6CAA92),
        Color(0xFF75C2D3),
        Color(0xFF9B91CB),
        Color(0xFFD6B881),
        Color(0xFFCF8E8B),
        Color(0xFF335E50),
    )
}

fun LumiColorTokens.withAccent(accent: Color): LumiColorTokens =
    copy(accent = accent, soft = soft)

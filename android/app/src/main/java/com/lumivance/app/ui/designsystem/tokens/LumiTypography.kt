package com.lumivance.app.ui.designsystem.tokens

import androidx.compose.material3.Typography
import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/**
 * Living Light type scale. Uses platform sans (authorized); system font scale honored.
 */
@Immutable
data class LumiTypeTokens(
    val hero: TextStyle,
    val title: TextStyle,
    val section: TextStyle,
    val body: TextStyle,
    val secondary: TextStyle,
    val caption: TextStyle,
    val label: TextStyle,
)

fun livingLightTypeTokens(): LumiTypeTokens {
    val family = FontFamily.SansSerif
    return LumiTypeTokens(
        hero = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.SemiBold,
            fontSize = 32.sp,
            lineHeight = 40.sp,
            letterSpacing = (-0.4).sp,
        ),
        title = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.SemiBold,
            fontSize = 24.sp,
            lineHeight = 32.sp,
        ),
        section = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Medium,
            fontSize = 20.sp,
            lineHeight = 28.sp,
        ),
        body = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Normal,
            fontSize = 16.sp,
            lineHeight = 24.sp,
            letterSpacing = 0.15.sp,
        ),
        secondary = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Normal,
            fontSize = 14.sp,
            lineHeight = 22.sp,
            letterSpacing = 0.2.sp,
        ),
        caption = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Normal,
            fontSize = 12.sp,
            lineHeight = 16.sp,
            letterSpacing = 0.3.sp,
        ),
        label = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Medium,
            fontSize = 12.sp,
            lineHeight = 16.sp,
            letterSpacing = 0.3.sp,
        ),
    )
}

fun LumiTypeTokens.toMaterialTypography(): Typography =
    Typography(
        displayLarge = hero,
        headlineSmall = title,
        titleLarge = section,
        titleMedium = section.copy(fontSize = 18.sp, lineHeight = 26.sp),
        titleSmall = label.copy(fontSize = 14.sp, lineHeight = 20.sp),
        bodyLarge = body,
        bodyMedium = secondary,
        bodySmall = caption,
        labelLarge = label.copy(fontSize = 14.sp),
        labelMedium = label,
        labelSmall = caption,
    )

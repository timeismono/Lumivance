package com.lumivance.app.hybrid

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.widget.Button

/**
 * Living Light 4.0 "Quiet Intelligence" tokens for the few native screens
 * (approval gate, identity gate, legal reader). Values mirror ll4.css:
 * bg #F8F7F1, paper #FFFEFA, ink #192D27, muted #66756B, line #E3E5DB,
 * accent #28594A, soft #E8EEE4, hero #183B34.
 */
object Ll4NativeStyle {
    const val BG = 0xFFF8F7F1.toInt()
    const val PAPER = 0xFFFFFEFA.toInt()
    const val INK = 0xFF192D27.toInt()
    const val MUTED = 0xFF66756B.toInt()
    const val LINE = 0xFFE3E5DB.toInt()
    const val ACCENT = 0xFF28594A.toInt()
    const val SOFT = 0xFFE8EEE4.toInt()
    const val HERO = 0xFF183B34.toInt()
    const val WHITE = 0xFFFFFFFF.toInt()
    // Warm pending badge (mirrors ll4.css .q-badge.warm) and soft danger.
    const val WARM_BG = 0xFFEEE3CA.toInt()
    const val WARM_INK = 0xFF795D32.toInt()
    const val DANGER_BG = 0xFFF6E3DC.toInt()
    const val DANGER_INK = 0xFF9C3D2A.toInt()

    fun dp(context: Context, value: Float): Int =
        (value * context.resources.displayMetrics.density + 0.5f).toInt()

    fun serif(): Typeface = Typeface.create("serif", Typeface.NORMAL)

    fun rounded(
        context: Context,
        color: Int,
        radiusDp: Float,
        strokeColor: Int = 0,
        strokeDp: Float = 1f,
    ): GradientDrawable = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(context, radiusDp).toFloat()
        setColor(color)
        if (strokeColor != 0) setStroke(dp(context, strokeDp), strokeColor)
    }

    private fun ripple(context: Context, color: Int, radiusDp: Float, rippleColor: Int): RippleDrawable =
        RippleDrawable(
            ColorStateList.valueOf(rippleColor),
            rounded(context, color, radiusDp),
            rounded(context, color, radiusDp),
        )

    /** Deep-emerald primary action, matching the LL4 sheet confirm button. */
    fun stylePrimary(button: Button) {
        val ctx = button.context
        button.background = ripple(ctx, HERO, 16f, 0x33FFFFFF)
        button.setTextColor(WHITE)
        button.textSize = 16f
        button.isAllCaps = false
        button.minHeight = dp(ctx, 52f)
        button.stateListAnimator = null
        button.elevation = 0f
    }

    /** Soft pale-green secondary action, matching the LL4 sheet cancel button. */
    fun styleSecondary(button: Button) {
        val ctx = button.context
        button.background = ripple(ctx, SOFT, 16f, 0x1F28594A)
        button.setTextColor(ACCENT)
        button.textSize = 16f
        button.isAllCaps = false
        button.minHeight = dp(ctx, 52f)
        button.stateListAnimator = null
        button.elevation = 0f
    }

    /** Quiet text-only action (close/dismiss) on the paper card. */
    fun styleGhost(button: Button) {
        val ctx = button.context
        button.background = ripple(ctx, 0x00000000, 16f, 0x1F28594A)
        button.setTextColor(MUTED)
        button.textSize = 16f
        button.isAllCaps = false
        button.minHeight = dp(ctx, 52f)
        button.stateListAnimator = null
        button.elevation = 0f
    }

    /** Soft warm-red destructive action (delete), never a filled alarm block. */
    fun styleDanger(button: Button) {
        val ctx = button.context
        button.background = ripple(ctx, DANGER_BG, 16f, 0x1F9C3D2A)
        button.setTextColor(DANGER_INK)
        button.textSize = 16f
        button.isAllCaps = false
        button.minHeight = dp(ctx, 52f)
        button.stateListAnimator = null
        button.elevation = 0f
    }
}

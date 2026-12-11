package com.lumivance.app.hybrid

import android.app.Activity
import android.app.Dialog
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/**
 * LL4 "Quiet Intelligence" native dialog: warm-paper card, 27dp radius,
 * serif title, deep-emerald primary / soft secondary actions (>=52dp).
 * Presentation only — callers keep their existing logic and contracts.
 * Replaces raw Material AlertDialog white boxes on native settings screens.
 */
internal object Ll4Dialog {

    /** onClick returns true to dismiss, false to keep the dialog open (validation). */
    class Action(
        val label: String,
        val primary: Boolean = false,
        val danger: Boolean = false,
        val ghost: Boolean = false,
        val onClick: () -> Boolean = { true },
    )

    fun show(
        activity: Activity,
        title: String,
        message: String? = null,
        content: View? = null,
        actions: List<Action>,
        onCancel: (() -> Unit)? = null,
        onDismiss: (() -> Unit)? = null,
        secure: Boolean = false,
    ): Dialog {
        val ctx = activity
        fun dp(v: Float) = Ll4NativeStyle.dp(ctx, v)

        val card = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.PAPER, 27f)
            setPadding(dp(22f), dp(24f), dp(22f), dp(22f))
            elevation = dp(8f).toFloat()
        }
        card.addView(TextView(ctx).apply {
            text = title
            textSize = 23f
            typeface = Ll4NativeStyle.serif()
            setTextColor(Ll4NativeStyle.INK)
        })
        if (!message.isNullOrBlank()) {
            card.addView(TextView(ctx).apply {
                text = message
                textSize = 14f
                setTextColor(Ll4NativeStyle.MUTED)
                setLineSpacing(0f, 1.4f)
                setPadding(0, dp(8f), 0, 0)
            })
        }
        if (content != null) {
            card.addView(
                content,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(16f) },
            )
        }

        val dialog = Dialog(ctx)
        val actionRow = LinearLayout(ctx).apply {
            orientation = if (actions.size <= 2) LinearLayout.HORIZONTAL else LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(20f) }
        }
        actions.forEachIndexed { index, action ->
            val button = Button(ctx).apply {
                text = action.label
                when {
                    action.danger -> Ll4NativeStyle.styleDanger(this)
                    action.ghost -> Ll4NativeStyle.styleGhost(this)
                    action.primary -> Ll4NativeStyle.stylePrimary(this)
                    else -> Ll4NativeStyle.styleSecondary(this)
                }
                setOnClickListener { if (action.onClick()) dialog.dismiss() }
            }
            val params = if (actions.size <= 2) {
                LinearLayout.LayoutParams(0, dp(52f), 1f).apply {
                    if (index > 0) marginStart = dp(6f)
                    if (index < actions.lastIndex) marginEnd = dp(6f)
                }
            } else {
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, dp(52f),
                ).apply { if (index > 0) topMargin = dp(10f) }
            }
            actionRow.addView(button, params)
        }
        card.addView(actionRow)

        val scroll = ScrollView(ctx).apply {
            isFillViewport = true
            addView(
                card,
                ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ),
            )
        }
        val root = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(20f), dp(24f), dp(20f), dp(24f))
            addView(
                scroll,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ),
            )
        }

        dialog.setContentView(root)
        dialog.window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            setLayout(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
            setDimAmount(0.45f)
            if (secure) addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
        if (onCancel != null) dialog.setOnCancelListener { onCancel() }
        if (onDismiss != null) dialog.setOnDismissListener { onDismiss() }
        dialog.show()
        if (secure) dialog.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        return dialog
    }

    /** Small status pill: green when connected/verified, warm when pending. */
    fun badge(activity: Activity, label: String, ok: Boolean): TextView {
        fun dp(v: Float) = Ll4NativeStyle.dp(activity, v)
        return TextView(activity).apply {
            text = label
            textSize = 11f
            setTextColor(if (ok) Ll4NativeStyle.ACCENT else Ll4NativeStyle.WARM_INK)
            background = Ll4NativeStyle.rounded(
                activity,
                if (ok) Ll4NativeStyle.SOFT else Ll4NativeStyle.WARM_BG,
                999f,
            )
            setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
            gravity = Gravity.CENTER
        }
    }
}

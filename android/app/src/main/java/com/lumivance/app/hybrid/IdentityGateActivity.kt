package com.lumivance.app.hybrid

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity

/**
 * Native Identity entry for Hybrid P3.
 * Does **not** wire demo OTP codes, network auth, or Identity-Preview WebView shell.
 * Full I00–I04 remains on the Identity roadmap.
 */
class IdentityGateActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (22 * resources.displayMetrics.density).toInt()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad * 2, pad, pad)
            setBackgroundColor(Ll4NativeStyle.BG)
        }
        root.addView(
            TextView(this).apply {
                text = "LUMIVANCE / IDENTITY"
                textSize = 11f
                setTextColor(Ll4NativeStyle.MUTED)
                letterSpacing = 0.12f
            },
        )
        root.addView(
            TextView(this).apply {
                text = "身份，是生活空间的入口。"
                textSize = 27f
                typeface = Ll4NativeStyle.serif()
                setTextColor(Ll4NativeStyle.INK)
                setPadding(0, pad / 2, 0, pad / 3)
            },
        )
        root.addView(
            TextView(this).apply {
                text =
                    "本屏为 Hybrid P3 原生接线门。真实邮箱 OTP / Passkey / 设备会话仍按 Identity 3.1 路线（I00–I04）推进；原型固定验证码不会进入本应用。"
                textSize = 14f
                setTextColor(Ll4NativeStyle.MUTED)
                setPadding(0, 0, 0, pad)
            },
        )
        root.addView(
            TextView(this).apply {
                text = "当前模式：访客体验（未登录）\n认证状态：未启用真实认证\n演示码：已隔离（禁止接入）"
                textSize = 14f
                setTextColor(Ll4NativeStyle.ACCENT)
                setPadding(0, 0, 0, pad)
            },
        )

        val continueGuest = Button(this).apply {
            text = "继续访客体验"
            Ll4NativeStyle.stylePrimary(this)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                Ll4NativeStyle.dp(this@IdentityGateActivity, 52f),
            )
            setOnClickListener {
                setResult(Activity.RESULT_OK, Intent().putExtra(EXTRA_MODE, "guest"))
                finish()
            }
        }
        val later = Button(this).apply {
            text = "稍后再说"
            Ll4NativeStyle.styleSecondary(this)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                Ll4NativeStyle.dp(this@IdentityGateActivity, 52f),
            )
            setOnClickListener {
                setResult(Activity.RESULT_CANCELED)
                finish()
            }
        }
        root.addView(continueGuest)
        root.addView(
            TextView(this).apply {
                text = " "
                textSize = 8f
            },
        )
        root.addView(later)
        root.addView(
            TextView(this).apply {
                text = "paymentsEnabled=false · NO_GO_PUBLIC"
                textSize = 11f
                setTextColor(Ll4NativeStyle.MUTED)
                setPadding(0, pad, 0, 0)
            },
        )
        setContentView(ScrollView(this).apply { addView(root) })
    }

    companion object {
        const val EXTRA_MODE = "mode"

        fun intent(activity: Activity): Intent =
            Intent(activity, IdentityGateActivity::class.java)
    }
}

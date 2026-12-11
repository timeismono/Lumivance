package com.lumivance.app.ui.legal

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import com.lumivance.app.hybrid.Ll4NativeStyle

/** Lightweight legal reader for Identity I01 (draft copy from in-app LegalPanel). */
class LegalActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val kind = intent.getStringExtra(EXTRA_KIND) ?: "privacy"
        val pad = (20 * resources.displayMetrics.density).toInt()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad * 2, pad, pad)
            setBackgroundColor(Ll4NativeStyle.BG)
        }
        root.addView(
            TextView(this).apply {
                text = if (kind == "terms") "用户协议（草案）" else "隐私政策（草案）"
                textSize = 26f
                typeface = Ll4NativeStyle.serif()
                setTextColor(Ll4NativeStyle.INK)
            },
        )
        root.addView(
            TextView(this).apply {
                text =
                    "正式文案以仓库 docs/legal 与运营主体终稿为准。本页仅供 I01 入口阅读；不收集输入，不开启网络上传。"
                textSize = 14f
                setTextColor(Ll4NativeStyle.MUTED)
                setPadding(0, pad / 2, 0, pad)
            },
        )
        root.addView(
            TextView(this).apply {
                text =
                    if (kind == "terms") {
                        "• 访客可直接体验本地功能\n• 注册与云同步为可选\n• 禁止强制同意营销条款\n• paymentsEnabled=false · NO_GO_PUBLIC"
                    } else {
                        "• 默认不同步云端\n• 令牌由本机加密存储，不向 Web 暴露\n• 可随时清除本地数据\n• 生物识别仅作本机保护（本轮未接线）"
                    }
                textSize = 15f
                setTextColor(Ll4NativeStyle.ACCENT)
            },
        )
        root.addView(
            Button(this).apply {
                text = "返回"
                Ll4NativeStyle.styleSecondary(this)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    Ll4NativeStyle.dp(this@LegalActivity, 52f),
                ).apply { topMargin = pad }
                setOnClickListener { finish() }
            },
        )
        setContentView(ScrollView(this).apply { addView(root) })
    }

    companion object {
        const val EXTRA_KIND = "kind"
        fun intent(activity: Activity, kind: String): Intent =
            Intent(activity, LegalActivity::class.java).putExtra(EXTRA_KIND, kind)
    }
}

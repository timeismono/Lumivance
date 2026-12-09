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
 * Native approval gate for Web-originated capabilityIntent.
 * No secrets shown; params are already schema-filtered.
 */
class ApprovalActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val requestId = intent.getStringExtra(EXTRA_REQUEST_ID).orEmpty()
        val capabilityId = intent.getStringExtra(EXTRA_CAPABILITY_ID).orEmpty()
        val summary = intent.getStringExtra(EXTRA_SUMMARY).orEmpty()
        val paramsPreview = intent.getStringExtra(EXTRA_PARAMS_PREVIEW).orEmpty()

        val pad = (20 * resources.displayMetrics.density).toInt()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad, pad, pad)
            setBackgroundColor(0xFFF7F7F2.toInt())
        }
        root.addView(
            TextView(this).apply {
                text = "需要你的确认"
                textSize = 22f
                setTextColor(0xFF202925.toInt())
            },
        )
        root.addView(
            TextView(this).apply {
                text = "Web UI 请求执行本地能力，不会自动写入。"
                textSize = 13f
                setTextColor(0xFF68766F.toInt())
                setPadding(0, pad / 2, 0, pad)
            },
        )
        root.addView(
            TextView(this).apply {
                text = "能力：$capabilityId"
                textSize = 14f
                setTextColor(0xFF335E50.toInt())
            },
        )
        root.addView(
            TextView(this).apply {
                text = summary
                textSize = 16f
                setTextColor(0xFF202925.toInt())
                setPadding(0, pad / 3, 0, pad / 3)
            },
        )
        if (paramsPreview.isNotBlank()) {
            root.addView(
                TextView(this).apply {
                    text = paramsPreview
                    textSize = 12f
                    setTextColor(0xFF68766F.toInt())
                },
            )
        }
        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, pad, 0, 0)
        }
        val deny = Button(this).apply {
            text = "拒绝"
            setOnClickListener {
                setResult(
                    Activity.RESULT_CANCELED,
                    Intent().putExtra(EXTRA_REQUEST_ID, requestId),
                )
                finish()
            }
        }
        val allow = Button(this).apply {
            text = "批准并执行"
            setOnClickListener {
                setResult(
                    Activity.RESULT_OK,
                    Intent().putExtra(EXTRA_REQUEST_ID, requestId),
                )
                finish()
            }
        }
        actions.addView(deny, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        actions.addView(allow, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(actions)

        val scroll = ScrollView(this).apply { addView(root) }
        setContentView(scroll)
    }

    companion object {
        const val EXTRA_REQUEST_ID = "requestId"
        const val EXTRA_CAPABILITY_ID = "capabilityId"
        const val EXTRA_SUMMARY = "summary"
        const val EXTRA_PARAMS_PREVIEW = "paramsPreview"

        fun intent(
            activity: Activity,
            requestId: String,
            capabilityId: String,
            summary: String,
            paramsPreview: String,
        ): Intent = Intent(activity, ApprovalActivity::class.java)
            .putExtra(EXTRA_REQUEST_ID, requestId)
            .putExtra(EXTRA_CAPABILITY_ID, capabilityId)
            .putExtra(EXTRA_SUMMARY, summary)
            .putExtra(EXTRA_PARAMS_PREVIEW, paramsPreview)
    }
}

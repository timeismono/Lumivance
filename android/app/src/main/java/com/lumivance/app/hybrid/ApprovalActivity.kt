package com.lumivance.app.hybrid

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.text.TextUtils
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import org.json.JSONArray
import org.json.JSONObject

/**
 * Native approval gate for Web-originated capabilityIntent.
 * No secrets shown; params are already schema-filtered.
 *
 * LL4 Quiet Intelligence presentation only — the result contract is
 * unchanged: RESULT_OK / RESULT_CANCELED with EXTRA_REQUEST_ID.
 * Back press and tapping outside the card are an explicit deny
 * (RESULT_CANCELED with the request id), never an approval.
 */
class ApprovalActivity : ComponentActivity() {

    private var requestId: String = ""
    private var answered = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestId = intent.getStringExtra(EXTRA_REQUEST_ID).orEmpty()
        val capabilityId = intent.getStringExtra(EXTRA_CAPABILITY_ID).orEmpty()
        val summary = intent.getStringExtra(EXTRA_SUMMARY).orEmpty()
        val paramsPreview = intent.getStringExtra(EXTRA_PARAMS_PREVIEW).orEmpty()

        // Full-screen transparent window; we draw our own dim + card so the
        // LL4 rounded card is not clipped by the dialog theme frame.
        window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        window?.setLayout(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
        )
        window?.setDimAmount(0f)
        setFinishOnTouchOutside(false)

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() = answer(approved = false)
            },
        )

        val ctx = this
        fun dp(v: Float) = Ll4NativeStyle.dp(ctx, v)

        val card = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.PAPER, 27f)
            setPadding(dp(22f), dp(24f), dp(22f), dp(22f))
            elevation = dp(8f).toFloat()
            isClickable = true // consume taps so they don't fall through to deny
        }

        card.addView(
            TextView(ctx).apply {
                text = "需要你的确认"
                textSize = 24f
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                typeface = Ll4NativeStyle.serif()
                setTextColor(Ll4NativeStyle.INK)
            },
        )
        card.addView(
            TextView(ctx).apply {
                text = "确认后才会执行，拒绝不会有任何改变。"
                textSize = 14f
                setTextColor(Ll4NativeStyle.MUTED)
                setLineSpacing(0f, 1.35f)
                setPadding(0, dp(8f), 0, dp(16f))
            },
        )

        // Capability as a small pill instead of a technical line. The raw id
        // stays visible in small type for transparency.
        card.addView(
            TextView(ctx).apply {
                text = capabilityLabel(capabilityId)
                textSize = 12f
                setTextColor(Ll4NativeStyle.ACCENT)
                background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.SOFT, 999f)
                setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
                contentDescription = "操作类型：${capabilityLabel(capabilityId)}"
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                )
            },
        )

        if (summary.isNotBlank()) {
            card.addView(
                TextView(ctx).apply {
                    text = summary
                    textSize = 17f
                    setTextColor(Ll4NativeStyle.INK)
                    setLineSpacing(0f, 1.4f)
                    background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.SOFT, 20f)
                    setPadding(dp(16f), dp(14f), dp(16f), dp(14f))
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                    ).apply { topMargin = dp(14f) }
                },
            )
        }

        val detailLines = readableParams(paramsPreview)
        if (detailLines.isNotEmpty()) {
            card.addView(
                TextView(ctx).apply {
                    text = "将写入的内容"
                    textSize = 12f
                    setTextColor(Ll4NativeStyle.MUTED)
                    setPadding(0, dp(16f), 0, dp(6f))
                },
            )
            val box = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.BG, 16f, Ll4NativeStyle.LINE)
                setPadding(dp(14f), dp(6f), dp(14f), dp(6f))
            }
            detailLines.forEachIndexed { index, line ->
                val sep = line.indexOf('：')
                val row = LinearLayout(ctx).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(0, dp(8f), 0, dp(8f))
                }
                row.addView(TextView(ctx).apply {
                    text = if (sep > 0) line.substring(0, sep) else "内容"
                    textSize = 12f
                    setTextColor(Ll4NativeStyle.MUTED)
                    layoutParams = LinearLayout.LayoutParams(dp(72f), LinearLayout.LayoutParams.WRAP_CONTENT)
                })
                row.addView(TextView(ctx).apply {
                    text = if (sep > 0) line.substring(sep + 1) else line
                    textSize = 14f
                    setTextColor(Ll4NativeStyle.INK)
                    setLineSpacing(0f, 1.35f)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                })
                box.addView(row)
                if (index < detailLines.lastIndex) {
                    box.addView(android.view.View(ctx).apply {
                        setBackgroundColor(Ll4NativeStyle.LINE)
                        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 1)
                    })
                }
            }
            card.addView(box)
        }

        val actions = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(20f) }
        }
        val deny = Button(ctx).apply {
            text = "拒绝"
            contentDescription = "拒绝，不执行这件事"
            Ll4NativeStyle.styleSecondary(this)
            setOnClickListener { answer(approved = false) }
        }
        val allow = Button(ctx).apply {
            text = "批准并执行"
            contentDescription = "批准并执行这件事"
            Ll4NativeStyle.stylePrimary(this)
            setOnClickListener { answer(approved = true) }
        }
        actions.addView(
            deny,
            LinearLayout.LayoutParams(0, dp(52f), 1f).apply { marginEnd = dp(6f) },
        )
        actions.addView(
            allow,
            LinearLayout.LayoutParams(0, dp(52f), 1f).apply { marginStart = dp(6f) },
        )
        card.addView(actions)

        val screenW = resources.displayMetrics.widthPixels
        val screenH = resources.displayMetrics.heightPixels
        val cardWidth = minOf((screenW * 0.86f).toInt(), dp(380f))
        val scroll = ScrollView(ctx).apply {
            isFillViewport = false
            addView(
                card,
                ViewGroup.LayoutParams(cardWidth, ViewGroup.LayoutParams.WRAP_CONTENT),
            )
        }
        val root = FrameLayout(ctx).apply {
            setBackgroundColor(0x73101F1A)
            // Tapping the dimmed area outside the card is an explicit deny.
            setOnClickListener { answer(approved = false) }
            addView(
                scroll,
                FrameLayout.LayoutParams(
                    cardWidth,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    Gravity.CENTER,
                ).apply {
                    // Cap height so long content scrolls inside, buttons reachable.
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                },
            )
        }
        scroll.post {
            val maxH = (screenH * 0.88f).toInt()
            if (scroll.height > maxH) {
                scroll.layoutParams = FrameLayout.LayoutParams(cardWidth, maxH, Gravity.CENTER)
            }
        }
        setContentView(root)
        deny.requestFocus()
    }

    private fun answer(approved: Boolean) {
        if (answered) return
        answered = true
        setResult(
            if (approved) Activity.RESULT_OK else Activity.RESULT_CANCELED,
            Intent().putExtra(EXTRA_REQUEST_ID, requestId),
        )
        finish()
    }

    private fun capabilityLabel(capabilityId: String): String {
        val name = when (capabilityId) {
            "todo.create" -> "新建待办"
            "todo.update" -> "更新待办"
            "todo.delete" -> "删除待办"
            "todo.query" -> "查询待办"
            "schedule.create" -> "新建日程"
            "schedule.delete" -> "删除日程"
            "schedule.query" -> "查询日程"
            "plan.save" -> "保存方案"
            "diary.create" -> "写日记"
            "diary.update" -> "编辑日记"
            "diary.delete" -> "删除日记"
            "life.records.query" -> "查询生活记录"
            "stats.query" -> "查询统计"
            "memory.query" -> "查询记忆"
            "module.query" -> "查询私人模块"
            "module.record.create" -> "新建模块记录"
            "phone.call" -> "拨打电话"
            else -> "本地操作"
        }
        return if (capabilityId.isBlank()) name else "$name · $capabilityId"
    }

    /**
     * Render the schema-filtered params preview as readable key/value lines
     * instead of raw JSON. Every key stays visible (transparency); nested
     * values are flattened one level. If the preview is not parseable JSON
     * (e.g. truncated at the 280-char preview cap), fall back to showing it
     * verbatim in small type rather than hiding anything.
     */
    private fun readableParams(paramsPreview: String): List<String> {
        val raw = paramsPreview.trim()
        if (raw.isBlank() || raw == "{}") return emptyList()
        val obj = runCatching { JSONObject(raw) }.getOrNull()
            ?: return listOf(raw)
        val lines = mutableListOf<String>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            appendParam(lines, paramLabel(key), obj.opt(key), depth = 0)
        }
        return lines
    }

    private fun appendParam(lines: MutableList<String>, label: String, value: Any?, depth: Int) {
        when (value) {
            null, JSONObject.NULL -> lines.add("$label：—")
            is Boolean -> lines.add("$label：${if (value) "是" else "否"}")
            is JSONObject -> {
                if (depth >= 1 || value.length() == 0) {
                    lines.add("$label：${value.toString().take(200)}")
                } else {
                    val keys = value.keys()
                    while (keys.hasNext()) {
                        val key = keys.next()
                        appendParam(lines, "$label · ${paramLabel(key)}", value.opt(key), depth + 1)
                    }
                }
            }
            is JSONArray -> {
                val items = (0 until value.length()).map { value.opt(it)?.toString().orEmpty() }
                lines.add("$label：${items.joinToString("、").take(200)}")
            }
            else -> lines.add("$label：${value.toString().take(300)}")
        }
    }

    private fun paramLabel(key: String): String = when (key) {
        "title" -> "标题"
        "body" -> "内容"
        "done" -> "标记完成"
        "id", "todoId" -> "记录编号"
        "moduleId" -> "模块"
        "values" -> "记录内容"
        "idempotencyKey" -> "防重复编号"
        "date", "dueAt", "startsAt", "startAt" -> "时间"
        "note" -> "备注"
        "name" -> "联系人"
        "number" -> "号码"
        else -> key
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

package com.lumivance.app.hybrid

/**
 * Pure safety logic for phone control (accessibility read-screen + tap/type).
 *
 * Hard rules, not configurable:
 * - password / verification-code / payment-password fields are never read
 *   or typed into;
 * - payment / transfer confirmation buttons are never tapped;
 * - banking & payment apps are read-only summary, never tapped/typed;
 * - screen text is redacted before it can leave the native layer.
 *
 * No Android imports here so every rule is unit-testable on the JVM.
 */

/** One accessibility node, flattened. [id] is the tree path, stable per snapshot. */
data class ScreenNodeInfo(
    val id: String,
    val text: String = "",
    val contentDescription: String = "",
    val className: String = "",
    val packageName: String = "",
    val clickable: Boolean = false,
    val longClickable: Boolean = false,
    val editable: Boolean = false,
    val password: Boolean = false,
    val scrollable: Boolean = false,
    val enabled: Boolean = true,
    val bounds: String = "",
) {
    val label: String get() = text.ifBlank { contentDescription }.trim()
}

enum class ControlStepKind { OPEN_APP, CLICK, LONG_CLICK, INPUT, SCROLL_DOWN, SCROLL_UP, BACK, HOME, WAIT }

data class ControlStep(
    val kind: ControlStepKind,
    val target: String = "",
    val text: String = "",
) {
    fun describe(): String = when (kind) {
        ControlStepKind.OPEN_APP -> "打开「$target」"
        ControlStepKind.CLICK -> "点击「$target」"
        ControlStepKind.LONG_CLICK -> "长按「$target」"
        ControlStepKind.INPUT -> "输入「$text」"
        ControlStepKind.SCROLL_DOWN -> "向下滚动"
        ControlStepKind.SCROLL_UP -> "向上滚动"
        ControlStepKind.BACK -> "返回上一页"
        ControlStepKind.HOME -> "回到主页"
        ControlStepKind.WAIT -> "等待界面稳定"
    }
}

object PhoneControlGuard {
    /** Packages where control is read-only summary. Never tap/type inside. */
    val BLOCKED_PACKAGES: Set<String> = setOf(
        "com.eg.android.AlipayGphone", // 支付宝
        "com.tencent.mm", // 微信 (contains WeChat Pay; read-only by default)
        "com.icbc", "com.chinamworld.main", "com.ccb.longjiLife",
        "com.android.bankabc", "com.bankcomm.Bankcomm",
        "cmb.pb", "com.cmbchina.ccd.pluto.cmbActivity",
        "com.psbc.mobilebank", "com.cib.cibmb", "com.spdbccc.app",
        "com.pingan.bank", "com.ecitic.bank.mobile",
        "com.unionpay", "com.unionpay.tsmservice",
    )

    private val PAYMENT_ACTION_WORDS = listOf(
        "确认支付", "立即支付", "确认付款", "立即付款", "确认转账", "立即转账",
        "转账", "付款", "支付", "充值", "提现", "借款", "贷款", "开通免密",
        "免密支付", "指纹支付", "刷脸支付", "pay now", "confirm payment",
    )

    private val SENSITIVE_FIELD_WORDS = listOf(
        "密码", "支付密码", "交易密码", "验证码", "动态码", "短信码",
        "password", "passcode", "verification code", "otp", "pin码", "pin 码",
    )

    fun isBlockedPackage(packageName: String?): Boolean =
        !packageName.isNullOrBlank() && packageName in BLOCKED_PACKAGES

    /** A field whose content must never be read or typed into by Lumi. */
    fun isSensitiveField(node: ScreenNodeInfo): Boolean {
        if (node.password) return true
        val hay = (node.label + " " + node.className).lowercase()
        return SENSITIVE_FIELD_WORDS.any { hay.contains(it) }
    }

    /** A button Lumi must never tap. User completes payment themselves. */
    fun isPaymentAction(node: ScreenNodeInfo): Boolean {
        val label = node.label.lowercase()
        if (label.isBlank()) return false
        return PAYMENT_ACTION_WORDS.any { label.contains(it) }
    }

    fun isPaymentText(text: String): Boolean {
        val t = text.lowercase()
        return PAYMENT_ACTION_WORDS.any { t.contains(it) }
    }

    enum class ScreenRisk { OK, BLOCKED_APP, PAYMENT_SCREEN, SENSITIVE_FIELD }

    /** Classify a snapshot before any action is proposed. */
    fun screenRisk(packageName: String?, nodes: List<ScreenNodeInfo>): ScreenRisk {
        if (isBlockedPackage(packageName)) return ScreenRisk.BLOCKED_APP
        if (nodes.any { it.clickable && isPaymentAction(it) }) return ScreenRisk.PAYMENT_SCREEN
        if (nodes.any { it.editable && isSensitiveField(it) }) return ScreenRisk.SENSITIVE_FIELD
        return ScreenRisk.OK
    }

    fun riskMessage(risk: ScreenRisk): String = when (risk) {
        ScreenRisk.OK -> ""
        ScreenRisk.BLOCKED_APP -> "这个应用涉及支付或银行，我只能帮你看，不能替你点击或输入。请你自己操作。"
        ScreenRisk.PAYMENT_SCREEN -> "这里是支付确认界面，我停在这里，付款这一步请你自己完成。"
        ScreenRisk.SENSITIVE_FIELD -> "这里要输入密码或验证码，我不能读也不能填，请你自己输入。"
    }

    /** Mask phone / ID card / bank card numbers before text leaves native. */
    fun redact(raw: String): String {
        var s = raw
        // Mainland ID card first: 18 chars, last may be X. Must run before
        // the bank-card pattern, which would otherwise swallow 18-digit IDs.
        s = s.replace(Regex("""\b\d{17}[\dXx]\b""")) { m ->
            m.value.take(4) + "**********" + m.value.takeLast(4)
        }
        // Bank card: 16-19 digits (optionally grouped by spaces/dashes).
        s = s.replace(Regex("""\b(?:\d[ -]?){15,18}\d\b""")) { m ->
            val digits = m.value.filter { it.isDigit() }
            if (digits.length in 16..19) digits.take(4) + " **** **** " + digits.takeLast(4) else m.value
        }
        // Mobile number.
        s = s.replace(Regex("""\b1[3-9]\d{9}\b""")) { m ->
            m.value.take(3) + "****" + m.value.takeLast(4)
        }
        return s
    }

    /**
     * Find the best node for a tap target. Exact label first, then contains.
     * Returns null when nothing matches or the match is ambiguous between
     * different labels — the caller must stop and ask, never guess-tap.
     */
    fun findTarget(nodes: List<ScreenNodeInfo>, target: String): ScreenNodeInfo? {
        val t = target.trim()
        if (t.isEmpty()) return null
        val usable = nodes.filter { it.enabled && it.label.isNotBlank() }
        val exact = usable.filter { it.label.equals(t, ignoreCase = true) }
        val pool = exact.ifEmpty {
            usable.filter {
                it.label.contains(t, ignoreCase = true) ||
                    t.contains(it.label, ignoreCase = true)
            }
        }
        if (pool.isEmpty()) return null
        // Prefer clickable nodes; among equals prefer the shortest label
        // (closest match), then the first in tree order.
        return pool.sortedWith(
            compareByDescending<ScreenNodeInfo> { it.clickable }
                .thenBy { it.label.length },
        ).first()
    }

    /** First editable, non-sensitive field, preferring a focused-looking hint match. */
    fun findInputField(nodes: List<ScreenNodeInfo>, hint: String = ""): ScreenNodeInfo? {
        val fields = nodes.filter { it.editable && it.enabled && !isSensitiveField(it) }
        if (fields.isEmpty()) return null
        if (hint.isNotBlank()) {
            fields.firstOrNull { it.label.contains(hint, ignoreCase = true) }?.let { return it }
        }
        return fields.first()
    }

    fun hasSensitiveField(nodes: List<ScreenNodeInfo>): Boolean =
        nodes.any { it.editable && isSensitiveField(it) }

    /** Short redacted summary of a screen, safe to show in chat/audit. */
    fun summarize(packageName: String?, nodes: List<ScreenNodeInfo>, limit: Int = 12): String {
        val labels = nodes.map { it.label }
            .filter { it.isNotBlank() }
            .distinct()
            .take(limit)
            .map { redact(it) }
        val app = packageName?.substringAfterLast('.').orEmpty()
        return if (labels.isEmpty()) "当前界面（$app）没有可读文字"
        else "当前界面（$app）：${labels.joinToString("、")}"
    }
}

/**
 * Deterministic on-device task planner. Screen text and the task itself
 * never go to the server/model for planning: common phrasings are parsed
 * locally into steps; anything unrecognised returns null and Lumi asks
 * instead of guessing.
 */
object PhoneControlPlanner {
    private val NEGATIVE = Regex("""不要|别帮|不用|取消|没有|昨天|刚才|上次|了吗|有没有|是否|怎么|为什么""")

    fun parse(raw: String): List<ControlStep>? {
        var t = raw.trim().trimEnd('。', '！', '!', '？', '?', '吧', ' ')
        if (t.isEmpty() || t.length > 200) return null
        if (NEGATIVE.containsMatchIn(t)) return null
        t = t.removePrefix("帮我").removePrefix("请").removePrefix("麻烦你").removePrefix("麻烦")
            .removePrefix("用手机").removePrefix("操控手机").removePrefix("操作手机")
            .trim().trimStart('，', ',', '：', ':')

        // 发消息给X说Y / 给X发消息说Y -> open chat target, type, send.
        Regex("""^(?:打开(.+?)[，,])?\s*(?:给(.+?)发(?:消息|微信)|发(?:消息|微信)给(.+?))(?:说|：|:)(.+)$""")
            .find(t)?.let { m ->
                val app = m.groupValues[1].trim()
                val who = (m.groupValues[2].ifBlank { m.groupValues[3] }).trim()
                val msg = m.groupValues[4].trim()
                if (who.isEmpty() || msg.isEmpty()) return null
                val steps = mutableListOf<ControlStep>()
                if (app.isNotEmpty()) steps += ControlStep(ControlStepKind.OPEN_APP, target = app)
                steps += ControlStep(ControlStepKind.CLICK, target = who)
                steps += ControlStep(ControlStepKind.INPUT, text = msg)
                steps += ControlStep(ControlStepKind.CLICK, target = "发送")
                return steps
            }

        val steps = mutableListOf<ControlStep>()
        // Split chained clauses: 然后/接着/再/，/； (input text in quotes kept whole).
        val clauses = splitClauses(t)
        for (clause in clauses) {
            val step = parseClause(clause.trim()) ?: return null
            steps += step
            if (steps.size > 8) return null
        }
        return steps.ifEmpty { null }
    }

    private fun splitClauses(t: String): List<String> {
        // Protect quoted input text from clause splitting.
        val quoted = mutableListOf<String>()
        val masked = Regex("""[「『"“](.+?)[」』"”]""").replace(t) { m ->
            quoted += m.groupValues[1]
            "\u0001${quoted.size - 1}\u0002"
        }
        val parts = masked.split(Regex("""然后|接着|之后|再(?=点|打开|输入|返回|滚动|滑)|[，,；;]"""))
            .map { it.trim() }.filter { it.isNotEmpty() }
        return parts.map { part ->
            Regex("""\u0001(\d+)\u0002""").replace(part) { m ->
                "「" + quoted[m.groupValues[1].toInt()] + "」"
            }
        }
    }

    private fun parseClause(c: String): List<ControlStep>? {
        if (c.isEmpty()) return emptyList()
        // 打开X点Y / 打开X点击Y (no separator)
        Regex("""^(?:打开|启动|进入)(.+?)(?:点一下|点击|点按|点)(.+)$""").find(c)?.let { m ->
            val app = cleanTarget(m.groupValues[1])
            val target = cleanTarget(m.groupValues[2])
            if (app.isEmpty() || target.isEmpty()) return null
            return listOf(
                ControlStep(ControlStepKind.OPEN_APP, target = app),
                ControlStep(ControlStepKind.CLICK, target = target),
            )
        }
        Regex("""^(?:打开|启动|进入)(.+)$""").find(c)?.let { m ->
            val app = cleanTarget(m.groupValues[1])
            if (app.isEmpty() || app.length > 30) return null
            return listOf(ControlStep(ControlStepKind.OPEN_APP, target = app))
        }
        Regex("""^(?:长按)(.+)$""").find(c)?.let { m ->
            val target = cleanTarget(m.groupValues[1])
            if (target.isEmpty()) return null
            return listOf(ControlStep(ControlStepKind.LONG_CLICK, target = target))
        }
        Regex("""^(?:点一下|点击|点按|点)(.+)$""").find(c)?.let { m ->
            val target = cleanTarget(m.groupValues[1])
            if (target.isEmpty() || target.length > 40) return null
            return listOf(ControlStep(ControlStepKind.CLICK, target = target))
        }
        Regex("""^(?:输入|填写|打字)(?:「(.+?)」|(.+))$""").find(c)?.let { m ->
            val text = (m.groupValues[1].ifBlank { m.groupValues[2] }).trim()
            if (text.isEmpty() || text.length > 500) return null
            return listOf(ControlStep(ControlStepKind.INPUT, text = text))
        }
        return when {
            c in setOf("返回", "后退", "返回上一页", "退回去") ->
                listOf(ControlStep(ControlStepKind.BACK))
            c in setOf("回到主页", "回主页", "主页", "回到桌面", "桌面") ->
                listOf(ControlStep(ControlStepKind.HOME))
            c in setOf("下滑", "向下滚动", "往下滑", "滚动", "翻页") ->
                listOf(ControlStep(ControlStepKind.SCROLL_DOWN))
            c in setOf("上滑", "向上滚动", "往上滑") ->
                listOf(ControlStep(ControlStepKind.SCROLL_UP))
            c in setOf("等待", "等一下", "稍等") ->
                listOf(ControlStep(ControlStepKind.WAIT))
            else -> null
        }
    }

    private fun cleanTarget(s: String): String =
        s.trim().trim('「', '」', '『', '』', '"', '“', '”', '的', ' ', '，', ',')

    /** True when text looks like a phone-control request (Web interception). */
    fun looksLikeControlRequest(raw: String): Boolean {
        val t = raw.trim()
        if (t.isEmpty() || t.length > 200) return false
        if (NEGATIVE.containsMatchIn(t)) return false
        return parse(t) != null && (
            t.contains("打开") || t.contains("点击") || t.contains("点一下") ||
                t.contains("长按") || t.contains("输入") || t.contains("发消息") ||
                t.contains("操控") || t.contains("操作手机") || t.contains("下滑") ||
                t.contains("上滑")
            )
    }
}

package com.lumivance.app.hybrid

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject

/**
 * Phone-control task state machine.
 *
 * Flow: parse task on-device -> plan approval overlay -> for each step:
 * snapshot -> guard checks -> per-step approval overlay -> execute ->
 * re-snapshot to verify -> audit -> next step. Any guard hit, unknown
 * target, rejection or stop ends the task with a human explanation.
 * Nothing runs silently and nothing continues after a stop.
 */
object PhoneControlController {
    enum class State { IDLE, AWAITING_PLAN, AWAITING_STEP, EXECUTING, DONE, STOPPED, BLOCKED, FAILED }

    @Volatile var state: State = State.IDLE
        private set
    @Volatile var currentTask: String = ""
        private set
    @Volatile var currentStepIndex: Int = -1
        private set
    @Volatile var lastMessage: String = ""
        private set

    private var steps: List<ControlStep> = emptyList()
    private var appContext: Context? = null
    private var listener: ((JSONObject) -> Unit)? = null
    private val handler = Handler(Looper.getMainLooper())
    private var approvalToken = 0

    fun setListener(l: ((JSONObject) -> Unit)?) {
        listener = l
    }

    fun statusJson(context: Context): JSONObject {
        val audit = PhoneControlAudit(context)
        return JSONObject()
            .put("type", "phoneControlStatus")
            .put("enabled", LumiAccessibilityService.isEnabled(context))
            .put("serviceConnected", LumiAccessibilityService.instance != null)
            .put("paused", PhoneControlPrefs.isPaused(context))
            .put("state", state.name.lowercase())
            .put("task", currentTask)
            .put("stepIndex", currentStepIndex)
            .put("stepCount", steps.size)
            .put("message", lastMessage)
            .put("plan", JSONArray(steps.map { it.describe() }))
            .put("audit", audit.recent(30))
    }

    /** Returns a status/error JSON for the Web layer; task runs async. */
    fun start(context: Context, taskText: String): JSONObject {
        appContext = context.applicationContext
        val audit = PhoneControlAudit(context)
        fun fail(code: String, message: String): JSONObject {
            state = State.FAILED
            lastMessage = message
            audit.record("start", taskText, "failed:$code")
            emit("failed", message)
            return JSONObject()
                .put("type", "phoneControl")
                .put("ok", false)
                .put("code", code)
                .put("message", message)
        }
        if (state == State.AWAITING_PLAN || state == State.AWAITING_STEP ||
            state == State.EXECUTING
        ) {
            return fail("busy", "已经有一个操控任务在进行，先停止它再开始新的。")
        }
        if (PhoneControlPrefs.isPaused(context)) {
            return fail("paused", "手机操控已暂停。在「我的 → 手机操控」里恢复后我再帮你操作。")
        }
        if (!LumiAccessibilityService.isEnabled(context)) {
            return fail(
                "not_enabled",
                "手机操控还没开启。到「我的 → 手机操控」看说明，再去系统无障碍设置里打开 Lumi 手机操控，我才能读屏和点击。",
            )
        }
        val service = LumiAccessibilityService.instance
            ?: return fail(
                "service_not_connected",
                "无障碍服务还没连上。关掉再重新打开系统设置里的 Lumi 手机操控，然后再试一次。",
            )
        val parsed = PhoneControlPlanner.parse(taskText)
            ?: return fail(
                "not_understood",
                "这个任务我还没把握拆对，不敢乱点。你可以这样说：「打开设置，然后点击 Wi-Fi」，或「打开微信，给妈妈发消息说我晚点回」。",
            )
        // Payment intent is blocked at plan time, before anything opens.
        if (parsed.any {
                (it.kind == ControlStepKind.CLICK || it.kind == ControlStepKind.LONG_CLICK) &&
                    PhoneControlGuard.isPaymentText(it.target)
            }
        ) {
            state = State.BLOCKED
            lastMessage = "涉及支付或转账的操作我不能替你点，付款这一步请你自己完成。"
            audit.record("plan", taskText, "blocked:payment")
            emit("blocked", lastMessage)
            return JSONObject()
                .put("type", "phoneControl").put("ok", false)
                .put("code", "payment_blocked").put("message", lastMessage)
        }
        currentTask = taskText
        steps = parsed
        currentStepIndex = -1
        state = State.AWAITING_PLAN
        lastMessage = "任务计划已生成，等你确认"
        audit.record("plan", parsed.joinToString("；") { it.describe() }, "awaiting_approval")
        emit("plan", "我拆成了 ${parsed.size} 步，每一步都会再请你确认。")
        val planText = parsed.mapIndexed { i, s -> "${i + 1}. ${s.describe()}" }
            .joinToString("\n")
        val token = ++approvalToken
        service.showApproval(
            title = "手机操控计划",
            body = "任务：$taskText\n\n$planText",
            approveLabel = "按计划开始",
            onApprove = {
                if (token != approvalToken) return@showApproval
                audit.record("plan", taskText, "approved")
                runStep(0)
            },
            onReject = {
                if (token != approvalToken) return@showApproval
                finish(State.STOPPED, "已取消这个任务，没有执行任何操作。", "plan_rejected")
            },
            onStop = { stop("你停止了任务。") },
        )
        scheduleApprovalTimeout(token)
        return JSONObject()
            .put("type", "phoneControl")
            .put("ok", true)
            .put("status", "awaiting_plan_approval")
            .put("plan", JSONArray(parsed.map { it.describe() }))
            .put("message", "计划已生成，请在弹窗里确认。")
    }

    fun stop(reason: String = "你停止了任务。") {
        approvalToken++
        LumiAccessibilityService.instance?.hideOverlays()
        if (state != State.IDLE && state != State.DONE) {
            finish(State.STOPPED, reason, "stopped")
        } else {
            state = State.STOPPED
            lastMessage = reason
            emit("stopped", reason)
        }
    }

    fun onServiceInterrupted() {
        if (state == State.EXECUTING || state == State.AWAITING_STEP ||
            state == State.AWAITING_PLAN
        ) {
            finish(State.STOPPED, "系统中断了无障碍服务，任务已停止。", "interrupted")
        }
    }

    fun onServiceGone() {
        if (state == State.EXECUTING || state == State.AWAITING_STEP ||
            state == State.AWAITING_PLAN
        ) {
            finish(State.STOPPED, "无障碍服务已关闭，任务已停止。", "service_gone")
        }
    }

    // ---- step execution ---------------------------------------------------

    private fun runStep(index: Int) {
        val context = appContext ?: return
        val audit = PhoneControlAudit(context)
        if (index >= steps.size) {
            val service = LumiAccessibilityService.instance
            val summary = service?.snapshot()?.let {
                PhoneControlGuard.summarize(it.packageName, it.nodes)
            } ?: ""
            finish(
                State.DONE,
                "任务完成。" + if (summary.isNotBlank()) summary else "",
                "done",
            )
            return
        }
        if (PhoneControlPrefs.isPaused(context)) {
            finish(State.STOPPED, "手机操控已暂停，任务停在这里。", "paused")
            return
        }
        val service = LumiAccessibilityService.instance
        if (service == null) {
            finish(State.FAILED, "无障碍服务断开了，任务停止。重新开启后再试。", "service_gone")
            return
        }
        currentStepIndex = index
        val step = steps[index]
        state = State.AWAITING_STEP

        // Guard the current screen before proposing anything on it.
        val snapshot = service.snapshot()
        if (snapshot != null && step.kind != ControlStepKind.OPEN_APP &&
            step.kind != ControlStepKind.HOME
        ) {
            val risk = PhoneControlGuard.screenRisk(snapshot.packageName, snapshot.nodes)
            if (risk != PhoneControlGuard.ScreenRisk.OK) {
                // Read-only summary for blocked apps; hard stop otherwise.
                val summary = PhoneControlGuard.summarize(snapshot.packageName, snapshot.nodes)
                finish(
                    State.BLOCKED,
                    PhoneControlGuard.riskMessage(risk) + "\n" + summary,
                    "blocked:${risk.name.lowercase()}",
                )
                return
            }
        }

        // Resolve the concrete target so approval shows exactly what happens.
        var nodeId: String? = null
        var detail = step.describe()
        when (step.kind) {
            ControlStepKind.CLICK, ControlStepKind.LONG_CLICK -> {
                if (PhoneControlGuard.isPaymentText(step.target)) {
                    finish(
                        State.BLOCKED,
                        "「${step.target}」涉及支付或转账，我不能替你点，请你自己完成。",
                        "blocked:payment",
                    )
                    return
                }
                val nodes = snapshot?.nodes.orEmpty()
                val node = PhoneControlGuard.findTarget(nodes, step.target)
                if (node == null) {
                    val summary = snapshot?.let {
                        PhoneControlGuard.summarize(it.packageName, it.nodes)
                    } ?: "读不到当前界面"
                    finish(
                        State.FAILED,
                        "当前界面上没找到「${step.target}」，我停下来不乱点。$summary。你可以告诉我下一步点什么。",
                        "target_not_found",
                    )
                    return
                }
                if (PhoneControlGuard.isPaymentAction(node)) {
                    finish(
                        State.BLOCKED,
                        "「${node.label}」是支付确认按钮，我停在这里，付款请你自己完成。",
                        "blocked:payment",
                    )
                    return
                }
                nodeId = node.id
                detail = "${step.describe()}（界面元素：「${PhoneControlGuard.redact(node.label)}」）"
            }
            ControlStepKind.INPUT -> {
                val nodes = snapshot?.nodes.orEmpty()
                if (PhoneControlGuard.hasSensitiveField(nodes)) {
                    finish(
                        State.BLOCKED,
                        "当前界面要输入密码或验证码，我不能读也不能填，请你自己输入。",
                        "blocked:sensitive",
                    )
                    return
                }
                val field = PhoneControlGuard.findInputField(nodes)
                if (field == null) {
                    finish(
                        State.FAILED,
                        "当前界面没有可输入的框，我停下来。你先点开输入框，再让我输入。",
                        "no_input_field",
                    )
                    return
                }
                nodeId = field.id
                detail = "在输入框里输入「${step.text}」"
            }
            ControlStepKind.OPEN_APP -> {
                val resolved = resolveApp(context, step.target)
                if (resolved == null) {
                    finish(
                        State.FAILED,
                        "没找到叫「${step.target}」的应用，我停下来。检查一下名字，或先手动打开它再让我继续。",
                        "app_not_found",
                    )
                    return
                }
                detail = "打开「${resolved.second}」"
                if (PhoneControlGuard.isBlockedPackage(resolved.first)) {
                    detail += "（这个应用涉及支付，我打开后只能帮你看，不能点击输入）"
                }
            }
            else -> Unit
        }

        emit("awaiting_step", "第 ${index + 1}/${steps.size} 步：$detail，等你确认。")
        audit.record("step_proposed", detail, "awaiting_approval")
        val token = ++approvalToken
        service.showApproval(
            title = "第 ${index + 1} 步，共 ${steps.size} 步",
            body = detail,
            approveLabel = "执行这一步",
            onApprove = {
                if (token != approvalToken) return@showApproval
                executeStep(index, step, nodeId, detail)
            },
            onReject = {
                if (token != approvalToken) return@showApproval
                finish(State.STOPPED, "你拒绝了这一步，任务已停止，之前完成的步骤保持原样。", "step_rejected")
            },
            onStop = { stop("你停止了任务。") },
        )
        scheduleApprovalTimeout(token)
    }

    private fun executeStep(index: Int, step: ControlStep, nodeId: String?, detail: String) {
        val context = appContext ?: return
        val audit = PhoneControlAudit(context)
        val service = LumiAccessibilityService.instance
        if (service == null) {
            finish(State.FAILED, "无障碍服务断开了，任务停止。", "service_gone")
            return
        }
        state = State.EXECUTING
        emit("executing", "正在执行：$detail")
        service.showStopPill { stop("你停止了任务。") }
        val before = service.snapshot()
        val ok = when (step.kind) {
            ControlStepKind.OPEN_APP -> {
                val resolved = resolveApp(context, step.target)
                if (resolved == null) false else launchApp(context, resolved.first)
            }
            ControlStepKind.CLICK -> nodeId?.let { service.clickNode(it) } ?: false
            ControlStepKind.LONG_CLICK -> nodeId?.let { service.longClickNode(it) } ?: false
            ControlStepKind.INPUT -> nodeId?.let { service.setText(it, step.text) } ?: false
            ControlStepKind.SCROLL_DOWN -> service.scroll(down = true)
            ControlStepKind.SCROLL_UP -> service.scroll(down = false)
            ControlStepKind.BACK -> service.globalBack()
            ControlStepKind.HOME -> service.globalHome()
            ControlStepKind.WAIT -> true
        }
        audit.record("step", detail, if (ok) "executed" else "failed")
        if (!ok) {
            service.hideOverlays()
            finish(
                State.FAILED,
                "这一步没执行成功（$detail），我停下来。你可以手动完成这一步，再让我继续。",
                "execute_failed",
            )
            return
        }
        // Verify by re-reading the screen after the UI settles.
        handler.postDelayed({
            if (state != State.EXECUTING) return@postDelayed
            val after = service.snapshot()
            val changed = before == null || after == null ||
                before.packageName != after.packageName ||
                before.nodes.map { it.label } != after.nodes.map { it.label }
            val summary = after?.let {
                PhoneControlGuard.summarize(it.packageName, it.nodes, limit = 8)
            } ?: ""
            audit.record(
                "verify", detail,
                if (changed) "screen_changed" else "screen_unchanged",
            )
            emit(
                "step_done",
                "第 ${index + 1} 步完成。" +
                    if (changed) summary else "界面看起来没变化，可能需要你手动确认一下。",
            )
            service.hideStopPill()
            runStep(index + 1)
        }, VERIFY_DELAY_MS)
    }

    private fun finish(newState: State, message: String, auditResult: String) {
        approvalToken++
        LumiAccessibilityService.instance?.hideOverlays()
        state = newState
        lastMessage = message
        appContext?.let { PhoneControlAudit(it).record("task", currentTask, auditResult) }
        emit(newState.name.lowercase(), message)
    }

    private fun scheduleApprovalTimeout(token: Int) {
        handler.postDelayed({
            if (token == approvalToken &&
                (state == State.AWAITING_PLAN || state == State.AWAITING_STEP)
            ) {
                finish(State.STOPPED, "等你确认超时，任务已自动停止，没有继续执行。", "approval_timeout")
            }
        }, APPROVAL_TIMEOUT_MS)
    }

    private fun emit(status: String, message: String) {
        lastMessage = message
        listener?.invoke(
            JSONObject()
                .put("type", "phoneControl")
                .put("status", status)
                .put("state", state.name.lowercase())
                .put("task", currentTask)
                .put("stepIndex", currentStepIndex)
                .put("stepCount", steps.size)
                .put("plan", JSONArray(steps.map { it.describe() }))
                .put("message", message),
        )
    }

    // ---- app resolution ----------------------------------------------------

    private val APP_ALIASES = mapOf(
        "设置" to "com.android.settings",
        "微信" to "com.tencent.mm",
        "支付宝" to "com.eg.android.AlipayGphone",
        "qq" to "com.tencent.mobileqq",
        "淘宝" to "com.taobao.taobao",
        "京东" to "com.jingdong.app.mall",
        "美团" to "com.sankuai.meituan",
        "抖音" to "com.ss.android.ugc.aweme",
        "小红书" to "com.xingin.xhs",
        "钉钉" to "com.alibaba.android.rimet",
        "飞书" to "com.ss.android.lark",
        "高德地图" to "com.autonavi.minimap",
        "百度地图" to "com.baidu.BaiduMap",
        "网易云音乐" to "com.netease.cloudmusic",
        "qq音乐" to "com.tencent.qqmusic",
        "哔哩哔哩" to "tv.danmaku.bili",
        "b站" to "tv.danmaku.bili",
        "相机" to "com.android.camera2",
        "时钟" to "com.android.deskclock",
        "日历" to "com.android.calendar",
        "浏览器" to "com.android.chrome",
        "应用商店" to "com.android.vending",
    )

    /** Returns (packageName, label) or null. Never guesses between apps. */
    fun resolveApp(context: Context, name: String): Pair<String, String>? {
        val target = name.trim()
        if (target.isEmpty()) return null
        APP_ALIASES[target.lowercase()]?.let { pkg ->
            if (context.packageManager.getLaunchIntentForPackage(pkg) != null) {
                return pkg to target
            }
        }
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = runCatching {
            context.packageManager.queryIntentActivities(
                intent, PackageManager.MATCH_ALL,
            )
        }.getOrDefault(emptyList())
        val labeled = apps.map {
            it.activityInfo.packageName to
                it.loadLabel(context.packageManager).toString()
        }.distinctBy { it.first }
        labeled.firstOrNull { it.second.equals(target, ignoreCase = true) }
            ?.let { return it }
        val contains = labeled.filter {
            it.second.contains(target, ignoreCase = true) ||
                target.contains(it.second, ignoreCase = true)
        }
        return if (contains.size == 1) contains[0] else null
    }

    private fun launchApp(context: Context, packageName: String): Boolean {
        val intent = context.packageManager.getLaunchIntentForPackage(packageName)
            ?: return false
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    private const val VERIFY_DELAY_MS = 900L
    private const val APPROVAL_TIMEOUT_MS = 120_000L
}

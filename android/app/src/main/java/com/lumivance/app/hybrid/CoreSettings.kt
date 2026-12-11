package com.lumivance.app.hybrid

import android.graphics.Typeface
import android.os.Build
import android.text.InputType
import android.view.Gravity
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import com.lumivance.app.data.ServerApi
import com.lumivance.app.data.ServiceConnection
import com.lumivance.app.identity.IdentityApi
import com.lumivance.app.identity.IdentityHttpException
import com.lumivance.app.identity.LocalLockStore
import com.lumivance.app.identity.SecureSessionStore
import org.json.JSONObject
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.URL

/** Native settings own credential input. The WebView can only request that settings open. */
internal class CoreSettings(
    private val activity: ComponentActivity,
    private val lock: LocalLockStore,
) {
    private val store = SecureSessionStore(activity.applicationContext)
    private val base = ServiceConnection.baseUrl

    private fun dp(v: Float) = Ll4NativeStyle.dp(activity, v)

    private fun health(): JSONObject {
        val conn = ServiceConnection.open(URL("$base/health"))
        try {
            conn.connectTimeout = 3000
            conn.readTimeout = 4000
            check(conn.responseCode == 200)
            return JSONObject(conn.inputStream.bufferedReader().use { it.readText() }).also {
                check(it.optString("service") == "lumivance-server" && it.optString("status") == "ok")
            }
        } finally {
            conn.disconnect()
        }
    }

    /** Readable key/value rows on a soft LL4 panel instead of a plain text block. */
    private fun infoPanel(rows: List<Pair<String, String>>): LinearLayout =
        LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            background = Ll4NativeStyle.rounded(
                activity, Ll4NativeStyle.BG, 18f, Ll4NativeStyle.LINE,
            )
            setPadding(dp(16f), dp(12f), dp(16f), dp(12f))
            rows.forEachIndexed { index, (label, value) ->
                addView(LinearLayout(activity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(0, dp(7f), 0, dp(7f))
                    addView(TextView(activity).apply {
                        text = label
                        textSize = 13f
                        setTextColor(Ll4NativeStyle.MUTED)
                    }, LinearLayout.LayoutParams(dp(56f), LinearLayout.LayoutParams.WRAP_CONTENT))
                    addView(TextView(activity).apply {
                        text = value
                        textSize = 14f
                        setTextColor(Ll4NativeStyle.INK)
                    }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
                })
                if (index < rows.lastIndex) {
                    addView(android.view.View(activity).apply {
                        setBackgroundColor(Ll4NativeStyle.LINE)
                    }, LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT, dp(1f),
                    ))
                }
            }
        }

    fun connection(result: String? = null) {
        if (lock.requiresPrompt()) return
        val session = store.read()
        val identity = when {
            session == null -> "请重新进入身份中心"
            session.source == "local_offline" -> "本地离线访客"
            session.kind == "guest" -> "服务端访客"
            else -> "账户"
        }
        val device = listOf(Build.MODEL, Build.DEVICE, Build.FINGERPRINT)
            .any { it.contains("emulator", true) || it.contains("generic", true) || it.contains("mumu", true) }
        val transport = when (URL(base).host) {
            "10.0.2.2" -> "模拟器宿主机"
            "127.0.0.1" -> "本机回环（开发连接使用 ADB reverse）"
            else -> "HTTPS 服务"
        }
        val offline = session?.source == "local_offline"
        Ll4Dialog.show(
            activity,
            title = "服务连接",
            message = result ?: "尚未检查服务",
            content = infoPanel(
                listOf(
                    "身份" to identity,
                    "设备" to if (device) "模拟器" else Build.MODEL,
                    "连接" to transport,
                ),
            ),
            actions = listOf(
                Ll4Dialog.Action("测试连接", primary = true) { probe(false); true },
                Ll4Dialog.Action(if (offline) "连接为访客" else "重试") {
                    if (offline) {
                        Ll4Dialog.show(
                            activity,
                            title = "创建服务端访客空间",
                            message = "服务器会创建独立访客空间，本机已有记录不会上传。",
                            actions = listOf(
                                Ll4Dialog.Action("取消"),
                                Ll4Dialog.Action("确认连接", primary = true) { probe(true); true },
                            ),
                        )
                    } else probe(false)
                    true
                },
                Ll4Dialog.Action("关闭"),
            ),
        )
    }

    private fun probe(connectGuest: Boolean) {
        val previous = store.read()
        work({
            val health = health()
            if (connectGuest) {
                check(previous?.source == "local_offline")
                val guest = IdentityApi(base).createGuest()
                check(store.read() == previous && !lock.requiresPrompt())
                store.write(SecureSessionStore.Session(guest.userId, guest.spaceId, guest.accessToken,
                    guest.refreshToken, guest.expiresAt, guest.refreshExpiresAt, guest.kind, "server"))
            } else if (previous?.source == "server") {
                IdentityApi(base).me(previous.accessToken)
            }
            "服务可用 · 版本 ${health.optString("version", "未提供")}"
        }) {
            if (connectGuest) activity.recreate() else connection(it)
        }
    }

    /** One model as an LL4 card row: soft icon tile, name/subtitle, status badge. */
    private fun modelRow(
        name: String,
        subtitle: String,
        badgeLabel: String,
        badgeOk: Boolean,
        selected: Boolean = false,
        onEdit: (() -> Unit)? = null,
        onClick: () -> Unit,
    ): LinearLayout = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = Ll4NativeStyle.rounded(
            activity,
            if (selected) Ll4NativeStyle.SOFT else Ll4NativeStyle.BG,
            18f,
            if (selected) Ll4NativeStyle.ACCENT else Ll4NativeStyle.LINE,
        )
        setPadding(dp(14f), dp(12f), dp(14f), dp(12f))
        minimumHeight = dp(64f)
        isClickable = true
        isFocusable = true
        contentDescription = "$name，$subtitle，$badgeLabel"
        setOnClickListener { onClick() }
        addView(TextView(activity).apply {
            text = "✦"
            textSize = 16f
            gravity = Gravity.CENTER
            setTextColor(Ll4NativeStyle.ACCENT)
            background = Ll4NativeStyle.rounded(activity, Ll4NativeStyle.SOFT, 12f)
        }, LinearLayout.LayoutParams(dp(40f), dp(40f)))
        addView(LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), 0, dp(10f), 0)
            addView(TextView(activity).apply {
                text = name
                textSize = 16f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                setTextColor(Ll4NativeStyle.INK)
            })
            addView(TextView(activity).apply {
                text = subtitle
                textSize = 12f
                setTextColor(Ll4NativeStyle.MUTED)
                setPadding(0, dp(2f), 0, 0)
            })
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        addView(Ll4Dialog.badge(
            activity, if (selected) "✓ 使用中" else badgeLabel, badgeOk || selected,
        ))
        if (onEdit != null) {
            addView(TextView(activity).apply {
                text = "编辑"
                textSize = 13f
                gravity = Gravity.CENTER
                setTextColor(Ll4NativeStyle.ACCENT)
                setPadding(dp(10f), dp(12f), dp(2f), dp(12f))
                minimumHeight = dp(48f)
                isClickable = true
                isFocusable = true
                contentDescription = "编辑$name"
                setOnClickListener { onEdit() }
            })
        }
    }

    private fun toast(text: String) {
        android.widget.Toast.makeText(activity, text, android.widget.Toast.LENGTH_SHORT).show()
    }

    /** Persist tap-to-select on the server, then reopen the list refreshed. */
    private fun selectModel(api: ServerApi, providerId: String, modelId: String, label: String) {
        work({
            api.post(
                "/v1/ai/center/route",
                JSONObject().put("providerId", providerId).put("model", modelId),
            )
        }) { route ->
            if (route.optBoolean("ok") && route.optString("model") == modelId) {
                toast("已切换到 $label")
            } else {
                toast("切换失败，仍使用原模型")
            }
            models()
        }
    }

    /** Secondary picker for built-in catalog models. */
    private fun systemModels(
        api: ServerApi,
        session: SecureSessionStore.Session,
        system: JSONObject,
        route: JSONObject?,
    ) {
        val models = system.optJSONArray("models")
        val names = (0 until (models?.length() ?: 0)).mapNotNull { models?.optString(it) }
            .filter { it.isNotBlank() }
            .ifEmpty { listOf(system.optString("defaultModel").ifBlank { "系统默认" }) }
        val current = if (route?.optString("providerId") == "system.env") {
            route.optString("model")
        } else ""
        val list = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: android.app.Dialog? = null
        names.forEach { name ->
            val row = modelRow(
                name,
                if (name == system.optString("defaultModel")) "内置模型 · 系统默认" else "内置模型",
                "已连接", badgeOk = true, selected = name == current,
            ) {
                dialog?.dismiss()
                if (name == current) { models(); return@modelRow }
                if (name == system.optString("defaultModel")) {
                    selectModel(api, "system.env", name, name); return@modelRow
                }
                // Unverified catalog models are tested before switching.
                work({
                    runCatching {
                        api.post(
                            "/v1/ai/center/providers/system.env/test",
                            JSONObject().put("model", name),
                        ).optBoolean("ok")
                    }.getOrDefault(false)
                }) { ok ->
                    if (ok) selectModel(api, "system.env", name, name)
                    else {
                        Ll4Dialog.show(
                            activity,
                            title = "模型验证失败",
                            message = "$name 暂时不可用，未切换，仍使用原模型。",
                            actions = listOf(Ll4Dialog.Action("知道了", primary = true) { models(); true }),
                        )
                    }
                }
            }
            list.addView(row, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { if (list.childCount > 0) topMargin = dp(10f) })
        }
        dialog = Ll4Dialog.show(
            activity,
            title = "选择内置模型",
            message = "点哪行就用哪个，切换后对话立即走该模型。",
            content = list,
            actions = listOf(Ll4Dialog.Action("返回", ghost = true) { models(); true }),
        )
    }

    fun models() {
        if (lock.requiresPrompt()) return
        val session = store.read()
        if (session?.source != "server") {
            connection("请先连接服务端访客空间，再配置模型。")
            return
        }
        val api = ServerApi(base, session.accessToken)
        work({
            val center = api.get("/v1/ai/center/providers")
            // The built-in system model lives in `system`, not in the user
            // `providers` list. Dropping it made a configured server look
            // like no model was configured at all.
            val system = center.optJSONObject("system")
            val providers = center.optJSONArray("providers")
            val models = api.get("/v1/ai/center/models").optJSONArray("userModels")
            val rows = (0 until (providers?.length() ?: 0)).mapNotNull { providers?.optJSONObject(it) }
            val configured = (0 until (models?.length() ?: 0)).mapNotNull { models?.optJSONObject(it) }
            val route = runCatching { api.get("/v1/ai/center/route") }.getOrNull()
            listOf(system, rows, configured, route)
        }) { parts ->
            @Suppress("UNCHECKED_CAST")
            val system = parts[0] as JSONObject?
            @Suppress("UNCHECKED_CAST")
            val rows = parts[1] as List<JSONObject>
            @Suppress("UNCHECKED_CAST")
            val configured = parts[2] as List<JSONObject>
            val route = parts[3] as JSONObject?
            val list = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
            var dialog: android.app.Dialog? = null
            fun addRow(row: LinearLayout) {
                list.addView(
                    row,
                    LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                    ).apply { if (list.childCount > 0) topMargin = dp(10f) },
                )
            }
            if (system != null) {
                val active = route?.optString("providerId") == "system.env"
                val model = if (active) route.optString("model")
                    else system.optString("defaultModel").ifBlank { "系统默认" }
                addRow(modelRow(
                    "内置模型", "$model · 点选具体模型", "已连接",
                    badgeOk = true, selected = active,
                ) {
                    dialog?.dismiss()
                    systemModels(api, session, system, route)
                })
            }
            rows.forEach { row ->
                val verified = row.optBoolean("lastTestOk")
                val model = configured.firstOrNull {
                    it.optString("providerId") == row.optString("id")
                }?.optString("modelId").orEmpty()
                val label = row.optString("label").ifBlank { "兼容模型" }
                val active = route?.optString("providerId") == row.optString("id") &&
                    route.optString("model") == model
                addRow(modelRow(
                    label,
                    model.ifBlank { "openai_compatible" },
                    if (verified) "已验证" else "待验证",
                    badgeOk = verified,
                    selected = active,
                    onEdit = { dialog?.dismiss(); edit(api, session, row, model) },
                ) {
                    dialog?.dismiss()
                    if (active) { models(); return@modelRow }
                    if (model.isBlank()) { edit(api, session, row, model); return@modelRow }
                    if (verified) {
                        selectModel(api, row.getString("id"), model, "$label · $model")
                    } else {
                        // Unverified: test first, switch only on success.
                        work({
                            runCatching {
                                api.post(
                                    "/v1/ai/center/providers/${row.getString("id")}/test",
                                    JSONObject().put("model", model),
                                ).optBoolean("ok")
                            }.getOrDefault(false)
                        }) { ok ->
                            if (ok) selectModel(api, row.getString("id"), model, "$label · $model")
                            else Ll4Dialog.show(
                                activity,
                                title = "模型验证失败",
                                message = "$label · $model 验证未通过，未切换，仍使用原模型。" +
                                    "可点「编辑」检查地址、模型名称和密钥。",
                                actions = listOf(
                                    Ll4Dialog.Action("知道了", primary = true) { models(); true },
                                ),
                            )
                        }
                    }
                })
            }
            if (list.childCount == 0) {
                list.addView(TextView(activity).apply {
                    text = "还没有配置模型服务，添加一个兼容模型开始使用。"
                    textSize = 14f
                    setTextColor(Ll4NativeStyle.MUTED)
                    setLineSpacing(0f, 1.4f)
                })
            }
            dialog = Ll4Dialog.show(
                activity,
                title = "AI 模型",
                message = "点哪行就用哪个模型。密钥只保存在服务端与原生安全录入中，不会出现在页面里。",
                content = list,
                actions = listOf(
                    Ll4Dialog.Action("添加兼容模型") { edit(api, session, null, ""); true },
                    Ll4Dialog.Action("关闭", ghost = true),
                ),
            )
        }
    }

    private fun edit(api: ServerApi, session: SecureSessionStore.Session, row: JSONObject?, modelId: String) {
        if (lock.requiresPrompt() || store.read() != session) return
        val fields = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        fun field(labelText: String, hint: String, value: String = ""): EditText {
            fields.addView(TextView(activity).apply {
                text = labelText
                textSize = 13f
                setTextColor(Ll4NativeStyle.MUTED)
                setPadding(dp(2f), if (fields.childCount == 0) 0 else dp(14f), 0, dp(6f))
            })
            return EditText(activity).apply {
                this.hint = hint
                setSingleLine()
                setText(value)
                textSize = 15f
                setTextColor(Ll4NativeStyle.INK)
                setHintTextColor(Ll4NativeStyle.MUTED)
                background = Ll4NativeStyle.rounded(
                    activity, Ll4NativeStyle.BG, 14f, Ll4NativeStyle.LINE,
                )
                setPadding(dp(14f), dp(12f), dp(14f), dp(12f))
                minimumHeight = dp(52f)
                fields.addView(
                    this,
                    LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                    ),
                )
            }
        }
        val label = field("服务商名称", "例如 VSEP", row?.optString("label").orEmpty())
        val url = field("HTTPS API 地址", "https://…/v1", row?.optString("baseUrl").orEmpty())
            .apply {
                isEnabled = row == null
                if (!isEnabled) alpha = 0.55f
            }
        val model = field("模型名称", "例如 MiniMax-M3.1-Flash", modelId)
        val key = field(
            "API Key",
            if (row == null) "粘贴你的 API Key" else "新 API Key（留空保留现有密钥）",
        ).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            imeOptions = EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
            // Paste must stay enabled: relay keys are long random strings users copy.
            isSaveEnabled = false
            if (Build.VERSION.SDK_INT >= 26) importantForAutofill = android.view.View.IMPORTANT_FOR_AUTOFILL_NO
        }
        val saveAndTest: () -> Boolean = save@{
            run {
                val name = label.text.toString().trim()
                val selected = model.text.toString().trim()
                val endpoint = url.text.toString().trim()
                val secret = key.text.toString().trim()
                val parsed = runCatching { URL(endpoint) }.getOrNull()
                if (name.isBlank() || selected.isBlank() || (row == null && (secret.isBlank() ||
                    parsed?.protocol != "https" || parsed.userInfo != null || parsed.host.isBlank()))
                ) {
                    model.error = "填写服务商、HTTPS 地址、模型和密钥"
                    return@save false
                }
                work({
                    check(store.read() == session && !lock.requiresPrompt())
                    val body = JSONObject().put("label", name)
                    if (secret.isNotBlank()) body.put("apiKey", secret)
                    val provider = if (row == null) {
                        api.post("/v1/ai/center/providers", body.put("kind", "openai_compatible").put("baseUrl", endpoint))
                    } else api.patch("/v1/ai/center/providers/${row.getString("id")}", body)
                    val id = provider.getString("id")
                    val test = api.post("/v1/ai/center/providers/$id/test", JSONObject().put("model", selected))
                    if (test.optBoolean("ok")) {
                        val models = api.get("/v1/ai/center/models").getJSONArray("userModels")
                        val verified = (0 until models.length()).map { models.getJSONObject(it) }
                            .first { it.optString("providerId") == id && it.optString("modelId") == test.optString("model", selected) }
                        api.post("/v1/ai/center/models/${verified.getString("id")}/role", JSONObject().put("role", "default"))
                    }
                    test.optBoolean("ok")
                }) { ok ->
                    Ll4Dialog.show(
                        activity,
                        title = if (ok) "已设为默认模型" else "模型验证失败",
                        message = if (ok) "可以打开助手开始对话。" else "请检查服务商地址、模型名称和密钥。",
                        actions = listOf(Ll4Dialog.Action("完成", primary = true)),
                    )
                }
                true
            }
        }
        val actions = mutableListOf(
            Ll4Dialog.Action("取消"),
            Ll4Dialog.Action("保存并测试", primary = true, onClick = saveAndTest),
        )
        if (row != null) {
            actions.add(Ll4Dialog.Action("删除此模型服务", danger = true) {
                Ll4Dialog.show(
                    activity,
                    title = "删除此模型服务？",
                    message = "删除后将回退到内置模型（如果已配置），此操作不能撤销。",
                    actions = listOf(
                        Ll4Dialog.Action("取消"),
                        Ll4Dialog.Action("删除", danger = true) {
                            work({
                                check(store.read() == session && !lock.requiresPrompt())
                                api.delete("/v1/ai/center/providers/${row.getString("id")}")
                            }) { models() }
                            true
                        },
                    ),
                )
                true
            })
        }
        // Stacked layout: primary first, destructive next, cancel last.
        val orderedActions = if (row == null) actions else listOf(actions[1], actions[2], actions[0])
        Ll4Dialog.show(
            activity,
            title = "个人模型配置",
            message = "模型测试会向所填服务商发送一条测试消息，可能计入服务商用量。",
            content = fields,
            actions = orderedActions,
            onDismiss = { key.text.clear() },
            secure = true,
        )
    }

    private fun <T> work(task: () -> T, done: (T) -> Unit) {
        Thread {
            val result = runCatching(task)
            activity.runOnUiThread {
                if (activity.isFinishing || activity.isDestroyed || lock.requiresPrompt()) return@runOnUiThread
                result.onSuccess(done).onFailure {
                    val reason = when (it) {
                        is ConnectException -> "无法连接，本机服务可能尚未启动。"
                        is SocketTimeoutException -> "连接超时，请检查网络和服务。"
                        is IdentityHttpException -> if (it.httpCode == 401) "身份已失效，请重新进入身份中心。" else "服务暂时不可用。"
                        else -> "操作未完成，请检查服务地址与配置后重试。"
                    }
                    Ll4Dialog.show(
                        activity,
                        title = "连接或配置未完成",
                        message = reason,
                        actions = listOf(Ll4Dialog.Action("关闭", primary = true)),
                    )
                }
            }
        }.start()
    }
}

package com.lumivance.app.hybrid

import android.app.AlertDialog
import android.os.Build
import android.text.InputType
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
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
        AlertDialog.Builder(activity)
            .setTitle("服务连接")
            .setMessage(listOf(result ?: "尚未检查服务", "身份：$identity", "设备：${if (device) "模拟器" else Build.MODEL}", "连接：$transport").joinToString("\n"))
            .setPositiveButton("测试连接") { _, _ -> probe(false) }
            .setNeutralButton(if (session?.source == "local_offline") "连接为访客" else "重试") { _, _ ->
                if (session?.source == "local_offline") {
                    AlertDialog.Builder(activity).setTitle("创建服务端访客空间")
                        .setMessage("服务器会创建独立访客空间，本机已有记录不会上传。")
                        .setPositiveButton("确认连接") { _, _ -> probe(true) }
                        .setNegativeButton("取消", null).show()
                } else probe(false)
            }
            .setNegativeButton("关闭", null)
            .show()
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
            Triple(system, rows, configured)
        }) { (system, rows, configured) ->
            val systemLabel = system?.let {
                val model = it.optString("defaultModel").ifBlank { "系统默认" }
                "内置模型 · $model · 已连接（系统默认）"
            }
            val labels = listOfNotNull(systemLabel) +
                rows.map { "${it.optString("label")} · ${if (it.optBoolean("lastTestOk")) "已验证" else "待验证"}" } +
                "添加兼容模型"
            val offset = if (systemLabel == null) 0 else 1
            AlertDialog.Builder(activity).setTitle("AI 模型")
                .setItems(labels.toTypedArray()) { _, index ->
                    when {
                        systemLabel != null && index == 0 ->
                            AlertDialog.Builder(activity).setTitle("内置模型已连接")
                                .setMessage("服务端内置模型已配置并作为系统默认，不需要在这里填写密钥。你也可以在下方添加自己的兼容模型，添加后会优先使用你的模型。")
                                .setPositiveButton("知道了", null).show()
                        index == offset + rows.size -> edit(api, session, null, "")
                        else -> {
                            val row = rows[index - offset]
                            val model = configured.firstOrNull { it.optString("providerId") == row.optString("id") }?.optString("modelId").orEmpty()
                            edit(api, session, row, model)
                        }
                    }
                }.setNegativeButton("关闭", null).show()
        }
    }

    private fun edit(api: ServerApi, session: SecureSessionStore.Session, row: JSONObject?, modelId: String) {
        if (lock.requiresPrompt() || store.read() != session) return
        val fields = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            val space = (20 * resources.displayMetrics.density).toInt()
            setPadding(space, space, space, 0)
        }
        fun field(hint: String, value: String = "") = EditText(activity).apply {
            this.hint = hint
            setSingleLine()
            setText(value)
            fields.addView(this)
        }
        val label = field("服务商名称", row?.optString("label").orEmpty())
        val url = field("HTTPS API 地址", row?.optString("baseUrl").orEmpty()).apply { isEnabled = row == null }
        val model = field("模型名称", modelId)
        val key = field(if (row == null) "API Key" else "新 API Key（留空保留现有密钥）").apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            imeOptions = EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
            // Paste must stay enabled: relay keys are long random strings users copy.
            isSaveEnabled = false
            if (Build.VERSION.SDK_INT >= 26) importantForAutofill = android.view.View.IMPORTANT_FOR_AUTOFILL_NO
        }
        val dialog = AlertDialog.Builder(activity).setTitle("个人模型配置")
            .setView(ScrollView(activity).apply { addView(fields) })
            .setMessage("模型测试会向所填服务商发送一条测试消息，可能计入服务商用量。")
            .setPositiveButton("保存并测试", null).setNegativeButton("取消", null)
        if (row != null) dialog.setNeutralButton("删除") { _, _ ->
            AlertDialog.Builder(activity).setTitle("删除此模型服务？")
                .setPositiveButton("删除") { _, _ ->
                    work({
                        check(store.read() == session && !lock.requiresPrompt())
                        api.delete("/v1/ai/center/providers/${row.getString("id")}")
                    }) { models() }
                }.setNegativeButton("取消", null).show()
        }
        val view = dialog.create()
        view.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        view.setOnDismissListener { key.text.clear() }
        view.show()
        view.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        view.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
            val name = label.text.toString().trim()
            val selected = model.text.toString().trim()
            val endpoint = url.text.toString().trim()
            val secret = key.text.toString().trim()
            val parsed = runCatching { URL(endpoint) }.getOrNull()
            if (name.isBlank() || selected.isBlank() || (row == null && (secret.isBlank() ||
                parsed?.protocol != "https" || parsed.userInfo != null || parsed.host.isBlank()))
            ) {
                model.error = "填写服务商、HTTPS 地址、模型和密钥"
                return@setOnClickListener
            }
            view.dismiss()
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
                AlertDialog.Builder(activity).setTitle(if (ok) "已设为默认模型" else "模型验证失败")
                    .setMessage(if (ok) "可以打开助手开始对话。" else "请检查服务商地址、模型名称和密钥。")
                    .setPositiveButton("完成", null).show()
            }
        }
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
                    AlertDialog.Builder(activity).setTitle("连接或配置未完成")
                        .setMessage(reason).setPositiveButton("关闭", null).show()
                }
            }
        }.start()
    }
}

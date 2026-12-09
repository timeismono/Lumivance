package com.lumivance.app.ui.privacy

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp

/**
 * Local sovereignty controls (P28). Server wipe uses
 * POST /v1/data/delete-space with confirm=DELETE_MY_SPACE.
 */
@Composable
fun PrivacyPanel() {
    val context = LocalContext.current
    var confirm by remember { mutableStateOf("") }
    var log by remember { mutableStateOf("导出预览与本地清除。敏感域不进入默认上传。") }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("隐私与数据主权", style = MaterialTheme.typography.titleMedium)
        Text(
            "默认同步关闭 · 记忆默认关闭 · 卸载/隐藏模块不删业务事实",
            style = MaterialTheme.typography.bodySmall,
        )
        OutlinedButton(onClick = {
            log = localExportPreview(context)
        }) { Text("本地导出预览（计数）") }
        OutlinedTextField(
            value = confirm,
            onValueChange = { confirm = it },
            label = { Text("确认短语 DELETE_MY_SPACE") },
            modifier = Modifier.fillMaxWidth(),
        )
        Button(onClick = {
            if (confirm != "DELETE_MY_SPACE") {
                log = "未清除：确认短语不正确"
                return@Button
            }
            wipeLocalPrefs(context)
            confirm = ""
            log = "已清除本机 SharedPreferences 业务键；服务端请另调 /v1/data/delete-space"
        }) { Text("清除本机数据") }
        Text(log, style = MaterialTheme.typography.bodySmall)
    }
}

private fun localExportPreview(context: Context): String {
    val names = listOf(
        "lumivance.life",
        "lumivance.home",
        "lumivance.sensitive",
        "lumivance.personal",
        "lumivance.memory",
        "lumivance.experience",
        "lumivance.modules",
    )
    val parts = names.map { name ->
        val prefs = context.getSharedPreferences(name, Context.MODE_PRIVATE)
        val keys = prefs.all.size
        "$name=$keys keys"
    }
    return "本地预览（仅键数量，无敏感正文）：\n" + parts.joinToString("\n")
}

private fun wipeLocalPrefs(context: Context) {
    listOf(
        "lumivance.life",
        "lumivance.home",
        "lumivance.sensitive",
        "lumivance.personal",
        "lumivance.memory",
        "lumivance.experience",
        "lumivance.modules",
    ).forEach { name ->
        context.getSharedPreferences(name, Context.MODE_PRIVATE).edit().clear().apply()
    }
}

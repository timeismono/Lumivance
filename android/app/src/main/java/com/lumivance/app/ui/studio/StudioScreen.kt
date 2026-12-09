package com.lumivance.app.ui.studio

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * Personal Studio α — local preview only.
 * Real propose/install-test goes through server /v1/studio.
 * Must not claim publish is available (PD-09).
 */
@Composable
fun StudioPanel(
    onLocalPreview: (requirement: String) -> String,
) {
    var draft by remember { mutableStateOf("帮我做一个钓鱼日志模块") }
    var preview by remember { mutableStateOf("尚未生成候选") }

    Column(
        Modifier.padding(vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text("Personal Studio", style = MaterialTheme.typography.titleMedium)
        Text(
            "需求 → Test → 审批发布 / 回滚。正式与 Test 数据隔离。",
            style = MaterialTheme.typography.bodySmall,
        )
        OutlinedTextField(
            value = draft,
            onValueChange = { draft = it },
            label = { Text("用一句话描述模块") },
            modifier = Modifier.fillMaxWidth(),
        )
        Button(onClick = {
            preview = onLocalPreview(draft)
        }) { Text("生成本地候选预览") }
        Text(preview, style = MaterialTheme.typography.bodySmall)
    }
}

object StudioLocalPreview {
    fun fromRequirement(text: String): String {
        if (
            text.contains("任意代码") ||
            text.contains("shell", ignoreCase = true) ||
            text.contains("wasm", ignoreCase = true) ||
            text.contains("Agent 市场") ||
            text.contains("外部agent", ignoreCase = true)
        ) {
            return "已拒绝：E4/外部互通延后（P26）；仅声明式模块"
        }
        val name = when {
            text.contains("钓鱼") -> "钓鱼日志"
            text.contains("习惯") -> "习惯打卡"
            text.contains("阅读") || text.contains("读书") -> "阅读笔记"
            else -> "私人记录"
        }
        return "候选「$name」· testOnly → 审批发布 · 使用 /v1/studio/propose 与 publish"
    }
}

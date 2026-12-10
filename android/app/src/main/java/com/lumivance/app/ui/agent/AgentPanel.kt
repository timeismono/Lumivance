package com.lumivance.app.ui.agent

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.lumivance.app.data.LocalLifeStore

/**
 * Agent Engine (U05-B) — local policy demo + pointers to server.
 * Real runs: /v1/agent (plan, morning-brief, tick, pause, resume).
 * Status SUCCEEDED only from Capability Gateway results — never model prose alone.
 * High-risk capabilities never auto-run.
 */
@Composable
fun AgentPanel(
    lifeStore: LocalLifeStore,
) {
    var preauthOn by remember { mutableStateOf(false) }
    var allowTodoWrite by remember { mutableStateOf(false) }
    var log by remember { mutableStateOf("尚未运行。默认：建议 + 逐次审批（PD-08）。") }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Agent Runtime", style = MaterialTheme.typography.titleMedium)
        Text(
            "有限预授权仅覆盖低/中风险且在预算内；财务/健康/记忆写入/发布始终需显式审批。",
            style = MaterialTheme.typography.bodySmall,
        )
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Checkbox(checked = preauthOn, onCheckedChange = { preauthOn = it })
            Text("启用有限预授权（本地演示）")
        }
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Checkbox(checked = allowTodoWrite, onCheckedChange = { allowTodoWrite = it })
            Text("晨间简报含 todo.create")
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = {
                log = runMorningBriefLocal(
                    lifeStore = lifeStore,
                    preauthOn = preauthOn,
                    includeTodoWrite = allowTodoWrite,
                )
            }) { Text("跑晨间简报") }
            OutlinedButton(onClick = {
                log = "已模拟撤销预授权；后续写入恢复逐次审批。"
                preauthOn = false
            }) { Text("撤销预授权") }
        }
        Text(log, style = MaterialTheme.typography.bodySmall)
        Text(
            "服务端：/v1/agent/plan · /runs/morning-brief · /runs/:id/tick|pause|resume · 审批 /v1/gateway/approvals",
            style = MaterialTheme.typography.bodySmall,
        )
    }
}

private fun runMorningBriefLocal(
    lifeStore: LocalLifeStore,
    preauthOn: Boolean,
    includeTodoWrite: Boolean,
): String {
    val steps = mutableListOf("safe.query.status=ok", "todo.suggest=候选「查看今日待办」")
    if (!includeTodoWrite) {
        return "completed · " + steps.joinToString(" → ") + " · writes=0"
    }
    if (preauthOn) {
        lifeStore.createTodo("晨间例行检查")
        steps += "todo.create=已写入（预授权）"
        return "completed · " + steps.joinToString(" → ") + " · writes=1 · high-risk 仍会暂停"
    }
    steps += "todo.create=needs_approval"
    return "paused · " + steps.joinToString(" → ") + " · 等待审批 token"
}

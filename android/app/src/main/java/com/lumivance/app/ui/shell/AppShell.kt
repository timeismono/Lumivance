package com.lumivance.app.ui.shell

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.lumivance.app.ui.components.DemoBadge
import com.lumivance.app.ui.components.EmptyState
import com.lumivance.app.ui.components.ErrorState
import com.lumivance.app.ui.components.OfflineBanner
import com.lumivance.app.ui.generative.GenerativeUiRenderer
import com.lumivance.app.ui.generative.UiPlanParser

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppShell(
    offline: Boolean = false,
    showErrorDemo: Boolean = false,
) {
    var current by rememberSaveable { mutableStateOf(NavDestination.Today.name) }
    val destination = NavDestination.valueOf(current)

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Lumivance") },
                actions = {
                    TextButton(onClick = { current = NavDestination.Today.name }) {
                        Text("恢复默认")
                    }
                },
            )
        },
        bottomBar = {
            NavigationBar {
                NavDestination.entries.forEach { item ->
                    NavigationBarItem(
                        selected = destination == item,
                        onClick = { current = item.name },
                        icon = { Text(item.label.take(1)) },
                        label = { Text(item.label) },
                    )
                }
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            verticalArrangement = Arrangement.Top,
        ) {
            if (offline) {
                OfflineBanner()
            }
            DemoBadge()
            when {
                showErrorDemo -> ErrorState(
                    title = "无法加载",
                    body = "这是错误态演示。业务接线上线后由真实失败原因替换。",
                )
                else -> DestinationScreen(destination)
            }
        }
    }
}

@Composable
private fun DestinationScreen(destination: NavDestination) {
    when (destination) {
        NavDestination.Today -> {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("今天", style = MaterialTheme.typography.headlineSmall)
                Text("问候与今日待办入口（演示）", style = MaterialTheme.typography.bodyMedium)
                EmptyState(
                    title = "还没有今日事项",
                    body = "待办模块接通后，这里会显示真实本地数据。",
                )
                Text("生活卡片 · 助手入口 · 个性化入口 — 演示占位", style = MaterialTheme.typography.bodySmall)
            }
        }
        NavDestination.Life -> EmptyState("生活", "官方与私人模块清单将在后续轮次接入。")
        NavDestination.Assistant -> {
            var actionLog by remember { mutableStateOf("尚未触发动作") }
            val plan = remember { UiPlanParser.demoWeekendBudget() }
            Column(
                Modifier
                    .padding(16.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text("助手", style = MaterialTheme.typography.headlineSmall)
                Text("服务端已支持会话 / 发送 / SSE 流式。含周末预算时返回 uiPlan。")
                Text("候选待办需经能力网关审批后才会写入。", style = MaterialTheme.typography.bodySmall)
                Text("生成式 UI（原生 Compose，无 WebView）", style = MaterialTheme.typography.titleMedium)
                GenerativeUiRenderer(
                    plan = plan,
                    onAction = { action ->
                        actionLog =
                            "已上送网关意图：${action.capabilityId} / approval=${action.requiresApproval}"
                    },
                )
                Text(actionLog, style = MaterialTheme.typography.bodySmall)
            }
        }
        NavDestination.Memory -> EmptyState("记忆", "记忆默认关闭；管理界面后续实现。")
        NavDestination.Me -> {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("我的", style = MaterialTheme.typography.headlineSmall)
                Text("模型设置（普通模式）", style = MaterialTheme.typography.titleMedium)
                Text("智能推荐：开 · 主模型：MiniMax-M3.1-Flash · 自主：逐次审批")
                Text("专业参数默认隐藏", style = MaterialTheme.typography.bodySmall)
                EmptyState("账号与导出", "访客身份、导出与隐私入口后续完善。")
            }
        }
    }
}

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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.a11y.minTouchTarget
import com.lumivance.app.data.LocalHomeStore
import com.lumivance.app.data.LocalLifeStore
import com.lumivance.app.data.LocalMemoryStore
import com.lumivance.app.data.LocalModulesStore
import com.lumivance.app.data.LocalPersonalStore
import com.lumivance.app.data.LocalSensitiveStore
import com.lumivance.app.ui.agent.AgentPanel
import com.lumivance.app.ui.components.DemoBadge
import com.lumivance.app.ui.components.EmptyState
import com.lumivance.app.ui.components.ErrorState
import com.lumivance.app.ui.components.OfflineBanner
import com.lumivance.app.ui.experience.ExperienceSettings
import com.lumivance.app.ui.generative.GenerativeUiRenderer
import com.lumivance.app.ui.generative.UiPlanParser
import com.lumivance.app.ui.legal.LegalPanel
import com.lumivance.app.ui.life.LifeHomeScreen
import com.lumivance.app.ui.personal.PersonalMemoryScreen
import com.lumivance.app.ui.privacy.PrivacyPanel
import com.lumivance.app.ui.sensitive.SensitiveScreen
import com.lumivance.app.ui.studio.StudioLocalPreview
import com.lumivance.app.ui.studio.StudioPanel
import com.lumivance.app.ui.today.TodayScreen

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppShell(
    lifeStore: LocalLifeStore,
    homeStore: LocalHomeStore,
    sensitiveStore: LocalSensitiveStore,
    personalStore: LocalPersonalStore,
    memoryStore: LocalMemoryStore,
    experienceStore: LocalExperienceStore,
    modulesStore: LocalModulesStore,
    offline: Boolean = false,
    showErrorDemo: Boolean = false,
    onExperienceChanged: () -> Unit = {},
) {
    var current by rememberSaveable { mutableStateOf(NavDestination.Today.name) }
    var navTick by remember { mutableStateOf(0) }
    val destination = runCatching { NavDestination.valueOf(current) }.getOrDefault(NavDestination.Today)
    val densityPad =
        if (experienceStore.density() == LocalExperienceStore.Density.COMPACT) 8.dp else 16.dp
    val visibleNav = remember(navTick) {
        val byId = NavDestination.entries.associateBy { it.id }
        experienceStore.navOrder()
            .mapNotNull { byId[it] }
            .filterNot { experienceStore.isHidden(it.id) }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        "Lumivance",
                        modifier = Modifier.semantics {
                            contentDescription = "Lumivance，Beta 试用"
                        },
                    )
                },
                actions = {
                    TextButton(
                        onClick = {
                            experienceStore.resetToDefaults()
                            current = NavDestination.Today.name
                            navTick++
                            onExperienceChanged()
                        },
                        modifier = Modifier
                            .minTouchTarget()
                            .semantics { contentDescription = "恢复默认体验" },
                    ) {
                        Text("恢复默认")
                    }
                },
            )
        },
        bottomBar = {
            NavigationBar {
                visibleNav.forEach { item ->
                    val selected = destination == item
                    NavigationBarItem(
                        selected = selected,
                        onClick = { current = item.name },
                        icon = {
                            Text(
                                item.label.take(1),
                                modifier = Modifier.semantics {
                                    contentDescription =
                                        if (selected) "当前：${item.label}" else item.label
                                },
                            )
                        },
                        label = { Text(item.label) },
                        modifier = Modifier.minTouchTarget(),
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
                experienceStore.isHidden(destination.id) -> EmptyState(
                    title = "入口已隐藏",
                    body = "模块数据仍保留；可在「我的」取消隐藏。",
                )
                else -> Column(Modifier.padding(horizontal = densityPad)) {
                    DestinationScreen(
                        destination = destination,
                        lifeStore = lifeStore,
                        homeStore = homeStore,
                        sensitiveStore = sensitiveStore,
                        personalStore = personalStore,
                        memoryStore = memoryStore,
                        experienceStore = experienceStore,
                        modulesStore = modulesStore,
                        onExperienceChanged = {
                            navTick++
                            onExperienceChanged()
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun DestinationScreen(
    destination: NavDestination,
    lifeStore: LocalLifeStore,
    homeStore: LocalHomeStore,
    sensitiveStore: LocalSensitiveStore,
    personalStore: LocalPersonalStore,
    memoryStore: LocalMemoryStore,
    experienceStore: LocalExperienceStore,
    modulesStore: LocalModulesStore,
    onExperienceChanged: () -> Unit,
) {
    when (destination) {
        NavDestination.Today -> TodayScreen(
            store = lifeStore,
            homeStore = homeStore,
            memoryStore = memoryStore,
            personalStore = personalStore,
        )
        NavDestination.Life -> LifeHomeScreen(homeStore, modulesStore)
        NavDestination.Assistant -> {
            var actionLog by remember { mutableStateOf("尚未触发动作") }
            val plan = remember { UiPlanParser.demoWeekendBudget() }
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text("助手", style = MaterialTheme.typography.headlineSmall)
                Text("服务端已支持会话 / 发送 / SSE 流式。含周末预算时返回 uiPlan。")
                Text("候选待办需经能力网关审批后才会写入。", style = MaterialTheme.typography.bodySmall)
                Text("生成式 UI（原生 Compose，无 WebView）", style = MaterialTheme.typography.titleMedium)
                GenerativeUiRenderer(
                    plan = plan,
                    onAction = { action ->
                        if (action.capabilityId == "todo.create") {
                            val title = action.params["title"]?.toString() ?: "助手待办"
                            lifeStore.createTodo(title)
                            actionLog = "已本地写入待办（演示确认）：$title"
                        } else {
                            actionLog =
                                "已上送网关意图：${action.capabilityId} / approval=${action.requiresApproval}"
                        }
                    },
                )
                Text(actionLog, style = MaterialTheme.typography.bodySmall)
                AgentPanel(lifeStore)
                StudioPanel(onLocalPreview = StudioLocalPreview::fromRequirement)
            }
        }
        NavDestination.Memory -> PersonalMemoryScreen(personalStore, memoryStore)
        NavDestination.Me -> {
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text("我的", style = MaterialTheme.typography.headlineSmall)
                Text("模型设置（普通模式）", style = MaterialTheme.typography.titleMedium)
                Text("智能推荐：开 · 主模型：MiniMax-M3.1-Flash · 默认自主：逐次审批")
                Text("可选有限预授权（P25）；高风险仍须显式审批", style = MaterialTheme.typography.bodySmall)
                AgentPanel(lifeStore)
                ExperienceSettings(experienceStore, onExperienceChanged)
                SensitiveScreen(sensitiveStore)
                PrivacyPanel()
                LegalPanel()
                EmptyState("账号", "访客身份；正式账号与云同步在渠道确认后推进。")
            }
        }
    }
}

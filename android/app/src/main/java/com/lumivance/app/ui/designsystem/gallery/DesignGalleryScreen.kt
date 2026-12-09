package com.lumivance.app.ui.designsystem.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.designsystem.components.LumiButton
import com.lumivance.app.ui.designsystem.components.LumiButtonStyle
import com.lumivance.app.ui.designsystem.components.LumiCheckbox
import com.lumivance.app.ui.designsystem.components.LumiChip
import com.lumivance.app.ui.designsystem.components.LumiEmptyState
import com.lumivance.app.ui.designsystem.components.LumiErrorState
import com.lumivance.app.ui.designsystem.components.LumiGlassSurface
import com.lumivance.app.ui.designsystem.components.LumiLoadingState
import com.lumivance.app.ui.designsystem.components.LumiPageScaffold
import com.lumivance.app.ui.designsystem.components.LumiRadio
import com.lumivance.app.ui.designsystem.components.LumiSectionHeader
import com.lumivance.app.ui.designsystem.components.LumiSelect
import com.lumivance.app.ui.designsystem.components.LumiSettingsRow
import com.lumivance.app.ui.designsystem.components.LumiSkeleton
import com.lumivance.app.ui.designsystem.components.LumiSlider
import com.lumivance.app.ui.designsystem.components.LumiStatusKind
import com.lumivance.app.ui.designsystem.components.LumiStatusMark
import com.lumivance.app.ui.designsystem.components.LumiSurface
import com.lumivance.app.ui.designsystem.components.LumiSwitch
import com.lumivance.app.ui.designsystem.components.LumiTextField
import com.lumivance.app.ui.designsystem.motion.MotionPolicy
import com.lumivance.app.ui.designsystem.theme.LumivanceTheme
import com.lumivance.app.ui.designsystem.theme.LumiTheme
import com.lumivance.app.ui.designsystem.tokens.LumiPalette
import kotlinx.coroutines.launch

enum class GallerySection { Theme, Buttons, Select, States }

/** Debug-only Living Light gallery (U01). Hidden from release nav. */
@Composable
fun DesignGalleryScreen(
    onBack: () -> Unit,
    initialMode: LocalExperienceStore.ThemeMode = LocalExperienceStore.ThemeMode.LIGHT,
    initialHighContrast: Boolean = false,
    initialLargePreview: Boolean = false,
    initialSection: GallerySection = GallerySection.Theme,
) {
    var themeMode by remember { mutableStateOf(initialMode) }
    var highContrast by remember { mutableStateOf(initialHighContrast) }
    var reduceMotion by remember { mutableStateOf(false) }
    var lowPower by remember { mutableStateOf(false) }
    var accent by remember { mutableStateOf<Color?>(null) }
    var strength by remember { mutableFloatStateOf(45f) }
    var speed by remember { mutableFloatStateOf(40f) }
    var checkOn by remember { mutableStateOf(true) }
    var switchOn by remember { mutableStateOf(true) }
    var radio by remember { mutableStateOf("A") }
    var field by remember { mutableStateOf("") }
    var loadingBtn by remember { mutableStateOf(false) }
    var section by remember { mutableStateOf(initialSection) }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    val motion = MotionPolicy.fromPrefs(
        reduceMotion = reduceMotion,
        lowPower = lowPower,
        strengthPercent = strength.toInt(),
        speedPercent = speed.toInt(),
    )

    LaunchedEffect(section) {
        listState.animateScrollToItem(section.ordinal)
    }

    LumivanceTheme(
        themeMode = themeMode,
        highContrast = highContrast,
        accentOverride = accent,
        energyAccent = accent ?: LumiPalette.DefaultEnergyAccent,
        motionPolicy = motion,
    ) {
        LumiPageScaffold(title = "Design Gallery", onBack = onBack) { padding ->
            Column(
                Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(horizontal = LumiTheme.spacing.page),
            ) {
                Text(
                    "Living Light · 仅 Debug 调试",
                    style = LumiTheme.typography.caption,
                    color = LumiTheme.colors.muted,
                )
                Spacer(Modifier.height(LumiTheme.spacing.sm))
                LumiSelect(
                    options = listOf("主题", "按钮", "选择", "状态"),
                    selected = when (section) {
                        GallerySection.Theme -> "主题"
                        GallerySection.Buttons -> "按钮"
                        GallerySection.Select -> "选择"
                        GallerySection.States -> "状态"
                    },
                    onSelected = {
                        section = when (it) {
                            "按钮" -> GallerySection.Buttons
                            "选择" -> GallerySection.Select
                            "状态" -> GallerySection.States
                            else -> GallerySection.Theme
                        }
                        scope.launch { listState.animateScrollToItem(section.ordinal) }
                    },
                )
                Spacer(Modifier.height(LumiTheme.spacing.sm))
                LazyColumn(
                    state = listState,
                    verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.md),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.md)) {
                            LumiSectionHeader(title = "主题与动效")
                            LumiSelect(
                                options = listOf("跟随系统", "暖白", "夜色"),
                                selected = when (themeMode) {
                                    LocalExperienceStore.ThemeMode.SYSTEM -> "跟随系统"
                                    LocalExperienceStore.ThemeMode.LIGHT -> "暖白"
                                    LocalExperienceStore.ThemeMode.DARK -> "夜色"
                                },
                                onSelected = {
                                    themeMode = when (it) {
                                        "夜色" -> LocalExperienceStore.ThemeMode.DARK
                                        "跟随系统" -> LocalExperienceStore.ThemeMode.SYSTEM
                                        else -> LocalExperienceStore.ThemeMode.LIGHT
                                    }
                                },
                            )
                            LumiSwitch(checked = highContrast, onCheckedChange = { highContrast = it }, label = "高对比度")
                            LumiSwitch(checked = reduceMotion, onCheckedChange = { reduceMotion = it }, label = "减少动效")
                            LumiSwitch(checked = lowPower, onCheckedChange = { lowPower = it }, label = "低性能降级")
                            Text("强调色", style = LumiTheme.typography.secondary, color = LumiTheme.colors.muted)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                LumiPalette.AccentSwatches.forEach { c ->
                                    Box(
                                        Modifier
                                            .size(LumiTheme.spacing.touchMin)
                                            .clip(CircleShape)
                                            .background(c)
                                            .border(
                                                width = if (accent == c) 2.dp else 1.dp,
                                                color = if (accent == c) LumiTheme.colors.text else LumiTheme.colors.line,
                                                shape = CircleShape,
                                            )
                                            .clickable { accent = c }
                                            .semantics { contentDescription = "强调色" },
                                    )
                                }
                                LumiChip(text = "默认", selected = accent == null, onClick = { accent = null })
                            }
                            LumiSlider(value = strength, onValueChange = { strength = it }, label = "光效强度 ${strength.toInt()}%")
                            LumiSlider(value = speed, onValueChange = { speed = it }, label = "光效速度 ${speed.toInt()}%")
                        }
                    }
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.md)) {
                            LumiSectionHeader(title = "按钮与输入")
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                LumiButton(text = "主要", onClick = {})
                                LumiButton(text = "次要", onClick = {}, style = LumiButtonStyle.Secondary)
                                LumiButton(text = "危险", onClick = {}, style = LumiButtonStyle.Danger)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                LumiButton(text = "禁用", onClick = {}, enabled = false)
                                LumiButton(text = "加载", onClick = { loadingBtn = !loadingBtn }, loading = loadingBtn)
                            }
                            LumiTextField(
                                value = field,
                                onValueChange = { field = it },
                                label = "示例输入",
                                placeholder = "和 Lumi 说说话",
                            )
                            LumiTextField(
                                value = "错误示例",
                                onValueChange = {},
                                label = "错误态",
                                isError = true,
                                supportingText = "请检查输入",
                            )
                        }
                    }
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.md)) {
                            LumiSectionHeader(title = "选择与列表")
                            LumiCheckbox(checked = checkOn, onCheckedChange = { checkOn = it }, label = "Spring Check 语义勾选")
                            LumiSwitch(checked = switchOn, onCheckedChange = { switchOn = it }, label = "Squish Switch 语义开关")
                            LumiRadio(selected = radio == "A", onClick = { radio = "A" }, label = "选项 A")
                            LumiRadio(selected = radio == "B", onClick = { radio = "B" }, label = "选项 B")
                            LumiSettingsRow(title = "设置行", subtitle = "可点击行 + 控件位") {
                                LumiChip(text = "详情", onClick = {})
                            }
                        }
                    }
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.md)) {
                            LumiSectionHeader(title = "表面与状态")
                            LumiSurface {
                                Text("LumiSurface", style = LumiTheme.typography.body, color = LumiTheme.colors.text)
                                Text("安静内容面", style = LumiTheme.typography.secondary, color = LumiTheme.colors.muted)
                            }
                            LumiGlassSurface {
                                Text("LumiGlassSurface", style = LumiTheme.typography.body, color = LumiTheme.colors.text)
                                Text("玻璃质感 · 导航 / Orb 周边", style = LumiTheme.typography.secondary, color = LumiTheme.colors.muted)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                LumiStatusMark(LumiStatusKind.Progress, "进行中")
                                LumiStatusMark(LumiStatusKind.Success, "成功")
                                LumiStatusMark(LumiStatusKind.Approval, "待审批")
                                LumiStatusMark(LumiStatusKind.Error, "失败")
                            }
                            LumiSkeleton()
                            LumiLoadingState()
                            LumiEmptyState("空态", "没有需要处理的事项。")
                            LumiErrorState("错误态", "无法加载示例内容。", onRetry = {})
                            if (initialLargePreview) {
                                Text(
                                    "大字号预览：系统 font_scale 已放大时排版随 sp 缩放。",
                                    style = LumiTheme.typography.body,
                                    color = LumiTheme.colors.gold,
                                )
                            }
                            Spacer(Modifier.height(40.dp))
                        }
                    }
                }
            }
        }
    }
}

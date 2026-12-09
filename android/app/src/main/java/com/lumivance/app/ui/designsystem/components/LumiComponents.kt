package com.lumivance.app.ui.designsystem.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.lumivance.app.ui.designsystem.theme.LumiTheme

@Composable
fun LumiPageScaffold(
    title: String,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
    snackbarHostState: SnackbarHostState? = null,
    bottomBar: @Composable () -> Unit = {},
    content: @Composable (PaddingValues) -> Unit,
) {
    val colors = LumiTheme.colors
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = colors.background,
        topBar = {
            LumiTopBar(title = title, onBack = onBack, actions = actions)
        },
        bottomBar = bottomBar,
        snackbarHost = {
            if (snackbarHostState != null) {
                SnackbarHost(snackbarHostState) { data ->
                    Snackbar(
                        snackbarData = data,
                        containerColor = colors.surfaceElevated,
                        contentColor = colors.text,
                    )
                }
            }
        },
        content = content,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LumiTopBar(
    title: String,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
) {
    val colors = LumiTheme.colors
    TopAppBar(
        modifier = modifier,
        title = {
            Text(
                title,
                style = LumiTheme.typography.title,
                color = colors.text,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.semantics { heading() },
            )
        },
        navigationIcon = {
            if (onBack != null) {
                LumiIconButton(label = "返回", onClick = onBack) {
                    Text("←", color = colors.text)
                }
            }
        },
        actions = actions,
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = colors.background,
            titleContentColor = colors.text,
        ),
    )
}

@Composable
fun LumiSectionHeader(
    title: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    val colors = LumiTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = LumiTheme.spacing.xs),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            title,
            style = LumiTheme.typography.section,
            color = colors.text,
            modifier = Modifier
                .weight(1f)
                .semantics { heading() },
        )
        if (actionLabel != null && onAction != null) {
            TextButton(onClick = onAction) {
                Text(actionLabel, color = colors.accent, style = LumiTheme.typography.secondary)
            }
        }
    }
}

@Composable
fun LumiSurface(
    modifier: Modifier = Modifier,
    elevated: Boolean = false,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LumiTheme.colors
    Column(
        modifier = modifier
            .clip(LumiTheme.shapes.xl)
            .background(if (elevated) colors.surfaceElevated else colors.surface)
            .border(1.dp, colors.line, LumiTheme.shapes.xl)
            .padding(LumiTheme.spacing.md),
        content = content,
    )
}

@Composable
fun LumiGlassSurface(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LumiTheme.colors
    Column(
        modifier = modifier
            .clip(LumiTheme.shapes.xxl)
            .background(colors.glassFill)
            .border(1.dp, colors.glassStroke, LumiTheme.shapes.xxl)
            .padding(LumiTheme.spacing.md),
        content = content,
    )
}

enum class LumiButtonStyle { Primary, Secondary, Ghost, Danger }

@Composable
fun LumiButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    style: LumiButtonStyle = LumiButtonStyle.Primary,
) {
    val colors = LumiTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && LumiTheme.motion.animationsEnabled) 0.97f else 1f,
        animationSpec = LumiTheme.motion.pressSpec(),
        label = "lumiBtnScale",
    )
    val container = when (style) {
        LumiButtonStyle.Primary -> colors.accent
        LumiButtonStyle.Secondary -> colors.soft
        LumiButtonStyle.Ghost -> Color.Transparent
        LumiButtonStyle.Danger -> colors.danger
    }
    val content = when (style) {
        LumiButtonStyle.Primary, LumiButtonStyle.Danger -> colors.onAccent
        LumiButtonStyle.Secondary, LumiButtonStyle.Ghost -> colors.text
    }
    Button(
        onClick = onClick,
        enabled = enabled && !loading,
        modifier = modifier
            .heightIn(min = LumiTheme.spacing.touchMin)
            .scale(scale)
            .semantics { contentDescription = if (loading) "$text，加载中" else text },
        shape = LumiTheme.shapes.pill,
        colors = ButtonDefaults.buttonColors(
            containerColor = container,
            contentColor = content,
            disabledContainerColor = colors.line,
            disabledContentColor = colors.muted,
        ),
        interactionSource = interaction,
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp,
                color = content,
            )
            Spacer(Modifier.width(LumiTheme.spacing.xs))
        }
        Text(text, style = LumiTheme.typography.label.copy(fontSize = LumiTheme.typography.body.fontSize))
    }
}

@Composable
fun LumiIconButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable () -> Unit,
) {
    Box(
        modifier = modifier
            .sizeIn(minWidth = LumiTheme.spacing.touchMin, minHeight = LumiTheme.spacing.touchMin)
            .clip(CircleShape)
            .clickable(enabled = enabled, onClick = onClick, role = Role.Button)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { content() }
}

@Composable
fun LumiTextField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    placeholder: String? = null,
    enabled: Boolean = true,
    isError: Boolean = false,
    supportingText: String? = null,
) {
    val colors = LumiTheme.colors
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier.fillMaxWidth(),
        enabled = enabled,
        isError = isError,
        label = label?.let { { Text(it) } },
        placeholder = placeholder?.let { { Text(it, color = colors.muted) } },
        supportingText = supportingText?.let { { Text(it) } },
        shape = LumiTheme.shapes.lg,
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = colors.accent,
            unfocusedBorderColor = colors.line,
            focusedTextColor = colors.text,
            unfocusedTextColor = colors.text,
            cursorColor = colors.accent,
            errorBorderColor = colors.danger,
        ),
    )
}

@Composable
fun LumiListRow(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    leading: @Composable (() -> Unit)? = null,
    trailing: @Composable (() -> Unit)? = null,
    onClick: (() -> Unit)? = null,
) {
    val colors = LumiTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = LumiTheme.spacing.touchMin)
            .then(
                if (onClick != null) Modifier.clickable(onClick = onClick, role = Role.Button)
                else Modifier,
            )
            .padding(vertical = LumiTheme.spacing.sm),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leading != null) {
            leading()
            Spacer(Modifier.width(LumiTheme.spacing.sm))
        }
        Column(Modifier.weight(1f)) {
            Text(title, style = LumiTheme.typography.body, color = colors.text)
            if (subtitle != null) {
                Text(subtitle, style = LumiTheme.typography.secondary, color = colors.muted)
            }
        }
        if (trailing != null) trailing()
    }
}

@Composable
fun LumiSettingsRow(
    title: String,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    control: @Composable (() -> Unit)? = null,
) {
    LumiListRow(
        title = title,
        subtitle = subtitle,
        modifier = modifier,
        onClick = onClick,
        trailing = control,
    )
}

@Composable
fun LumiSwitch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    label: String? = null,
) {
    val colors = LumiTheme.colors
    Row(
        modifier = modifier.heightIn(min = LumiTheme.spacing.touchMin),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (label != null) {
            Text(label, style = LumiTheme.typography.body, color = colors.text, modifier = Modifier.weight(1f))
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            enabled = enabled,
            colors = SwitchDefaults.colors(
                checkedTrackColor = colors.accent,
                checkedThumbColor = colors.onAccent,
                uncheckedTrackColor = colors.line,
            ),
        )
    }
}

@Composable
fun LumiCheckbox(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val colors = LumiTheme.colors
    Row(
        modifier = modifier
            .heightIn(min = LumiTheme.spacing.touchMin)
            .semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Checkbox(
            checked = checked,
            onCheckedChange = onCheckedChange,
            enabled = enabled,
            colors = CheckboxDefaults.colors(
                checkedColor = colors.accent,
                uncheckedColor = colors.line,
            ),
        )
        Text(label, style = LumiTheme.typography.body, color = colors.text)
    }
}

@Composable
fun LumiRadio(
    selected: Boolean,
    onClick: () -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val colors = LumiTheme.colors
    Row(
        modifier = modifier
            .heightIn(min = LumiTheme.spacing.touchMin)
            .clickable(enabled = enabled, onClick = onClick, role = Role.RadioButton),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RadioButton(
            selected = selected,
            onClick = onClick,
            enabled = enabled,
            colors = RadioButtonDefaults.colors(selectedColor = colors.accent),
        )
        Text(label, style = LumiTheme.typography.body, color = colors.text)
    }
}

@Composable
fun LumiSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
    valueRange: ClosedFloatingPointRange<Float> = 0f..100f,
    label: String? = null,
    enabled: Boolean = true,
) {
    val colors = LumiTheme.colors
    Column(modifier) {
        if (label != null) {
            Text(label, style = LumiTheme.typography.secondary, color = colors.muted)
        }
        Slider(
            value = value,
            onValueChange = onValueChange,
            valueRange = valueRange,
            enabled = enabled,
            colors = SliderDefaults.colors(
                thumbColor = colors.accent,
                activeTrackColor = colors.accent,
                inactiveTrackColor = colors.line,
            ),
        )
    }
}

@Composable
fun LumiSelect(
    options: List<String>,
    selected: String,
    onSelected: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
) {
    val colors = LumiTheme.colors
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.xs)) {
        if (label != null) Text(label, style = LumiTheme.typography.secondary, color = colors.muted)
        Row(horizontalArrangement = Arrangement.spacedBy(LumiTheme.spacing.xs)) {
            options.forEach { opt ->
                val on = opt == selected
                LumiChip(text = opt, selected = on, onClick = { onSelected(opt) })
            }
        }
    }
}

@Composable
fun LumiChip(
    text: String,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
    onClick: (() -> Unit)? = null,
) {
    val colors = LumiTheme.colors
    val bg = if (selected) colors.soft else colors.surface
    val fg = if (selected) colors.accent else colors.text
    Box(
        modifier = modifier
            .clip(LumiTheme.shapes.pill)
            .background(bg)
            .border(1.dp, if (selected) colors.accent else colors.line, LumiTheme.shapes.pill)
            .then(
                if (onClick != null) Modifier.clickable(onClick = onClick, role = Role.Tab) else Modifier,
            )
            .padding(horizontal = LumiTheme.spacing.md, vertical = LumiTheme.spacing.xs)
            .semantics { contentDescription = if (selected) "已选中 $text" else text },
    ) {
        Text(text, style = LumiTheme.typography.label, color = fg)
    }
}

@Composable
fun LumiDialog(
    title: String,
    body: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    dismissLabel: String = "取消",
    danger: Boolean = false,
) {
    val colors = LumiTheme.colors
    androidx.compose.material3.AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, style = LumiTheme.typography.title, color = colors.text) },
        text = { Text(body, style = LumiTheme.typography.body, color = colors.muted) },
        confirmButton = {
            LumiButton(
                text = confirmLabel,
                onClick = onConfirm,
                style = if (danger) LumiButtonStyle.Danger else LumiButtonStyle.Primary,
            )
        },
        dismissButton = {
            OutlinedButton(onClick = onDismiss, shape = LumiTheme.shapes.pill) {
                Text(dismissLabel, color = colors.text)
            }
        },
        containerColor = colors.surface,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LumiBottomSheet(
    onDismiss: () -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LumiTheme.colors
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = colors.surface,
        shape = LumiTheme.shapes.xxl,
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .padding(LumiTheme.spacing.page),
            content = content,
        )
    }
}

@Composable
fun LumiSkeleton(modifier: Modifier = Modifier) {
    val colors = LumiTheme.colors
    Box(
        modifier
            .clip(LumiTheme.shapes.md)
            .background(colors.soft)
            .height(16.dp)
            .fillMaxWidth()
            .semantics { contentDescription = "加载占位" },
    )
}

@Composable
fun LumiEmptyState(title: String, body: String, modifier: Modifier = Modifier) {
    val colors = LumiTheme.colors
    Column(
        modifier
            .fillMaxWidth()
            .padding(LumiTheme.spacing.lg)
            .semantics(mergeDescendants = true) { contentDescription = "$title。$body" },
        verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.xs),
    ) {
        Text(title, style = LumiTheme.typography.section, color = colors.text)
        Text(body, style = LumiTheme.typography.body, color = colors.muted)
    }
}

@Composable
fun LumiErrorState(title: String, body: String, modifier: Modifier = Modifier, onRetry: (() -> Unit)? = null) {
    val colors = LumiTheme.colors
    Column(
        modifier
            .fillMaxWidth()
            .padding(LumiTheme.spacing.lg),
        verticalArrangement = Arrangement.spacedBy(LumiTheme.spacing.xs),
    ) {
        Text(title, style = LumiTheme.typography.section, color = colors.danger)
        Text(body, style = LumiTheme.typography.body, color = colors.text)
        if (onRetry != null) {
            LumiButton(text = "重试", onClick = onRetry, style = LumiButtonStyle.Secondary)
        }
    }
}

@Composable
fun LumiLoadingState(label: String = "加载中", modifier: Modifier = Modifier) {
    val colors = LumiTheme.colors
    Row(
        modifier
            .fillMaxWidth()
            .padding(LumiTheme.spacing.lg)
            .semantics { contentDescription = label },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(LumiTheme.spacing.sm),
    ) {
        CircularProgressIndicator(color = colors.accent, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
        Text(label, style = LumiTheme.typography.body, color = colors.muted)
    }
}

enum class LumiStatusKind { Idle, Progress, Success, Warning, Error, Approval }

@Composable
fun LumiStatusMark(
    kind: LumiStatusKind,
    label: String,
    modifier: Modifier = Modifier,
) {
    val colors = LumiTheme.colors
    val (bg, fg) = when (kind) {
        LumiStatusKind.Idle -> colors.soft to colors.muted
        LumiStatusKind.Progress -> colors.soft to colors.accent
        LumiStatusKind.Success -> colors.soft to colors.success
        LumiStatusKind.Warning -> colors.soft to colors.gold
        LumiStatusKind.Error -> colors.soft to colors.danger
        LumiStatusKind.Approval -> colors.soft to colors.gold
    }
    Row(
        modifier
            .clip(LumiTheme.shapes.pill)
            .background(bg)
            .padding(horizontal = LumiTheme.spacing.sm, vertical = LumiTheme.spacing.xxs)
            .semantics { contentDescription = "状态：$label" },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(fg))
        Text(label, style = LumiTheme.typography.caption, color = fg)
    }
}

/** Toast = short Snackbar; host must be provided by [LumiPageScaffold]. */
suspend fun LumiToast(host: SnackbarHostState, message: String) {
    host.showSnackbar(message = message)
}

package com.lumivance.app.ui.experience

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
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.shell.NavDestination

@Composable
fun ExperienceSettings(
    store: LocalExperienceStore,
    onChanged: () -> Unit,
) {
    var tick by remember { mutableStateOf(0) }
    val theme = remember(tick) { store.themeMode() }
    val density = remember(tick) { store.density() }
    val highContrast = remember(tick) { store.highContrast() }
    val reduceMotion = remember(tick) { store.reduceMotion() }
    val lowPower = remember(tick) { store.lowPowerVisuals() }
    val order = remember(tick) { store.navOrder() }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("个性化（E1/E2）", style = MaterialTheme.typography.titleMedium)
        Text("隐藏入口不删数据；「我的」不可隐藏。跟随系统字体缩放。Living Light 主题已接入。", style = MaterialTheme.typography.bodySmall)

        Text("主题", style = MaterialTheme.typography.titleSmall)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                LocalExperienceStore.ThemeMode.SYSTEM to "跟随系统",
                LocalExperienceStore.ThemeMode.LIGHT to "暖白",
                LocalExperienceStore.ThemeMode.DARK to "夜色",
            ).forEach { (mode, label) ->
                val selected = theme == mode
                if (selected) {
                    Button(onClick = {}) { Text(label) }
                } else {
                    OutlinedButton(onClick = {
                        store.setThemeMode(mode)
                        tick++
                        onChanged()
                    }) { Text(label) }
                }
            }
        }

        Text("布局密度", style = MaterialTheme.typography.titleSmall)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                LocalExperienceStore.Density.COMFORTABLE to "舒适",
                LocalExperienceStore.Density.COMPACT to "紧凑",
            ).forEach { (mode, label) ->
                if (density == mode) {
                    Button(onClick = {}) { Text(label) }
                } else {
                    OutlinedButton(onClick = {
                        store.setDensity(mode)
                        tick++
                        onChanged()
                    }) { Text(label) }
                }
            }
        }

        Text("可访问性", style = MaterialTheme.typography.titleSmall)
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Checkbox(
                checked = highContrast,
                onCheckedChange = {
                    store.setHighContrast(it)
                    tick++
                    onChanged()
                },
            )
            Text("高对比度文字与背景")
        }
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Checkbox(
                checked = reduceMotion,
                onCheckedChange = {
                    store.setReduceMotion(it)
                    tick++
                    onChanged()
                },
            )
            Text("减少动效")
        }
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Checkbox(
                checked = lowPower,
                onCheckedChange = {
                    store.setLowPowerVisuals(it)
                    tick++
                    onChanged()
                },
            )
            Text("低性能视觉降级")
        }

        Text("导航顺序 / 可见性", style = MaterialTheme.typography.titleSmall)
        order.forEach { navId ->
            val dest = NavDestination.entries.find { it.id == navId } ?: return@forEach
            val hidden = store.isHidden(navId)
            val protectedMe = navId == LocalExperienceStore.PROTECTED_ME
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(dest.label, modifier = Modifier.weight(1f))
                OutlinedButton(onClick = {
                    store.moveNavUp(navId)
                    tick++
                    onChanged()
                }) { Text("上移") }
                OutlinedButton(onClick = {
                    store.moveNavDown(navId)
                    tick++
                    onChanged()
                }) { Text("下移") }
                if (!protectedMe) {
                    Checkbox(
                        checked = hidden,
                        onCheckedChange = {
                            store.setHidden(navId, it)
                            tick++
                            onChanged()
                        },
                    )
                    Text("隐藏")
                } else {
                    Text("受保护")
                }
            }
        }

        Button(onClick = {
            store.resetToDefaults()
            tick++
            onChanged()
        }) { Text("恢复默认体验") }
    }
}

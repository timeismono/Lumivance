package com.lumivance.app.ui.life

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.lumivance.app.data.LocalHomeStore
import com.lumivance.app.data.LocalModulesStore
import com.lumivance.app.ui.components.EmptyState

@Composable
fun LifeHomeScreen(
    store: LocalHomeStore,
    modulesStore: LocalModulesStore? = null,
) {
    var tick by remember { mutableStateOf(0) }
    var name by remember { mutableStateOf(store.displayName()) }
    var draft by remember { mutableStateOf("") }
    val items = remember(tick) { store.listShopping() }
    val modules = remember(tick) { modulesStore?.list().orEmpty() }

    Column(
        Modifier
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text("生活", style = MaterialTheme.typography.headlineSmall)
        Text("私人模块（声明式 · 无代码执行）", style = MaterialTheme.typography.titleMedium)
        if (modulesStore != null) {
            Button(onClick = {
                modulesStore.installFishingLogDemo()
                tick++
            }) { Text("安装钓鱼日志示例") }
            if (modules.isEmpty()) {
                Text("尚未安装私人模块", style = MaterialTheme.typography.bodySmall)
            } else {
                modules.forEach { m ->
                    Row(
                        Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("${m.displayName} (${m.status})", modifier = Modifier.weight(1f))
                        OutlinedButton(onClick = {
                            modulesStore.setStatus(
                                m.id,
                                if (m.status == "active") "disabled" else "active",
                            )
                            tick++
                        }) { Text(if (m.status == "active") "停用" else "启用") }
                        OutlinedButton(onClick = {
                            modulesStore.uninstall(m.id)
                            tick++
                        }) { Text("卸载") }
                    }
                }
            }
        }
        Text("居家档案（单人 · ${store.sharingMode()}）", style = MaterialTheme.typography.titleMedium)
        Text("不提供邀请/共享；数据仅本机空间。", style = MaterialTheme.typography.bodySmall)
        OutlinedTextField(
            value = name,
            onValueChange = { name = it },
            label = { Text("家庭显示名") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        Button(onClick = {
            store.setDisplayName(name)
            tick++
        }) { Text("保存档案") }

        Text("采购清单", style = MaterialTheme.typography.titleMedium)
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedTextField(
                value = draft,
                onValueChange = { draft = it },
                modifier = Modifier.weight(1f),
                singleLine = true,
                label = { Text("采购项") },
            )
            Button(onClick = {
                if (draft.isNotBlank()) {
                    store.addShopping(draft)
                    draft = ""
                    tick++
                }
            }) { Text("添加") }
        }
        if (items.isEmpty()) {
            EmptyState("采购清单为空", "添加牛奶、蔬菜等日常采购项。")
        } else {
            items.forEach { item ->
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Checkbox(
                        checked = item.done,
                        onCheckedChange = {
                            store.setDone(item.id, it)
                            tick++
                        },
                    )
                    Text(item.title, modifier = Modifier.weight(1f))
                    OutlinedButton(onClick = {
                        store.delete(item.id)
                        tick++
                    }) { Text("删除") }
                }
            }
        }
    }
}

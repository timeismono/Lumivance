package com.lumivance.app.ui.personal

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
import com.lumivance.app.data.LocalMemoryStore
import com.lumivance.app.data.LocalPersonalStore

@Composable
fun PersonalMemoryScreen(
    store: LocalPersonalStore,
    memoryStore: LocalMemoryStore,
) {
    var tick by remember { mutableStateOf(0) }
    var diaryTitle by remember { mutableStateOf("") }
    var diaryBody by remember { mutableStateOf("") }
    var interest by remember { mutableStateOf("") }
    var albumHint by remember { mutableStateOf("") }
    var memoryEnabled by remember { mutableStateOf(memoryStore.isEnabled()) }
    var memoryDraft by remember { mutableStateOf("") }
    var searchQ by remember { mutableStateOf("") }
    var editId by remember { mutableStateOf<String?>(null) }
    var editText by remember { mutableStateOf("") }
    val diaries = remember(tick) { store.listDiaries() }
    val album = remember(tick) { store.listAlbum() }
    val interests = remember(tick) { store.listInterests() }
    val memories = remember(tick, searchQ) {
        if (searchQ.isBlank()) memoryStore.list() else memoryStore.search(searchQ)
    }

    Column(
        Modifier
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text("记忆 · 私人资料", style = MaterialTheme.typography.headlineSmall)
        Text(
            "长期记忆默认关闭；日记/兴趣本地保存；相册仅元数据。",
            style = MaterialTheme.typography.bodySmall,
        )

        Text("长期记忆治理", style = MaterialTheme.typography.titleMedium)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(
                checked = memoryEnabled,
                onCheckedChange = {
                    memoryEnabled = it
                    memoryStore.setEnabled(it)
                    tick++
                },
            )
            Text("启用长期记忆写入（PD-05）")
        }
        if (memoryEnabled) {
            OutlinedTextField(
                value = memoryDraft,
                onValueChange = { memoryDraft = it },
                label = { Text("新记忆") },
                modifier = Modifier.fillMaxWidth(),
            )
            Button(onClick = {
                if (memoryDraft.isNotBlank()) {
                    memoryStore.create(memoryDraft, "general")
                    memoryDraft = ""
                    tick++
                }
            }) { Text("写入记忆") }
            OutlinedTextField(
                value = searchQ,
                onValueChange = { searchQ = it; tick++ },
                label = { Text("检索") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            memories.forEach { m ->
                Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("[${m.purpose}] ${m.content}", style = MaterialTheme.typography.bodyMedium)
                    if (editId == m.id) {
                        OutlinedTextField(
                            value = editText,
                            onValueChange = { editText = it },
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = {
                                memoryStore.correct(m.id, editText)
                                editId = null
                                tick++
                            }) { Text("保存纠正") }
                            OutlinedButton(onClick = { editId = null }) { Text("取消") }
                        }
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = {
                                editId = m.id
                                editText = m.content
                            }) { Text("纠正") }
                            OutlinedButton(onClick = {
                                memoryStore.revoke(m.id)
                                tick++
                            }) { Text("撤销") }
                        }
                    }
                }
            }
        } else {
            Text("记忆关闭时不会写入，也不会注入对话上下文。", style = MaterialTheme.typography.bodySmall)
        }

        Text("日记", style = MaterialTheme.typography.titleMedium)
        OutlinedTextField(
            value = diaryTitle,
            onValueChange = { diaryTitle = it },
            label = { Text("标题") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        OutlinedTextField(
            value = diaryBody,
            onValueChange = { diaryBody = it },
            label = { Text("正文") },
            modifier = Modifier.fillMaxWidth(),
        )
        Button(onClick = {
            if (diaryTitle.isNotBlank() && diaryBody.isNotBlank()) {
                store.addDiary(diaryTitle, diaryBody)
                diaryTitle = ""
                diaryBody = ""
                tick++
            }
        }) { Text("写日记") }
        diaries.take(5).forEach { d ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("${d.title} — ${d.body.take(24)}", modifier = Modifier.weight(1f))
                OutlinedButton(onClick = {
                    store.deleteDiary(d.id)
                    tick++
                }) { Text("删除") }
            }
        }

        Text("相册元数据", style = MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = albumHint,
                onValueChange = { albumHint = it },
                label = { Text("本地 URI 提示") },
                modifier = Modifier.weight(1f),
                singleLine = true,
            )
            Button(onClick = {
                if (albumHint.isNotBlank()) {
                    store.addAlbumMeta(albumHint)
                    albumHint = ""
                    tick++
                }
            }) { Text("登记") }
        }
        album.take(5).forEach { a ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(a.localUriHint, modifier = Modifier.weight(1f))
                OutlinedButton(onClick = {
                    store.deleteAlbum(a.id)
                    tick++
                }) { Text("删除") }
            }
        }

        Text("兴趣", style = MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = interest,
                onValueChange = { interest = it },
                label = { Text("兴趣") },
                modifier = Modifier.weight(1f),
                singleLine = true,
            )
            Button(onClick = {
                if (interest.isNotBlank()) {
                    store.addInterest(interest)
                    interest = ""
                    tick++
                }
            }) { Text("添加") }
        }
        interests.forEach { i ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(i.name, modifier = Modifier.weight(1f))
                OutlinedButton(onClick = {
                    store.deleteInterest(i.id)
                    tick++
                }) { Text("删除") }
            }
        }
    }
}

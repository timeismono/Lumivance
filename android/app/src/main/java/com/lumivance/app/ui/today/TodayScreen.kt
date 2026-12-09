package com.lumivance.app.ui.today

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
import com.lumivance.app.data.LocalLifeStore
import com.lumivance.app.data.LocalMemoryStore
import com.lumivance.app.data.LocalPersonalStore
import com.lumivance.app.data.LocalSuggest
import com.lumivance.app.ui.components.EmptyState
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@Composable
fun TodayScreen(
    store: LocalLifeStore,
    homeStore: LocalHomeStore? = null,
    memoryStore: LocalMemoryStore? = null,
    personalStore: LocalPersonalStore? = null,
) {
    var tick by remember { mutableStateOf(0) }
    val dayKey = remember {
        Instant.now().atZone(ZoneId.systemDefault()).toLocalDate().toString()
    }
    val todos = remember(tick) { store.todayTodos(dayKey) }
    val schedules = remember(tick) { store.todaySchedules(dayKey) }
    val suggestions = remember(tick) {
        if (homeStore != null && memoryStore != null && personalStore != null) {
            LocalSuggest.forToday(store, homeStore, memoryStore, personalStore)
        } else emptyList()
    }
    var draft by remember { mutableStateOf("") }
    var scheduleDraft by remember { mutableStateOf("") }

    Column(
        Modifier
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("今天", style = MaterialTheme.typography.headlineSmall)
        Text(
            "本地权威数据 · $dayKey（重启保留；默认同步关闭）",
            style = MaterialTheme.typography.bodySmall,
        )

        if (suggestions.isNotEmpty()) {
            Text("跨模块建议（仅提示，不自动执行）", style = MaterialTheme.typography.titleMedium)
            suggestions.forEach { s ->
                Text("· ${s.title}", style = MaterialTheme.typography.bodyMedium)
                Text(s.reason, style = MaterialTheme.typography.bodySmall)
            }
        }

        Text("今日待办", style = MaterialTheme.typography.titleMedium)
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
                label = { Text("新待办") },
            )
            Button(
                onClick = {
                    if (draft.isNotBlank()) {
                        store.createTodo(draft, dueDate = "${dayKey}T12:00:00.000Z")
                        draft = ""
                        tick++
                    }
                },
            ) { Text("添加") }
        }
        if (todos.isEmpty()) {
            EmptyState(title = "还没有今日事项", body = "添加一条待办，或从助手卡片审批写入。")
        } else {
            todos.forEach { todo ->
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Checkbox(
                        checked = todo.done,
                        onCheckedChange = {
                            store.updateTodo(todo.id, done = it)
                            tick++
                        },
                    )
                    Text(
                        todo.title,
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    OutlinedButton(onClick = {
                        store.deleteTodo(todo.id)
                        tick++
                    }) { Text("删除") }
                }
            }
        }

        Text("今日日程", style = MaterialTheme.typography.titleMedium)
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedTextField(
                value = scheduleDraft,
                onValueChange = { scheduleDraft = it },
                modifier = Modifier.weight(1f),
                singleLine = true,
                label = { Text("新日程标题") },
            )
            Button(
                onClick = {
                    if (scheduleDraft.isNotBlank()) {
                        val start =
                            Instant.now()
                                .atZone(ZoneId.systemDefault())
                                .withHour(10)
                                .withMinute(0)
                                .withSecond(0)
                                .toInstant()
                                .toString()
                        store.createSchedule(scheduleDraft, startAt = start)
                        scheduleDraft = ""
                        tick++
                    }
                },
            ) { Text("添加") }
        }
        if (schedules.isEmpty()) {
            Text("暂无日程", style = MaterialTheme.typography.bodySmall)
        } else {
            val fmt = DateTimeFormatter.ofPattern("HH:mm").withZone(ZoneId.systemDefault())
            schedules.forEach { s ->
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("${fmt.format(Instant.parse(s.startAt))}  ${s.title}")
                    OutlinedButton(onClick = {
                        store.deleteSchedule(s.id)
                        tick++
                    }) { Text("删除") }
                }
            }
        }
    }
}

package com.lumivance.app.ui.sensitive

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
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
import com.lumivance.app.data.LocalSensitiveStore

@Composable
fun SensitiveScreen(store: LocalSensitiveStore) {
    var tick by remember { mutableStateOf(0) }
    var amount by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("餐饮") }
    var steps by remember { mutableStateOf("") }
    var pendingDeleteExpense by remember { mutableStateOf<String?>(null) }
    var pendingDeleteHealth by remember { mutableStateOf<String?>(null) }
    val expenses = remember(tick) { store.listExpenses() }
    val health = remember(tick) { store.listHealth() }

    Column(
        Modifier
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text("敏感域 · 本地优先", style = MaterialTheme.typography.titleMedium)
        Text(
            "默认同步关闭；删除需二次确认。健康记录不构成医疗建议。",
            style = MaterialTheme.typography.bodySmall,
        )

        Text("记账", style = MaterialTheme.typography.titleSmall)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = amount,
                onValueChange = { amount = it },
                label = { Text("金额(元)") },
                modifier = Modifier.weight(1f),
                singleLine = true,
            )
            OutlinedTextField(
                value = category,
                onValueChange = { category = it },
                label = { Text("分类") },
                modifier = Modifier.weight(1f),
                singleLine = true,
            )
            Button(onClick = {
                val yuan = amount.toDoubleOrNull()
                if (yuan != null && category.isNotBlank()) {
                    store.addExpense(yuan, category)
                    amount = ""
                    tick++
                }
            }) { Text("记一笔") }
        }
        expenses.take(8).forEach { e ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "${e.category} ¥${"%.2f".format(e.amountCents / 100.0)}",
                    modifier = Modifier.weight(1f),
                )
                if (pendingDeleteExpense == e.id) {
                    Button(onClick = {
                        store.deleteExpense(e.id)
                        pendingDeleteExpense = null
                        tick++
                    }) { Text("确认删") }
                    OutlinedButton(onClick = { pendingDeleteExpense = null }) { Text("取消") }
                } else {
                    OutlinedButton(onClick = { pendingDeleteExpense = e.id }) { Text("删除") }
                }
            }
        }

        Text("健康（个人参考）", style = MaterialTheme.typography.titleSmall)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = steps,
                onValueChange = { steps = it },
                label = { Text("步数") },
                modifier = Modifier.weight(1f),
                singleLine = true,
            )
            Button(onClick = {
                val v = steps.toDoubleOrNull()
                if (v != null) {
                    store.addHealth("steps", v)
                    steps = ""
                    tick++
                }
            }) { Text("记录") }
        }
        health.take(8).forEach { h ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("${h.kind}: ${h.value ?: "-"}", modifier = Modifier.weight(1f))
                if (pendingDeleteHealth == h.id) {
                    Button(onClick = {
                        store.deleteHealth(h.id)
                        pendingDeleteHealth = null
                        tick++
                    }) { Text("确认删") }
                    OutlinedButton(onClick = { pendingDeleteHealth = null }) { Text("取消") }
                } else {
                    OutlinedButton(onClick = { pendingDeleteHealth = h.id }) { Text("删除") }
                }
            }
        }
    }
}

package com.lumivance.app.ui.generative

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * Native Compose registry for generative UI.
 * No WebView / HTML / JS execution.
 */
@Composable
fun GenerativeUiRenderer(
    plan: UiPlan,
    onAction: (UiAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth().padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            text = "schema ${plan.schemaVersion}" + (plan.planId?.let { " · $it" } ?: ""),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.secondary,
        )
        plan.components.forEach { component ->
            RenderComponent(component, onAction)
        }
    }
}

@Composable
private fun RenderComponent(component: UiComponent, onAction: (UiAction) -> Unit) {
    SourceTag(component.source)
    when (component.type) {
        "TextBlock" -> {
            Text(
                text = component.props["text"]?.toString().orEmpty(),
                style = MaterialTheme.typography.bodyMedium,
            )
        }
        "ImageBlock" -> {
            val kind = component.props["kind"]?.toString() ?: "unknown"
            Text("图片占位（来源标记：$kind / ${component.source}）— 生成图不可当作可操作 UI")
        }
        "BudgetTable" -> BudgetTableView(component)
        "ItineraryBlock" -> ItineraryView(component)
        "FormBlock" -> FormBlockView(component, onAction)
        "TodoConfirmCard", "ButtonBlock" -> ActionCard(component, onAction)
        else -> Text("未知组件已降级：${component.type}")
    }
}

@Composable
private fun SourceTag(source: String) {
    Text(
        text = "source:$source",
        style = MaterialTheme.typography.labelSmall,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(bottom = 2.dp),
    )
}

@Composable
private fun BudgetTableView(component: UiComponent) {
    val total = component.props["totalEstimate"]?.toString() ?: "-"
    val currency = component.props["currency"]?.toString() ?: "CNY"
    val rows = component.props["rows"] as? List<*> ?: emptyList<Any>()
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outline)
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text("预算表（估计）合计：$currency $total", style = MaterialTheme.typography.titleSmall)
        rows.forEach { row ->
            val map = row as? Map<*, *>
            val item = map?.get("item")?.toString() ?: "-"
            val amount = map?.get("amount")?.toString() ?: "-"
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(item)
                Text(amount)
            }
        }
        Text("金额来自估计标记，非实时报价", style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun ItineraryView(component: UiComponent) {
    val items = component.props["items"] as? List<*> ?: emptyList<Any>()
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text("行程", style = MaterialTheme.typography.titleSmall)
        if (items.isEmpty()) {
            Text(component.props["items"]?.toString() ?: "（无行程项）")
        } else {
            items.forEach { row ->
                val map = row as? Map<*, *>
                val time = map?.get("time")?.toString().orEmpty()
                val title = map?.get("title")?.toString().orEmpty()
                Text("$time  $title")
            }
        }
    }
}

@Composable
private fun FormBlockView(component: UiComponent, onAction: (UiAction) -> Unit) {
    val fields = component.props["fields"] as? List<*> ?: emptyList<Any>()
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outline)
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text("表单（只读展示）", style = MaterialTheme.typography.titleSmall)
        fields.forEach { field ->
            val map = field as? Map<*, *>
            Text("${map?.get("label") ?: "-"}：${map?.get("value") ?: ""}")
        }
        ActionCard(component, onAction)
    }
}

@Composable
private fun ActionCard(component: UiComponent, onAction: (UiAction) -> Unit) {
    var pending by remember(component.id) { mutableStateOf(false) }
    val label = component.props["label"]?.toString()
        ?: component.props["title"]?.toString()
        ?: "确认"
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outline)
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(label, style = MaterialTheme.typography.titleSmall)
        if (component.action?.requiresApproval == true) {
            Text("需要审批后才会真正写入", style = MaterialTheme.typography.bodySmall)
        }
        if (!pending) {
            Button(
                onClick = { pending = true },
                enabled = component.action != null,
            ) {
                Text(if (component.action == null) "无动作" else "请求执行")
            }
        } else {
            Text("二次确认：将经能力网关，不会执行模型脚本", style = MaterialTheme.typography.bodySmall)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    component.action?.let(onAction)
                    pending = false
                }) {
                    Text("确认经网关")
                }
                OutlinedButton(onClick = { pending = false }) {
                    Text("取消")
                }
            }
        }
    }
}

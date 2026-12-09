package com.lumivance.app.ui.legal

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

/** About / legal summary for distribution candidate (P29). */
@Composable
fun LegalPanel(versionName: String = "1.0.0-candidate") {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("关于与合规", style = MaterialTheme.typography.titleMedium)
        Text("Lumivance · $versionName", style = MaterialTheme.typography.bodyMedium)
        Text(
            "发布门禁候选版：未公开商店上架。支付未启用。导出与删除不设会员墙。",
            style = MaterialTheme.typography.bodySmall,
        )
        Text(
            "隐私政策 / 用户协议目前为仓库草案（docs/legal），上架前由运营主体终稿。",
            style = MaterialTheme.typography.bodySmall,
        )
        Text(
            "包名 com.lumivance.app 与分发渠道待法律/主体确认（PD-10 / PD-11）。",
            style = MaterialTheme.typography.bodySmall,
        )
        Text(
            "服务端：GET /v1/billing/policy · POST /v1/billing/checkout → PAYMENTS_DISABLED",
            style = MaterialTheme.typography.bodySmall,
        )
    }
}

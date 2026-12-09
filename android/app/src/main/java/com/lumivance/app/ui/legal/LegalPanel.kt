package com.lumivance.app.ui.legal

import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.lumivance.app.BuildConfig

/** About / legal summary for distribution candidate (P29). */
@Composable
fun LegalPanel(versionName: String = "1.0.0-candidate") {
    val context = LocalContext.current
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
        Text(
            "公开上线：NO_GO_PUBLIC · paymentsEnabled=false · UI 3.0 U01 设计系统基建（非完整重构）。",
            style = MaterialTheme.typography.bodySmall,
        )
        if (BuildConfig.DESIGN_GALLERY_ENABLED) {
            OutlinedButton(
                onClick = {
                    runCatching {
                        val intent = Intent()
                        intent.setClassName(context, "com.lumivance.app.DesignGalleryActivity")
                        context.startActivity(intent)
                    }
                },
            ) {
                Text("Design Gallery（仅 Debug）")
            }
        }
    }
}

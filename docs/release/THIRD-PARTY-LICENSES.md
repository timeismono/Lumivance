# 第三方依赖与资产清单

**声明**：未完成法务终审的资产标记「待确认」，**不得**宣称可直接商业化分发。

| 资产 / 依赖 | 来源 | 版本策略 | 许可 | 再分发 | 状态 |
|---|---|---|---|---|---|
| React Bits 相关视觉源 | 工程内移植/参考 | 见 android/web assets | 待确认 | 待确认 | 待确认 |
| Strands / Electric Border 等视觉 | Living Light 资源 | 工程锁定 | 待确认 | 待确认 | 待确认 |
| AndroidX / Compose / Kotlin | Google/JetBrains | Gradle 锁定 | Apache-2.0 等 | 按上游 | 已引入 |
| NestJS / Node 依赖 | npm | package-lock | 各包 license | 按上游 | 见 server |
| PostgreSQL / 驱动 | 上游 | 部署环境 | 各自许可 | — | — |
| 字体 / SVG / 图片 | `android`/`assets` | 仓库内 | **逐项待确认** | 待确认 | 待确认 |

生成机器可读清单建议：`cd server && npx license-checker --summary`；Android 用 Gradle 依赖报告。结果可附于 `docs/ui3/evidence/u09/`。

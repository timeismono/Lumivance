# P28 · RC 安全 / 隐私 / 稳定性 / 灾备审计

> 复测日期：2026-12-09（Asia/Shanghai）

## 威胁复测

| ID | 结论 | 证据 |
|---|---|---|
| T-01 越权跨空间 | PASS | `identity.service.spec` 跨 space Forbidden |
| T-02 提示注入工具 | PASS | 能力白名单 + 审批；E4 DEFERRED |
| T-03 日志泄漏 | PASS | 导出敏感域计数；`redactSensitive` |
| T-04 重放写入 | PASS | 审批 token 消费（既有网关） |
| T-05 恶意 Schema | PASS | UI/module 校验 + `/v1/extensions/validate` |
| T-06 供应链 | PASS | lockfile + `scripts/license-inventory.mjs` |
| T-07 客户端伪造批准 | PASS | 批准仅服务端 |
| T-08 Test/Prod 密钥 | PASS | test env 隔离（P24）；`.env` gitignore |
| T-09 附件穿越 | PARTIAL | 首期附件面窄；类型白名单保留 |
| T-10 Release 调试口 | PASS | `DevController` production / ENABLE_DEV_ROUTES 门禁单测 |

## 发布阻断核对

| 项 | 结果 |
|---|---|
| 跨用户读写成功（应失败） | 负例通过 |
| 模型输出绕过审批写入 | 高风险/写能力需 token 或有限预授权边界 |
| 隐藏/卸载误删事实 | 产品契约保留；擦除仅确认短语 |
| 撤销记忆仍进检索 | `memory.store` 负例 |
| Release 含调试口或真密钥 | 门禁 + `security-audit.mjs` |

## 残留 / 诚实标注

- 无国家级对抗 E2E 加密承诺  
- Gradle Android 单测 worker 环境问题不掩盖 APK 构建证据  
- 厂商杀进程通知不准时 — 不宣称必达  

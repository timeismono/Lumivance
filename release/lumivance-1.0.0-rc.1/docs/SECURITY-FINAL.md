# 最终安全审计 — 1.0.0-rc.1

## 复验域

| 域 | 结论（RC） | 备注 |
|---|---|---|
| Identity | PASS w/ limits | 生产禁固定 OTP |
| LocalLock | PARTIAL | 真机生物/硬件 Keystore 未充分 |
| Native Bridge | PASS | u09-rc1 |
| API Key Vault | PASS | 勿提交 Git |
| SSRF | PASS w/ tests | Gateway 边界 |
| 用户隔离 | PASS | |
| Agent 权限 / 审批绑定 | PASS/PARTIAL | 见重启场景 |
| Gateway 幂等 | PASS | U08 磁盘持久化 |
| Gateway 双写一致性 | PARTIAL | 需持续监控 |
| 模块 Schema | PASS | |
| 提示词注入 / 动态 UI | PASS/PARTIAL | 持续对抗 |
| 配置包导入 / 文件访问 | PASS/PARTIAL | |
| 日志脱敏 | PASS/PARTIAL | |
| Release Guard | PASS | 拒不安全 Production |

## U08 60 分钟稳定性：重启相关 12 次失败

服务端主动重启窗口内请求失败属预期中断。复验关注：

- 任务是否丢失 / 重复执行  
- 部分写入 / 审批状态丢失  
- 幂等记录丢失 / 恢复后不一致  

**结论（RC）**：幂等已落盘；重启窗口失败计入已知运维风险，**非**静默成功。证据：`docs/ui3/evidence/u08/` 与 U08 报告。U09 不删除该阻塞说明。

## Production 硬禁

固定 OTP、FileCapture 邮件、弱安全参数、测试绕过、明文凭证、支付开启、不必要调试。

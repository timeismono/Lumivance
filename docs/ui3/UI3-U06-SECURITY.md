# UI3-U06 Security

## 配置不得修改

Identity Engine、LocalLock、Authentication Policy、Native Bridge 权限、Capability Gateway、Approval Center 策略、用户数据归属、服务端核心逻辑、其他账户配置。

## 平台守卫

- `nav.me` 不可隐藏  
- 不可一次隐藏到仅剩 0 个可发现核心页  
- AI autonomy 枚举受限；`weightsEffective=false`（未接入调度算法）  
- 录音/敏感能力仍走既有权限与审批  
- HostBridge `personalConfig` 白名单动作；无 eval  

## 审批后双写 Gateway（审计）

`capability-gateway.ts`：

- 写能力支持 `idempotencyPolicy: client_key`  
- 命中 `spaceId:capabilityId:idempotencyKey` 返回 `idempotent: true`，避免重复写入  
- 审批令牌单次绑定参数；参数变更需重新审批  

**PARTIAL**：内存 Map 幂等，进程重启丢失；跨节点一致性未做。失败恢复依赖重新审批 + 客户端重试。不在 U06 扩大 Gateway 重构。

## 主题包

导入拒绝含密钥/可执行痕迹的包（见 scene6）。

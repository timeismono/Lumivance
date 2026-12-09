# UI Hybrid P1 · 产品主入口切换

> 时间：2026-12-09（Asia/Shanghai）  
> 分支：`feature/hybrid-ui`  
> 决策：用户确认 **混合**  
> `paymentsEnabled=false` / `NO_GO_PUBLIC`：**未改**

## 本轮完成

1. 架构文档：`docs/ui3/HYBRID-ARCHITECTURE.md`  
2. `HostBridge` + `HostBridgeSchema`：白名单、Schema、审计日志、`capabilityIntent` 仅 `needs_approval`  
3. `HybridActivity`：主启动器，本地 AssetLoader 加载 Demo 视觉包  
4. Compose `MainActivity` **保留**，桌面图标「Lumivance Compose」  
5. Visual Parity Activity 保留作对照  
6. Schema 单测：`HostBridgeSchemaTest`

## 启动

```text
adb shell am start -n com.lumivance.app/.hybrid.HybridActivity
adb shell am start -n com.lumivance.app/.MainActivity
```

## 明确未做（P2+）

- Web 读写真实 LocalLifeStore（需审批流 UI）  
- 麦克风 / ASR / TTS / Identity  
- React/TS 工程化视觉仓  
- 删除 Compose

## 停点建议

P1 基座可验收后，下一指令再开 P2（受控待办投影与审批写入）。

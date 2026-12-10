# UI3-U04 · 开发前全面审计

基线：`44e2f4c`（U03 seal）。分支：`feature/u04-lumi-intelligence-engine`。

## 阶段拆分

| 阶段 | 主题 | 依赖 |
|---|---|---|
| U04-A | Model Gateway / Provider / 凭证仓 / 成本 / 模型中心 | 无 |
| U04-B | 对话 + 真实流式 + LumiState + 持久化 | A |
| U04-C | Lumi Voice（ASR/TTS/RMS） | B（共享会话） |
| U04-D | 多模态附件 + Generative UI + Tool Gateway 接线 | B |
| U04-E | Memory / Context / 自主程度 | B、D 工具 |
| 封板 | 文档 / MuMu / APK / STOP_NO_U05 | 全部 |

## 禁止

- 重复开发已验证网关/审批能力。  
- 将 Living 原型模拟当作真实 ASR/TTS/流式。  
- 提前建设完整 U05 Agent/Studio。  
- 虚报帧率、伪造流式、伪造工具执行。  
- `paymentsEnabled=true` / 公网放行。

## 结论

服务端 Intelligence 骨架（P10–P14）可复用；缺口集中在多 Provider、凭证仓、SSRF、持久会话、Living 流式 UI、真实语音、附件与 Generative 渲染。U04 以接线与硬化为主，不以重写替代。

# UI3-U04 · Lumi Intelligence Engine 1.0 — 交付报告

| 项 | 值 |
|---|---|
| 基线 | `44e2f4c`（U03 seal） |
| 分支 | `feature/u04-lumi-intelligence-engine` |
| 结论 | **CONDITIONAL_PASS** |
| 门禁 | `paymentsEnabled=false` · `NO_GO_PUBLIC` |
| 停止 | **STOP_NO_U05** |

## 阶段验收

| 阶段 | 状态 | 要点 |
|---|---|---|
| U04-A | PASS | Model Center、凭证仓、SSRF、用量账本、多 Adapter；系统网关 MiniMax ping PASS |
| U04-B | PASS | 真实 SSE（`response.*` + 兼容别名）、会话持久化、取消/重命名、LumiState THINKING 联动 |
| U04-C | CONDITIONAL | SpeechRecognizer + TTS + RMS；MuMu 麦克风/音频焦点 → **B-MUMU-MIC**（真机补验） |
| U04-D | CONDITIONAL | 附件选择器 + Generative UI 渲染 + 周末场景 uiPlan；图像生成/视觉上游 **BLOCKED** |
| U04-E | PASS | Memory 字段扩展、Context Engine/preview、默认可解释「确认后执行」 |

## 真实调用证据

- `docs/ui3/evidence/u04/stream-deltas.txt` — `response.text.delta` 真实上游增量  
- `docs/ui3/evidence/u04/stream-weekend.txt` — 周末预算 Generative UI artifact  
- `docs/ui3/evidence/u04/usage-sample.json` — 用量账本  
- `docs/ui3/evidence/u04/context-preview.json` — 上下文预览  
- Ping：`MiniMax-M3.1-Flash` content=`ok`

## MuMu

- ADB：`127.0.0.1:16384` · MuMu Player 12 `shell\adb.exe`  
- 截图：`evidence/u04/android/*-ok.png`、`voice-page.png`  
- 视频：`evidence/u04/u04-voice.mp4`（页面/权限交互；**不以 Visual Lab 冒充真实语音闭环**）  
- 冷启动 wall median（5 次 stopwatch）：**2353ms**；`am start -W` TotalTime 样本 **2210ms**  
- 对照 U03 报告 1178ms：测量口径/机况不同，**不虚报优于历史**；本轮未宣称回归改善  

## APK

| 项 | 值 |
|---|---|
| 路径 | `docs/ui3/evidence/u04/Lumivance-u04-debug.apk` |
| SHA-256 | `CEFAAF41BE61399DD3896CA21385F3E2BBB99D264BD2DCA8317050749DAE3A68` |

## BLOCKED / 已知缺陷

| ID | 说明 |
|---|---|
| B-MM-IMG / B-MM-VISION | love-study 多模态 404 |
| B-ANTHROPIC-KEY | 无授权 Anthropic 密钥则不可 E2E |
| B-MUMU-MIC | MuMu 宿主麦/焦点不可靠 → 真机验收 |
| D-STREAM-EMPTY | 个别长中文请求上游空正文；已用 uiPlan 文本兜底展示 |
| D-MC-GUEST | 模型中心刷新需有效服务端登录；访客只读提示诚实 |

## 回滚

```text
git checkout 44e2f4c
# 或 revert feature/u04-lumi-intelligence-engine 上 U04 提交
```

文件仓：`server/data/chat`、`ai-vault`、`ai-usage`、`memory` 独立，可备份后删除。

## U05 接入契约（仅预留，不实现）

- Agent：既有 `/v1/agent/*` + capability approval；U04 不扩展自动化调度  
- Studio：既有 propose/publish；U04 不生成完整模块工厂  
- Voice 全双工 / 低延迟插话：基础链路稳定后单独立项  

## 文档索引

见同目录：`AI-MODEL-GATEWAY.md`、`AI-PROVIDER-MATRIX.md`、`AI-STREAMING-CONTRACT.md`、`LUMI-VOICE-ENGINE.md`、`GENERATIVE-UI-SCHEMA.md`、`TOOL-GATEWAY.md`、`MEMORY-ENGINE.md`、`CONTEXT-AUTHORIZATION.md`、`UI3-U04-AUDIT.md`、`UI3-U04-PERFORMANCE.md`、`UI3-U04-REGRESSION.md`、`UI3-U04-SECURITY.md`

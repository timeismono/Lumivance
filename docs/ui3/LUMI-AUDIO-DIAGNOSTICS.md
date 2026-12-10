# Lumi Audio Diagnostics（U04.1）

## 入口

Me → **音频诊断**（内部测试页 `audioDiag`）  
Bridge：`audioDiag`（`query|startCapture|stopCapture|startAsr|stopAsr|speak|stopTts|release`）  
自动探针：`HybridActivity --ez audioDiagAuto true` → `files/u041-audio-diag.json`

## 显示项

麦克风授权 · 采集状态 · 采样率/声道 · pcmValid · frames · 实时 RMS · ASR 可用/部分/最终结果 · TTS 状态 · 音频焦点 · 最近错误 · A–G 分类提示

## 安全

- 不默认录音；需用户主动点采集/ASR  
- **不保存原始 PCM/录音文件**  
- 不回传 API Key / 会话令牌  
- 离开页面 / onPause / onStop / LocalLock 路径释放采集  

## MuMu 实测结论（见 `evidence/u04.1/u041-audio-diag.json`）

| 类 | 结论 |
|---|---|
| B 权限 | PASS（adb grant 后 `micPermission=true`；安装初值曾为 false） |
| C AudioRecord | PARTIAL：可 init@16kHz mono，有 frames；RMS≈1e-5 近静音 |
| A 宿主麦 | **LIKELY**：Windows 隐私 Allow，但 Realtek 麦设备状态 Unknown；MuMu 输入近静音 |
| D SpeechRecognizer | **BLOCKED**：`isRecognitionAvailable=false`；无 `RECOGNIZE_SPEECH` Activity |
| E ASR 网络 | N/A（未到达服务调用） |
| F TTS | **BLOCKED**：无可用引擎 / 中文语音包 |
| G 应用代码 | AudioRecord/诊断路径工作正常；非伪数据 |

完整闭环语音 **不得标 PASS**（缺 D+F，且 A/C 能量不足）。真机验收要求：系统 ASR + 中文 TTS + 可听见的宿主/设备麦。

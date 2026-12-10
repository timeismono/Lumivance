# Lumi Voice Engine（U04-C）

## 架构（首版）

分段多轮：`Audio capture → ASR → AI → TTS → playback`

| 层 | 实现 |
|---|---|
| ASR | Android `SpeechRecognizer`（系统识别；可能联网，UI 须说明） |
| TTS | Android `TextToSpeech` |
| 音量 | Recognizer RMS → 平滑 `audioLevel` 0..1 → LumiState |
| Bridge | `voiceSession` start/stop/pause/resume/query |
| 页面 | Living Voice；Today/Assistant Orb 进入 |

## 生命周期

- 仅前台；离开页面 / LocalLock / 退后台 → stop + release  
- 权限拒绝 → 文字降级，不伪监听  
- TTS 播放中不并行 ASR（防回授）  
- 不持久化原始录音  

## MuMu

若宿主麦克风不可用 → `BLOCKED`（B-MUMU-MIC），列入真机验收。Visual Lab 模拟不得替代真实语音证据。

## 诚实标志

事件字段 `asr` / `tts` 仅在引擎真实使用时为 true；`stub` 不得在真实路径为 true。

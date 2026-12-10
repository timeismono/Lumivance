# UI3-U06 Blockers / PARTIAL

## 保留自 U05.1

- 真实语音会话 / ASR·TTS 生产就绪：BLOCKED  
- 视觉模型多模态完整：BLOCKED  
- AI 图像生成：BLOCKED  
- Studio 钓鱼模块 template_fallback ≠ 自由创造成功：规则保留  
- 云同步：BLOCKED（明确未实现）  

## U06 PARTIAL

| 项 | 说明 |
|---|---|
| AI Designer 全量 model | 6 次中 3 次 model，3 次 heuristic（已标注） |
| MuMu 手动编辑完整录屏 | 坐标点击不稳定；提供静态截图 + 服务端 E2E；UI 代码已进壳 |
| 模型权重 UI | `weightsEffective=false`，非装饰生效参数 |
| Gateway 幂等持久化 | 内存 Map；重启丢失 |
| 拖动手势 | 首版上移/下移可访问替代；像素级 DnD 未做 |
| 跨设备主题市场 | 明确不做 |

## 非阻塞

Personal Config Engine、预设、草稿/应用、版本、主题包、账户隔离、安全回退、API E2E 十场景已通过。

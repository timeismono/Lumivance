# Lumivance · 设计系统（P05 候选）

> 2026-12-08（Asia/Shanghai）｜实现状态：Compose token/壳代码已落仓；**真机截图/UI 测试因 SDK 空未跑**

---

## 1. 品牌气质

温暖、成熟、精致、高可读；低饱和生活化；不做赛博紫光、不做报纸风、不做默认 Inter 堆叠感（工程暂时可用系统/平台字体，正式品牌字体待素材授权后替换）。

## 2. 色板（CSS/Compose 变量候选）

| Token | Light | Dark | 用途 |
|---|---|---|---|
| `--lv-bg` | `#F7F3EC` 暖象牙 | `#1C1A17` | 页面底 |
| `--lv-surface` | `#FFFCF7` | `#26221D` | 内容面 |
| `--lv-ink` | `#2A2622` | `#F3EEE6` | 主文字 |
| `--lv-muted` | `#6E675E` | `#A79F94` | 次级文字 |
| `--lv-accent` | `#5F6F52` 鼠尾草绿 | `#8FA37A` | 主强调 |
| `--lv-accent-soft` | `#D7E0CF` | `#3A4334` | 轻强调底 |
| `--lv-warm` | `#A67C5D` 浅暖棕 | `#C4A28A` | 次强调 |
| `--lv-danger` | `#9B4A3C` | `#D9897C` | 错误 |
| `--lv-border` | `#E4DCD0` | `#3A342C` | 分割 |

禁止默认：紫靛渐变主题、奶油+#F4F1EA+陶土套餐、强 glow。

## 3. 字体与触控

- 显示/正文：优先可读人文无衬或平台默认；后续换品牌字体须授权清单。  
- 正文可读；支持系统字体缩放。  
- 触控目标 ≥ 48dp；底部导航项足够分离。

## 4. 导航契约（候选 ID，供生成式 UI 稳定引用）

| Nav ID | 标签 | 说明 |
|---|---|---|
| `nav.today` | 今天 | 首页 |
| `nav.life` | 生活 | 模块清单 |
| `nav.assistant` | 助手 | 对话 |
| `nav.memory` | 记忆 | 记忆治理 |
| `nav.me` | 我的 | 设置/主权 |

用户可恢复默认导航（P21）；核心退出/恢复入口不可被私人配置删除。

## 5. 组件 ID（生成式 UI 预留）

`TextBlock` · `ImageBlock` · `TodoConfirmCard` · `EmptyState` · `ErrorState` · `OfflineBanner` · `LoadingBlock`

业务逻辑不写死在 Composable 深层；状态由 ViewModel/用例提供（后续轮次接线）。

## 6. 状态

必须覆盖：空、加载、错误、离线、演示/尚未启用。图片不是功能。

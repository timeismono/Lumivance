# Lumivance · 设计系统（P27 Beta 收敛）

> 2026-12-09（Asia/Shanghai）｜P05 候选 → **P27 Beta 锁定**（PD-12）  
> 实现：Compose token + 字阶 + 高对比度方案；真机构建视 SDK/Gradle 证据。

---

## 1. 品牌气质

温暖、成熟、精致、高可读；低饱和生活化；不做赛博紫光、不做报纸风、不做默认 Inter 堆叠感。Beta 使用平台无衬字阶；授权品牌字体上架前替换。

## 2. 色板（锁定）

| Token | Light | Dark | 用途 |
|---|---|---|---|
| `--lv-bg` | `#F7F3EC` | `#1C1A17` | 页面底 |
| `--lv-surface` | `#FFFCF7` | `#26221D` | 内容面 |
| `--lv-ink` | `#2A2622` | `#F3EEE6` | 主文字 |
| `--lv-muted` | `#6E675E` | `#A79F94` | 次级（大字 AA） |
| `--lv-accent` | `#5F6F52` | `#8FA37A` | 主强调 |
| `--lv-accent-soft` | `#D7E0CF` | `#3A4334` | 轻强调底 |
| `--lv-warm` | `#A67C5D` | `#C4A28A` | 次强调 |
| `--lv-danger` | `#9B4A3C` | `#D9897C` | 错误 |
| `--lv-border` | `#E4DCD0` | `#3A342C` | 分割 |

高对比度（可选）：浅色 ink `#141210` / bg `#FFFDF9`；深色 ink `#FFF8F0` / bg `#0C0B0A`。

禁止默认：紫靛渐变主题、奶油+#F4F1EA+陶土套餐、强 glow。

## 3. 字体与触控

- 正文跟随系统字体缩放。  
- 触控目标 ≥ 48dp（`minTouchTarget`）。  
- 空 / 错 / 离线 / 加载态提供合并语义与 liveRegion。

## 4. 导航契约

| Nav ID | 标签 |
|---|---|
| `nav.today` | 今天 |
| `nav.life` | 生活 |
| `nav.assistant` | 助手 |
| `nav.memory` | 记忆 |
| `nav.me` | 我的 |

「我的」不可被私人配置隐藏；可「恢复默认」。

## 5. 组件

`TextBlock` · `ImageBlock` · `TodoConfirmCard` · `EmptyState` · `ErrorState` · `OfflineBanner` · `LoadingBlock` · `DemoBadge`（Beta 标注）

## 6. 对比度门槛（P27）

- 主文字 / 危险色 vs 底：WCAG AA（≥ 4.5:1）  
- 次级 muted：至少大字 AA（≥ 3:1）  
- 单测：`ContrastTest`

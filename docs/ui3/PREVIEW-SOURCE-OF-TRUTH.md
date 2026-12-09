# Living Light 视觉真源

> 更新：2026-12-09 Asia/Shanghai

## 强制约定

**视觉与页面结构必须以以下文件为准：**

`docs/ui3/Lumivance-Preview.html`  
（同步自桌面 `D:\CloudMusic\桌面\Lumivance-Preview.html`）

同期副本：

- `docs/ui3/design-pack/Lumivance-UI-3.0/Lumivance-Preview.html`
- `docs/ui3/design-pack/Lumivance-UI-3.0/source/index.html`

## 含义

1. Android 正式页面重构必须按该预览的 **11 页结构、排版层次、玻璃底栏、Hero/Orb、色板与动效语义** 还原为原生 Compose。
2. 禁止用普通 Material 卡片堆叠冒充完成。
3. 禁止 WebView 套壳该 HTML；预览仅作设计真源与对照。
4. U01 已对齐 tokens（`#F7F7F2` / `#335E50` / 夜色 / 高对比）；**整页观感对齐属于 U02+ 页面重构，不以 U01 Design Gallery 替代验收。**

## 11 页映射

| 预览 page | 文案 | Android 目标 |
|---|---|---|
| today | 今天 | Today |
| life | 生活 | Life |
| assistant | 助手 | Assistant |
| memory | 记忆 | Memory |
| profile | 我的 | Me |
| voice | 语音交流 | Voice（U04 真语音前仅 UI） |
| agent | Agent 任务 | Agent |
| studio | Studio 创造 | Studio |
| privacy | 隐私与数据 | Privacy |
| appearance | 外观与动效 | Appearance |
| about | 关于与合规 | About |

## 打开方式

```text
start docs\ui3\Lumivance-Preview.html
```

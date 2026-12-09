# P21 — 主题 / 布局 / 导航个性化

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS**

## 交付

- `/v1/experience/*`：主题、密度、navOrder、hiddenNav、homeSections、reset
- 保护：`nav.me` 不可隐藏
- Android：主题切换、密度、导航上下移/隐藏、顶栏恢复默认
- 文档：`docs/architecture/PERSONAL-EXPERIENCE.md`

## 证据

```text
jest experience.store → pass
冒烟：PUT dark+compact；隐藏 memory 时剔除 me；reset 回 system
```

## 未宣称

云端体验同步、品牌字体授权替换、完整可视化布局编辑器。

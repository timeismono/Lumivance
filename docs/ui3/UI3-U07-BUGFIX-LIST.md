# UI3-U07 Bugfix List

| ID | 级 | 问题 | 处理 |
|---|---|---|---|
| U07-P0-01 | P0 | 冷启动同时拉取 Agent/Studio/Automation 投影 | 改为 `requestCore` + 延迟 `requestHeavy` |
| U07-P0-02 | P0 | 启动即 `pcLoad` 拉全量个性化 | 延迟 1.6s |
| U07-P1-01 | P1 | Me 页技术项平铺（Provider/音频诊断/Agent） | 简洁模式 +「显示高级功能」 |
| U07-P1-02 | P1 | 用户文案暴露 Provider/Gateway 等术语 | 改为「模型服务 / AI 服务」等；技术名仅高级可见 |
| U07-P1-03 | P1 | Toast 样式不统一 | `u07-feedback` 分级提示 |
| U07-P1-04 | P1 | 错误码直出 | `friendlyError` 映射 |
| U07-P2-01 | P2 | 触控区偏小 | CSS `min-height: 48px` |
| U07-P2-02 | P2 | Empty state 风格不一 | `u07-empty` |
| U07-P2-03 | P2 | 后台仍可跑视觉循环 | visibility → pause reduceMotion |
| U07-P2-04 | P2 | Motion 时长与 U07 建议不完全对齐 | MotionPolicy transition 200ms |
| U07-P3-01 | P3 | 六套主题同屏对照录屏不足 | 文档 PARTIAL；API 预设仍可用 |
| U07-P3-02 | P3 | 坐标点击录屏偶发偏页 | 已有连续操作 mp4；精确手势 U08 |

未改：Identity 安全流、Gateway 审批语义、paymentsEnabled。

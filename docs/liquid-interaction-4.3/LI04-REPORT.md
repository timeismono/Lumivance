# LI04 · 真实异步状态与草稿保护

统一 `LiquidAsync` 13种视图状态、请求序列与缓存标识，接入today/life/memory/me/agent/studio真实Native projection回调及projectionDirty事件。重试只重新读取投影，不重放审批/业务写入/模型请求。空记录继续使用业务自己的空状态，不伪造示例。短请求骨架延后显现，仅首次无缓存显示，返回/刷新保留已取得内容；失败显示OFFLINE/ERROR等恢复面板，有缓存失败标STALE。认证/权限错误清除该缓存并清理转场副本。

骨架按Today英雄区、Life/Studio网格及列表布局分型，深色/高对比度沿用主题，reduceMotion停流光。不是所有页面都已具备精确布局骨架，Assistant流式/模型/原生设置仍沿用既有状态，后续逐域整合。

`LiquidSheets`提供未提交输入关闭确认、Tab焦点循环、Escape/系统返回顺序、Sheet进入/退出动画。退出使用finished完成后移除DOM；快速第二次返回立即完成旧层再继续路由，防吞返回。原生安全审批不受此Web弹层辅助器控制。

验证：新增浏览器/mock host测试共15组通过，包括STALE保留、无宿主OFFLINE、脏日记返回继续编辑/放弃；原导航43项、Sheet22项通过。第一次新增缓存测试因测试替换渲染器未恢复失败，修正隔离并复跑通过；不是将失败改成PASS。Android已构建code54并安装MuMu user10，后续设备体验记录单列。

结论PARTIAL。保存失败保留Sheet、统一全局Undo、所有异步域状态、拖拽关闭/多级展开、实体级草稿与全页面无障碍仍未全部完成。当前不声称LI04完整通过。

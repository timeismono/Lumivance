# Android 返回回归

最终 APK 上实际从 Me 进入 Appearance、Model Center，再按系统返回，均回到 Me。从 Assistant 进入 Agent、Studio 后按系统返回，均回到 Assistant，三轮测试对话保留。前后截图在 evidence 中以 back-from-* 命名。

返回栈在根空间切换时清空，子页面记住来源。弹层优先关闭。键盘与安全区域使用 Android Insets。Memory Detail、私人模块、Visual Lab、身份中心、主题及布局编辑的完整回归仍待补齐。未保存编辑状态的确认不完整，暂列 PARTIAL。

旧历史按钮直接等待 postMessage 的返回值，而 Android WebMessage 原生回包为异步事件。G01 通过 replyId 将原生响应对应至发起请求的回调，桥接处理前剥离该字段，再执行原有业务 Schema 校验。历史列表和重新打开会话已实测。

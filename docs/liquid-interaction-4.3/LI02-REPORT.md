# LI02 · 返回与共享元素基础

基线 LI01 `a74869e`。新增本地 `li-motion.js/css`，WAAPI + FLIP，不引入依赖或远程资源。卡片来源通过业务 data 属性定位，不持久化元素快照；返回重新读取当前源卡片边界，消失/离屏降级为空间位移。快速导航取消旧作业，动画 finished 收尾，布局以 RAF 协调，不用固定延时掩盖竞态。

同页刷新保留表单输入与光标，导航按路由恢复滚动和输入；只在内存保留最多24路由，不存密码/文件输入。临时视觉副本 inert、aria-hidden，移除输入/Canvas/嵌入媒体/重复ID，过渡期隐藏真实对应表面防止重影；完成后真实内容接管。后台/pagehide/原生 onPause 清理副本与缓存。安全层权威和审批协议未改。

AndroidX BackEventCompat 回调映射开始/进度/取消/提交；取消不弹栈，恢复几何。只有支持系统才会触发该回调；浏览器测试注入 JS 进度不等于真机预测返回已验收。根页仍沿用现有交给宿主的返回契约。

## 实际验证

- Android offline assembleDebug + testDebugUnitTest：BUILD SUCCESSFUL，2m36s；60项JVM断言（11 suites）全部0失败/0错误。使用既有临时隔离build目录与JSON依赖解析init，未改项目构建依赖。
- 合并 Manifest 静态信任检查：通过，唯一导出Launcher，无deep-link数据入口，来源/主frame检查存在。该检查不等于动态渗透测试。
- `tools/li-motion-test.cjs`：10组浏览器 + mock host行为检查通过；覆盖共享展开/收回、快速导航中断、来源删除、输入恢复、预测取消、reduce motion、缓存清理、窄屏。
- `tools/ll4-nav-test.mjs`：43通过；`tools/ll4-sheet-test.mjs`：21通过。修复两脚本Windows file URL路径，截图目录可通过环境变量隔离，历史证据保留。
- `evidence/li02-*.png`：浏览器实际动画 seek 采样，首/中/倒数第二/末帧；不是Android实机逐帧和60FPS证明。视觉检查发现重影后增加隐藏底层策略，复跑行为检查通过。

## 仍未整体通过

编辑脏状态确认、多级Sheet退出生命周期、同路由不同实体的草稿键、相册缩放、真实系统预测返回及帧时间仍待后续收尾。当前视图刷新仍重建内容DOM，尚未解决整个Lumi引擎重挂成本。需MuMu运行最新APK与逐帧；真实设备的TalkBack/硬件/权限保持未验收。LI02结论PARTIAL，不升级历史G01或公开门禁。支付关闭，PUBLIC=NO_GO_PUBLIC。

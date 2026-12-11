# LI06 · 兼容与资源收尾

本机MuMu Android，独立G01-QA user10，1080×1920，WebView **110.0.5481.154.1**。实际版本不支持Chrome111才引入的同文档View Transition，因此采用WAAPI/FLIP兼容路径。已安装code54并取得Today/Life实际截图；普通原生返回、访客离线错误与连接失败已观察，完整旅程另列。

修复Lumi引擎确定性资源问题：Orb移除document.visibilitychange监听；Electric销毁时移除监听和ResizeObserver；同一连接Canvas的remount复用实例；渲染后挂载请求合并为一个RAF；隐藏页面取消调度和FPS采样；隐藏的旧2D Orb不再在GL下面持续绘制；reduceMotion不保留Orb非必要循环。低核心/低内存设备降Eco，保留五档和原Canvas/Static回退。

浏览器实测：12次完整同页重建前后visibility监听数量7→7；重挂复用同一个GL Canvas；一个Orb、零Energy。Caps原FPS字段实际是RAF调度回调频率（测试环境236），不是GPU实际输出帧率；界面改成明确“RAF调度采样”，不据此声称60FPS。

注册的23页在320/400/600 CSS像素下均可渲染且根文档无横向溢出，详见page-layout-matrix.json。这只检查结构与溢出，不代表字号/TalkBack/所有业务操作通过。

MuMu的dumpsys gfxinfo出现新版Janky=0而legacy≈75%的不一致统计，GPU直方图也无有效样本，不采用为通过门槛。控制场景帧统计、视频逐帧、真实系统预测返回、TalkBack、刘海和硬件手机还需分别验证。本阶段PARTIAL，未声称目标60FPS稳定。

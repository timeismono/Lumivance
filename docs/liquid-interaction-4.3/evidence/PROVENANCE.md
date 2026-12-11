# 证据范围

- `li02-*.png`：实际打包资产在桌面Edge、mock host与合成投影运行，WAAPI pause/seek采样；不是设备录屏帧。文件在最终复跑后更新，查看具体运行日志。
- `components/official-*.png`：官方React Bits页面研究截图，不是Lumivance画面，不作为产品素材。
- `components/source-inventory.json`：固定官方提交的源码文本与自动参数/依赖提取，未复制组件进运行时。
- `android/01-*.png`至`11-*.png`和`interaction.mp4`：MuMu user10，54候选，最终首/末帧补丁之前的实际5页面及路由烟测。
- `android/expand-native-frames.png`、`return-native-frames.png`：从上述旧候选视频截取的连续帧，用于发现首帧闪现与来源卡片末帧跳变；tile空黑格是排版填充，不是APP黑屏。不能用作最终通过证据。
- `android/fixed-transitions.mp4`：最终源码`16ce34a`的12秒真实MuMu卡片展开/返回，明确是模拟器。重录后仍未宣称真实设备60FPS或所有最后帧品质通过。
- `android/gfxinfo.txt`：旧候选受控烟测，722帧与legacy jank数据；API两种jank口径不一致，GPU无可靠样本，不拿0%jank宣布PASS。
- `page-layout-matrix.json`：23路由×320/400/600 CSS px共69个结构检查，只验证实际可渲染与根横向溢出。
- `real-sse.txt`：实际授权上游请求失败`AI_UPSTREAM_FAILED`，不是成功对话证据。
- `entry-safety.txt`、`intent-denial.txt`：合并Manifest静态检查、实际shell外部启动内部Activity被拒绝。
- 各build/browser/nav/sheets/release-guard日志：具体工具输出，部分Windows PowerShell日志UTF-16，保留原始字节。

全部用户内容为合成测试记录，未采集API Key/令牌/真实用户空间。设备界面可能显示模拟V2344A型号，不能据此称为vivo真机。

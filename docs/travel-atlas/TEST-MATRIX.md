# 实测矩阵 · 2026-12-12
环境为独立 Android SDK AVD TravelAtlasQA / Android 15 / WebView 124，720×1280、280dpi，SwiftShader 软件渲染。Chromium/Edge 用于原型体验和初始球面检查。没有使用真实手机。
- 已验证真实 WebGL Globe.GL 与 241 个边界要素，零用户记录空状态。
- 系统文件选择器导入附件 GPS-Test-London.jpg，AndroidX 解析 51.507222/-0.1275，D3 geoContains 匹配 United Kingdom / 826。
- 确认保存后 1 地区/1 地点/1 照片，地球转向英国并出现香槟金区域。
- 点击地点相册可见 London 测试记录。
- force-stop 后 Launcher 重新启动，通过模块查询恢复 1/1/1。
- 删除最后一条后统计 0/0/0，Globe pointsData=0。
- 合成无 GPS PNG 经文件选择器导入，保存待定位得到 0 地区/0 地点/1 照片。
- 编辑为手工 Sydney -33.8688/151.2093，匹配 Australia / 036，source=manual，统计 1/1/1。
- 固定偏好查询返回 pinned=true。
- 目录穿越式记录 id 被 schema_invalid 拒绝；不存在的合法 UUID 删除失败。
- 构建和现有 60 个 JVM 单测通过。这些单测覆盖原有逻辑，新增 SQLite/照片流程以上述设备操作为证。
- 系统 Photo Picker 实测剥离的 GPS 曾变为 0/0，修复为待定位并提供文件原图路径。此失败保留为限制。
- 未完整验证多图、损坏图、超限、重复、权限拒绝、跨真实账户、锁屏、Memory 全链路、HEIC、TalkBack、回退逐帧及大量足迹。

evidence/android-confirm.png、android-lit.png 为设备截图。android-flow.mp4 是 120 秒上限的实际部分操作录屏，未涵盖完整重启删除流程。browser-globe.png 是 Chromium 截图。

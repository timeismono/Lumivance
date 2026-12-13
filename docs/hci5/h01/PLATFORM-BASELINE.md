# HCI 5.0 统一基线（H01 范围）

基线分支 `feature/h01-iphone-pwa` 为唯一主要开发线；li43 冻结仅回滚。
版本 1.0.0-h01.4 / vc72。paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC，H02 未启动。

## Platform Adapter

`android/app/src/main/assets/living/platform-adapter.js` 是能力真相源，
Android 与 iPhone PWA 共用同一 Living Light UI / API 契约：

| 能力 | Android | iPhone PWA | 浏览器 |
|---|---|---|---|
| 对话/历史/Today/待办/日记/模块/记忆读/模型中心读/旅行地图 | ✓ | ✓ | 部分 |
| 语音/相册/附件/生物识别/模型密钥管理/拨号/手机操控/能力写入/身份管理 | ✓ | ✗ 隐藏+说明 | ✗ |

shell 的 `post()` 按 adapter 拦截原生专属消息并给出中文说明，
不伪装可用。PWA bridge 声明 `__LUMI_PLATFORM_KIND__='iphone-pwa'`，
服务端注入顺序 bridge → adapter → shell。

## iPhone 静态审计已修（代码可确证）

- viewport-fit=cover 已有；`.phone` 100vh→100dvh 回退，PWA 用 visualViewport 高度。
- 安全区上下左右 inset；底部导航/ sheet 已含 safe-area。
- 输入框 16px 防 Safari 自动缩放；focusin 滚动到可见区；visualViewport resize/scroll 同步。
- 玻璃：`-webkit-backdrop-filter` 前缀 + `@supports not` 不透明回退。
- WebGL context lost → Eco Canvas 降级；无 WebGL2 已有 Eco 路径。
- standalone 状态栏样式补齐。

## PWA 安全复查已修

- 配对路径：timingSafeEqual 比较；可选 `pair-expires` 过期文件；
  `iphone.ps1 revoke` 轮换 pair/install 并清访客会话，旧链接失效。
- CSRF：写请求 Origin 校验（原有）+ Sec-Fetch-Site 校验 + 自定义头；
  退出清理 `session/clear` 删服务端访客令牌，浏览器清 storage/cache。
- 限流 240 次/分钟；路径包含校验；Permissions-Policy / X-Frame-Options。
- 浏览器永不接触 API Key / 身份令牌（访客令牌 AES-GCM 存本机）。
- 残余风险：IP 白名单不是身份证明；手机 IP 变化需重配；电脑须在线。

## 未验证（等 owner iPhone 实测，不得用 Chromium 代替）

Safari 真机：键盘弹出/收起布局、刘海安全区、底部导航手势、
共享元素转场最后一帧、液态玻璃帧率、WebGL2 球体、卡片聚光触摸、
访客保持、SSE 停止/重生成、前后台切换、断网恢复、历史持久化、
主屏幕冷启动。Android Kotlin 本轮未改、未在此 VM 编译。

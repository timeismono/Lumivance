# LI43 设计包 1:1 还原报告（1.0.0-li43.5 / vc58）

阶段 PARTIAL；paymentsEnabled=false；PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
真机 APK 录屏逐帧验收仍待 owner（MuMu/OPPO A55），不自宣 PASS。
原型分析见 PROTOTYPE-ANALYSIS.md，设计包归档 design/，逐帧证据 evidence/parity-frames/。

## React Bits 说明
现有 Web 资产层是原生 JS + WAAPI/FLIP，无 React 运行时；引入 React 会重写
shell/bridge 且增加低端机包体与启动成本。按交接文档「不要为了库重写整个
项目」，用原生实现同等效果（Glass Surface→li-surface 玻璃分级、Spotlight
Card→触点聚光、Gooey Nav→导航 blob spring、Magic Bento→卡片展开）。
Strands WebGL2 与 Electric Border 引擎保留未动。Orbit Cinematic 4.2
3.8s 启动与身份页保留。无原型模拟数据/延迟进入正式业务。

## 原型交互清单 vs 实现
| 原型 | 实现 | 状态 |
|---|---|---|
| 卡片展开 VT 380ms ease(.22,1,.36,1) | FLIP/WAAPI expand 380 同缓动（WebView VT 不可靠，用几何路径） | 对齐 |
| 返回收拢 360ms，最后一帧对齐原卡 | back 360，末帧 rect+真实圆角对齐，原卡淡入衔接 | 对齐 |
| FLIP 回退克隆/清理 | 克隆层+visibility+兜底清理定时器 | 对齐 |
| pendingNav 单槽排队 | 前进连点 last-wins 排队；返回立即打断（响应优先） | 对齐+优化 |
| 滚动/来源恢复 | origin 栈+frame 滚动/字段/焦点恢复 | 已有 |
| 触点聚光 150px soft-light | 150px 同渐变+soft-light，300ms 淡入出 | 对齐 |
| 按压 scale .978/150ms | 全部可按压卡 .978/150ms | 对齐 |
| 玻璃导航 blob 360 spring 过冲 | marker 360 cubic-bezier(.2,.8,.25,1.12) | 对齐 |
| 玻璃 blur22 saturate1.5 | 底栏 blur(配置+10) saturate1.5，透明度滑杆真实生效 | 对齐 |
| 骨架 shimmer 1.65s | 1.65s linear；新增 12s 超时进错误边界 | 对齐+补强 |
| 空状态 statepanel | 统一 li-empty 面板+真实页面内容保留 | 补齐 |
| 错误/重试 | 错误边界+重新读取+连接诊断 | 已有 |
| 离线保内容 | online/offline 事件驱动 STALE/OFFLINE，恢复自动重试 | 补齐 |
| 局部刷新保内容 | REFRESHING 横幅保内容 | 已有 |
| Sheet 入340/出240 | 340/240 同缓动 | 对齐 |
| Toast spring 单例 | 已有单例 | 已有 |
| 减少动效全关 | 系统 MQ+应用开关+Static 真静态（2D orb 停） | 补齐 |
| 键盘聚焦聚光 | focusin 中心聚光 | 补齐 |
| 性能降级 Eco/Static | Eco 去 blur/降 orb；Static 停转场+停 2D orb | 补齐 |

## 测试（headless Chromium，真实 index.html 路径）
- 新增 tools/li43-transition-test.mjs：15/15（展开/返回/连点/中断/无残留克隆/令牌/空面板）
- nav 43/43、voice、phone、control、orbit、guest、album 全过
- sheet 1 项失败（diary sheet closed after submit）为既有计时敏感问题，
  基线同样复现，非本轮回归
- JS 语法校验全过；无 Kotlin 改动

## Owner 验收
1. update-app 到 MuMu 或真机（-Serial 指定），关于页应显示 1.0.0-li43.5 (58)
2. 录屏：Life 点日程/模块卡展开→返回，逐帧看末帧是否与原卡重合
3. 快速连点底栏+卡片、展开中途返回，不应卡住/闪烁/留残影
4. 断网看离线横幅保内容，恢复自动刷新；空模块看空状态面板
5. OPPO A55 看聚光/玻璃导航流畅度与 orb 是否闪烁

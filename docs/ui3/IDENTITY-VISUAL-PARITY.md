# Identity Experience 3.1 — 视觉对照（I04）

## 事实来源

- `docs/ui3/Lumivance-Preview.html` / Identity-Preview  
- U01 Design System + MotionPolicy  
- 可信资产：`android/app/src/main/assets/identity/index.html`

## 架构

继续：**本地 Web 视觉资产 + Android Native 业务宿主**。  
禁止降级为普通 Material 认证页。

## 组件保留清单

| 组件 | 状态 |
|------|------|
| Lumi Orb | 保留（welcome canvas） |
| Soft Aurora | 保留 |
| Glass Surface | 保留（identity / panels） |
| Electric / lumi-energy 边框 | 保留 |
| Specular Button | 保留（primary actions） |
| Magic Bento | 保留（identity tiles） |
| Code Slots | 保留（OTP） |
| Stepper | 保留（migrate） |
| Animated List | 保留（sessions） |
| Status Mark / Spring | 保留（loading/success/error/lock） |
| Swipe Toast | 保留 |
| Squish Switch | 保留（本机锁定开关） |
| Fade Content | 保留 |

## I04 视觉增量

- 新增 **lock** 路由：本机安全锁定页（非 Material 对话框独占）。
- 身份中心生物开关绑定 `setLocalLock`（真实偏好，非装饰）。

## 对照证据

设备截图：`docs/ui3/evidence/i04/*.png`  
HTML 预览参考：沿用 I03 `Preview-*.png` + 本轮 lock/welcome 实机帧。

## 已知差异

- MuMu / 部分 WebView 使用 SOFTWARE layer 以保证首屏；动画帧率低于旗舰机（见 PERFORMANCE）。
- 减少动效 / 高对比：支持 `reduce` / `large` / `theme` query；系统 TalkBack 依赖系统焦点（Web）。

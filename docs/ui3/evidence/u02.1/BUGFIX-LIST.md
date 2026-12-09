# U02.1 MuMu 验收 — BUG 修复清单

基线：`b5a78b9` · 环境：MuMu Player 12 · `127.0.0.1:16384`

| ID | 严重度 | 现象 | 根因 | 修复 | 回归 |
|----|--------|------|------|------|------|
| U021-01 | P0 | Today 等长页底部五大导航不可见 / 误触「添加待办」触发系统 `prompt` | ANDROID_EMBED CSS 误用 `.desk`，实际 DOM 为 `.workspace`；phone 高度随内容撑开，nav 被推出视口 | 锁定 `html/body/.workspace/.phonewrap/.phone` 为 `100%` + `overflow:hidden`；`.screen{min-height:0;overflow:auto}`；`.nav{flex:0 0 auto}` | MuMu 五页截图均见底部导航 |
| U021-02 | P1 | `window.prompt` 弹出系统对话框并暴露 `appassets.androidplatform.net` | living-shell 待办/日记创建使用原生 prompt | 改为应用内 `.modal/.sheet` 输入；`WebChromeClient.onJsPrompt` 取消系统 prompt | 覆盖安装后无系统 prompt 标题 |
| U021-03 | P2 | 自动化无法可靠切页 / 主题 | 仅坐标点击；无深链 | `HybridActivity` 扩展 `EXTRA_OPEN`/`EXTRA_PAGE`/`EXTRA_THEME`/`EXTRA_LARGE`/`EXTRA_REDUCE_MOTION` | `am start --es open life` 等实测通过 |
| U021-04 | P2 | 体验大字号 flag 恒为 false | `applyExperienceFlags` 写死 `u02-large=false` | 按 `largeText`/`state.large` 切换；CSS 补充大字号规则 | `--ez large true` 截图 |
| U021-05 | P3 | MuMu screencap 写 `/sdcard/` 失败 | 根目录权限 | 证据脚本改用 `/sdcard/Download/`；避免 PowerShell `$args` 与 adb 包装冲突 | 截图字节数 >0 |

## 未改 / BLOCKED

- 真实生物识别、TEE、硬件安全：MuMu **BLOCKED**
- 真实麦克风语音：U04 预留
- 模拟器性能 **不能** 代表真机（冷启动中位数对照 I04 3027ms，本轮 MuMu≈1720ms）

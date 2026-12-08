# P00 — 项目启动与总纲

- 日期 / 执行环境：2026-12-08（Asia/Shanghai）；Cursor Cloud Agent / 本机可写路径 `D:\Lumivance`
- Git 分支 / HEAD / 上轮基线：`main` @ `d23c355`（及后续状态同步提交）；远端 `timeismono/Lumivance`；无上轮产品基线（从零开始）
- 范围：仅 P00 文档与工程契约；不创建业务代码、不部署、不请求真实 Key
- 结论建议：**PASS**（文档门槛满足；待用户确认）

---

## 1. 本轮任务与证据

| 任务 | 实现文件/产物 | 测试方式/证据 | 状态 |
|---|---|---|---|
| 产品与系统总纲 | `D:\Lumivance\LUMIVANCE-PROJECT-SPEC.md` | 文件可读；含已确定/待验证分离、Android 主端、四大核心、非目标、yOS 不覆盖 | 已交付 |
| 统一执行纪律 | `D:\Lumivance\AGENTS.md` | 文件可读；含安全、阶段验收、真实证据、Git/交接、禁止越轮 | 已交付 |
| 路线图 P00–P31 | `D:\Lumivance\ROADMAP.md` | 文件可读；含依赖、MVP 锚点、P26 非强制、版本建议 | 已交付 |
| 初始状态基线 | `D:\Lumivance\docs\status\CURRENT.md` | 文件可读；明确全部功能未实现 | 已交付 |
| 本轮报告 | `D:\Lumivance\docs\reports\P00-REPORT.md` | 本文件 | 已交付 |
| 独立项目隔离 | 目录 `D:\Lumivance` | `D:\Lumivance` 新建；未改 `D:\personal-os`；未在混杂工作区写业务工程 | 已交付 |
| 对话身份 | 会话已重命名为 Lumivance | 工具返回 title=`Lumivance` | 已交付 |

---

## 2. 实际运行

- 命令：
  - 检查 `d:\ai\grok` 与 `D:\Lumivance` 是否存在
  - `New-Item` 创建 `D:\Lumivance\docs\status`、`docs\reports`
  - 写入上述 5 个 Markdown 文件
  - 列出产物并核对可读
- 环境及版本：Windows；PowerShell；无 Android SDK / 业务构建需求（本轮不适用）
- 结果：文档目录与文件创建成功；**无**单元测试 / APK / 服务进程（本轮禁止）
- 真实服务、Mock、设备：均 **N/A（文档轮）**

### 验收复现命令（用户本地）

```powershell
Get-ChildItem -Recurse D:\Lumivance | Select-Object FullName, Length
Get-Content D:\Lumivance\LUMIVANCE-PROJECT-SPEC.md -TotalCount 40
Get-Content D:\Lumivance\AGENTS.md -TotalCount 40
Get-Content D:\Lumivance\ROADMAP.md -TotalCount 40
Get-Content D:\Lumivance\docs\status\CURRENT.md
# 确认不存在业务工程：
Test-Path D:\Lumivance\android; Test-Path D:\Lumivance\server
```

期望：五个文档存在且可读；`android`/`server` 为 `False`。

---

## 3. 对照 P00 验收门槛

| 门槛 | 结果 | 证据位置 |
|---|---|---|
| 文档真实存在且能阅读 | **PASS** | 见产物路径 |
| Android 是主端 | **PASS** | 总纲 D-01、ROADMAP、AGENTS |
| 日常生活、文图并生、私人功能创造、用户主权均为核心 | **PASS** | 总纲 D-03 / §3 / §6 |
| 未把计划当成已实现 | **PASS** | CURRENT 全表「未实现」；总纲效力条款；报告明确无代码 |
| 明确原 yOS 不被覆盖 | **PASS** | 总纲 D-02、§3.3；AGENTS §1；CURRENT §4 |

---

## 4. 变化

- API/Schema/数据迁移：无  
- 权限/数据路径/依赖：无运行时权限变化；新增文档根 `D:\Lumivance`；GitHub 私有仓已建立并推送  
- 构建产物位置：无  
- GitHub：`https://github.com/timeismono/Lumivance` · 分支 `main` · 首推 SHA `d23c355` · push **成功**

---

## 5. 主要产品决策候选（需你后续拍板，不阻塞本轮文档验收）

1. 首启默认：本地访客优先 vs 引导注册  
2. MVP 是否必须同时含语音 + 图像生成，或先文字对话 + 待办  
3. v1.0 家庭共享深度：单人档案 vs 双人共享  
4. 长期记忆默认开/关  
5. 默认导航五入口命名是否定稿  
6. 品牌名 / 包名发布前核验  
7. 首发分发渠道与运营主体地区  

推荐默认（仅建议）：本地访客可离线使用待办；MVP 先保证文字对话 + 待办/日程 + 至少一类结构化写入；记忆默认关；家庭共享首期单人可标记；渠道待你确认后再做 P29。

---

## 6. 用户故事与非目标（摘要）

- 核心故事：晨间日程、语音待办、冰箱图建议、周末图文方案、隐藏模块不删数据、钓鱼日志创造、记忆纠正删除（详见总纲 §5）。  
- 非目标：独立 OS、卖数据、默认全量上传、模型自行批准危险动作、任意代码下载执行、本阶段支付/上架、覆盖 yOS。

---

## 7. 技术风险（规划级）

- 厂商后台与无 GMS 兼容需实测（P03/P27）。  
- 候选模型名称全部待核实（P10）。  
- 生成式 UI / 私人 Schema 滥用面需服务端强制（P14/P22）。  
- 文档/Demo 冒充实现的流程风险——用本仓库证据纪律约束。  
- 路径污染：已用 `D:\Lumivance` 与混杂的 `d:\ai\grok` 隔离。

---

## 8. 风险与缺陷

- 严重/高：无（无运行时代码）  
- 中：Git 尚未建立，长期可追溯性待 P03  
- 低：品牌与包名法律核验未做  
- 未验证：一切 SDK/模型/设备项（按设计留给后续轮次）  
- 复现与修复：N/A

---

## 9. 验收及交接

- 门槛：见 §3；建议用户逐文件打开审阅后回复是否 **PASS**。  
- 回滚措施：删除或还原 `D:\Lumivance` 下本轮文档即可；无代码副作用。  
- 下一轮前置：用户明确验收 P00 通过后，才执行 **P01**（仍无业务代码）。  
- 待用户确认：
  1. 是否接受 `D:\Lumivance` 作为项目根路径  
  2. P00 文档是否 **PASS**  
  3. （可选）对 §5 决策候选的初步倾向  
  4. GitHub：已确认 `timeismono/Lumivance`（private）并完成首次 `main` 推送；后续每轮验收后继续推送  

---

## 10. 本轮未做（刻意）

- 未创建 `android/`、`server/`、业务代码  
- 未初始化 Git 远端、未 push  
- 未购买服务器、未充值模型、未索取 API Key  
- 未进入 P01 或任何后续轮次  

**停止。等待验收。**

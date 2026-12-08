# Lumivance · AI / 工程执行纪律

> 文档版本：P00 / V1.0  
> 日期：2026-12-08（Asia/Shanghai）  
> 适用范围：所有参与 Lumivance 的 AI 协作者与工程师  
> 本文件是**强制契约**，不是建议清单。

---

## 1. 项目身份

- 当前唯一项目：**Lumivance**。  
- 产品形态：Android 优先的 AI 个性生活应用。  
- 项目根目录（规划）：`D:\Lumivance`（若用户另行确认路径，以确认路径为准）。  
- **禁止**修改、覆盖或混入：`D:\personal-os`、yOS、情侣网站及其他无关仓库。  
- 思想可继承 yOS；**代码、数据、仓库必须独立**。

---

## 2. 阶段执行规则

1. **一次只执行一个 Pxx 轮次**（内部串行）；完成并满足门槛后再进入下一轮。  
2. 执行前必须先读取：`AGENTS.md`、`LUMIVANCE-PROJECT-SPEC.md`、`ROADMAP.md`、已验收 ADR、`docs/status/CURRENT.md`、最新阶段报告、实际 Git 状态。  
3. 文件缺失或冲突时：**明确列出**，不得假设已完成。  
4. 执行顺序：**基线核对 → 计划 → 实际修改 → 运行验证 → 记录证据 → 自检门槛 → commit/push → 下一轮**。  
5. **用户授权（2026-12-08）**：后续阶段**无需等待人工逐轮审核**；AI 在本轮核心验收门槛真实满足（或诚实标为 `PARTIAL`/`BLOCKED`）后，应立即推送 GitHub 并继续下一轮。仍不得伪造证据，不得跳过安全红线。  
6. 阶段结论仅允许：`PASS` / `PARTIAL` / `BLOCKED` / `FAIL`。只有门槛真实满足才可标 `PASS`；`BLOCKED` 须写清阻塞与移交，能继续的后续无关轮次可评估推进，有硬依赖则停在可恢复点。

---

## 3. 真实证据要求

- 看不到代码、测试结果或实际运行证据，**不视为通过**。  
- 禁止用 Mock、截图话术、计划描述冒充：真实数据库、真实模型调用、真机安装、已实现安全能力。  
- 必须区分标记：真实服务 / Mock / 测试替身 / 真机 / 模拟器 / 未运行。  
- 不能操作的环境：如实写明限制、可复现命令与移交包；**禁止假冒**本地或真机测试。  
- 依赖版本、API、权限、商用授权：以实际可访问官方资料及测试为准，注明查证日期；未验证标「待核实」，不伪造链接、响应、价格或结果。

---

## 4. 安全与数据红线

- **真实密钥**不得写入：代码、日志、提示词、APK、Git、聊天。只记录环境变量**名**。  
- 客户端显示与模型输出**不是**安全边界；权限由服务端 / 可信本地层强制。  
- 模型**不能**替用户批准敏感行为；不能自行提权。  
- 禁止：下载执行任意代码；模型直接任意 Shell / SQL；默认上传私人相册 / 健康 / 财务 / 整份对话。  
- 危险动作（支付、外发、敏感删除、权限扩大等）须**独立审批**。  
- 任何生产部署、购买服务、删除数据、修改认证安全边界、外部发送、扩大权限 → **需用户独立确认**。  
- 仅使用授权的开发/测试环境、测试身份与虚构数据。

---

## 5. 工程与变更纪律

- 优先最小可运行纵向切片；反对空洞微服务与空架构堆砌。  
- 不随意重构、升级依赖或改写已验收范围。  
- 官方核心与私人扩展隔离；个人 Test 不接生产密钥与真实副作用。  
- 变更限制在当前轮次；完成后做 Git diff 检查。  
- 允许在授权本地开发分支建立可追溯提交；**未经授权不得**合并到受保护主分支策略外的强制覆盖、打正式发布 tag 或生产部署。  
- **阶段推送授权（用户 2026-12-08 确认）**：每一轮 `Pxx` 经用户验收为 `PASS`（或用户明确要求先推送当前完成态）后，必须将本轮变更 **commit 并 push 到 GitHub 远端**；不得静默跳过。推送失败须在报告中如实记录原因与复现命令，不得假装已同步。  
- 不提交：IDE 私有路径、真实 `.env`、签名私钥、个人数据、构建缓存。

---

## 6. 每轮交付物（强制）

每轮结束必须更新：

1. `docs/status/CURRENT.md` — 当前真实基线（已实现 / 部分 / 未实现 / 阻塞）。  
2. `docs/reports/Pxx-REPORT.md` — 范围、证据、命令、退出码、风险、遗留、下一轮前置。  

报告至少包含：

- 实际测试范围与方式  
- 日志路径或脱敏摘要  
- 构建产物路径（若有）  
- 改变的权限 / 数据路径 / 依赖  
- 遗留风险与复现办法  
- 下一轮前置条件  
- 结论：`PASS` / `PARTIAL` / `BLOCKED` / `FAIL`  
- **GitHub**：远端 URL、分支、commit SHA、push 是否成功（或阻塞原因）

---

## 7. Git 与工具交接

- 远端宿主：**GitHub**。目标 owner：**`timeismono`**。仓库：`https://github.com/timeismono/Lumivance.git`（**private**）。默认分支：`main`。**禁止**向 `HelloWorldLzz` 或其他账号推送。  
- 本机推送工具：GitHub CLI（`gh`）已对 `timeismono` 授权；`gh auth setup-git` 后使用 `git push`。  
- 推荐节奏：本轮工作完成 → 用户验收 → 本地 commit（信息含 `Pxx`）→ `git push origin main` → 在报告写明 SHA → 再进入下一轮。  
- 详细分支策略与 tag 约定在 **P03** 细化；`.gitignore` 已在 P00 建立初版。  
- Muse / 云端与本地 Windows 证据必须**明确区分**。  
- 若当前环境无法访问用户 Windows PC、Android SDK、真机或指定仓库：生成交接包（见手册附录 B），保持相同仓库与提交基线语义，**不假装已在用户机器完成**。  
- 交接文档路径约定：`docs/handoff/`（自需要交接的轮次起创建）。

---

## 8. 验收与返工

- 用户按手册验收门槛审查；不通过则只返工**当前轮次**（附录 A）。  
- 不得为通过测试而关闭权限检查、把真实依赖改成 Mock 冒充完成、或 `reset --hard` 毁掉用户未提交改动。  
- 验收封存后（附录 C）完成 GitHub 推送（若可达），才可开始下一轮。

---

## 9. 工程路径与命令（随轮次更新）

| 项 | 状态 |
|---|---|
| 项目根 | `D:\Lumivance` |
| 远端 | `https://github.com/timeismono/Lumivance.git` |
| Android | `android/`（Compose 脚手架；本机 SDK 空则无法 assemble） |
| Server | `server/`（NestJS，`GET /health`） |
| Packages | `packages/contracts` · `ui-schema` · `module-schema` |
| Infra | `infrastructure/docker-compose.yml`（需 Docker） |

### 常用命令

```powershell
cd D:\Lumivance\packages\contracts; npm test
cd D:\Lumivance\server; npm ci; npm test; npm run build; npm run start
# 另开终端：
powershell -File D:\Lumivance\tests\smoke\health-check.ps1
```

文档权威：总纲 + 本文件 + ROADMAP + `docs/status/CURRENT.md` + 已接受 ADR。

---

## 10. 对 AI 的最短指令（可引用）

```text
当前项目仅为 Lumivance。只执行用户指定的一个 Pxx。
先读 AGENTS.md、总纲、ROADMAP、CURRENT、最新报告与真实 Git 状态。
按基线核对→计划→修改→验证→证据→等待验收执行。
不伪造测试；不泄漏密钥；不越权进入下一轮；不覆盖无关项目。
```

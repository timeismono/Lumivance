# Identity Experience 3.1 — 回归矩阵（I04）

> 脚本：`tools/i04_regression_identity.mjs`（内嵌 `tools/i03_e2e_identity.mjs`）  
> 最新日志：`docs/ui3/evidence/i04/regression-1796825754058.log`  
> 总评：`I04_REGRESSION_PASS_WITH_GATES`（FAIL=0；含 BLOCKED / NOT_IMPLEMENTED）

## 状态图例

- **PASS**：自动化已验证  
- **FAIL**：失败（本轮无）  
- **BLOCKED**：需设备人工/仪器  
- **NOT_IMPLEMENTED**：明确未做

## A. 身份认证

| ID | 用例 | 状态 |
|----|------|------|
| A0 | capabilities：payments/publicEmail/NO_GO_PUBLIC | PASS |
| A1 | 新账户注册 | PASS |
| A2 | 已有账户登录 | PASS |
| A3 | 错误 OTP + 成功 + 重放拒绝 | PASS |
| A4 | 账户恢复 OTP | PASS |
| A5 | Refresh 轮换与重放检测 | PASS |
| A6 | 退出登录会话撤销 | PASS |

## B. 访客与数据

| ID | 用例 | 状态 |
|----|------|------|
| B1 | 访客进入并写 life todo | PASS |
| B2 | 无证明/伪造证明跨账户迁移拒绝 | PASS |
| B3 | I03 迁移套件（含证明后预览/执行/幂等） | PASS |
| B4 | 云同步 | NOT_IMPLEMENTED |

## C. 客户端生命周期

| ID | 用例 | 状态 |
|----|------|------|
| C1 | 重登后 me 可用 | PASS |
| C2 | 冷启动本机锁 | BLOCKED（人工） |
| C3 | Keystore 异常 | BLOCKED |

## D. 安全

| ID | 用例 | 状态 |
|----|------|------|
| D1 | 未授权 me | PASS |
| D2 | 跨空间 probe | PASS |
| D3 | 脚本型邮箱输入 | PASS |
| D4 | release-guard 单测 | PASS |
| D5 | 非法 Bridge 消息仪器测试 | BLOCKED（源码白名单已审计） |

## 运行

```bash
# server 需已启动且 EMAIL_PROVIDER=file
node tools/i04_regression_identity.mjs http://127.0.0.1:3000
```

不得在存在 FAIL 时宣称全部通过。本轮 FAIL=0；BLOCKED 项不得记为 PASS。

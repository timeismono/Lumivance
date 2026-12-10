# UI3-U08 Release Gate

## 第一级 DEVELOPMENT_GATE

**PASS** — 可构建；核心能力真实实现；本轮 P1 网关问题已修。

## 第二级 INTERNAL_TEST_GATE

**CONDITIONAL_PASS（内部测试候选）**

满足：

- APK 可安装（U07/U08 同源客户端 + 服务端加固）  
- 核心旅程 A/B/C/E/F/H 通过  
- 无已知未修 P0  
- 未验证功能明确 BLOCKED/关闭（语音、视觉、公网邮件）  
- 回滚方案可执行  

限制必须告知测试用户：无真机语音、无公网邮件、无支付、非公开。

## 第三级 PUBLIC_RELEASE_GATE

**NO_GO_PUBLIC**

未满足：公网邮件真实验证、真机硬件安全、对外承诺能力全证据、正式签名发布审批、用户明确公开发布批准。

`paymentsEnabled=false` 保持。

内部候选 ≠ 正式发布。

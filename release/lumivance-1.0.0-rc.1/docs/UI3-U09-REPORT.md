# UI3-U09 Report — Final Release Candidate & Engineering Delivery

**候选版本：Lumivance 1.0.0-rc.1**  
**DEVELOPMENT_GATE = PASS · INTERNAL_TEST_GATE = CONDITIONAL_PASS · PUBLIC_RELEASE_GATE = NO_GO_PUBLIC**  
**停止：不启动 U10 / 不进入 1.1 / 不公开发布**

## 1. 候选版本与 Git

| 项 | 值 |
|---|---|
| Branch | `feature/u09-final-rc` |
| U09 tip | `git rev-parse v1.0.0-rc.1`（封存标签） |
| Delivery commit | `8293e7929ee6f07e94437200e33222ca5f391920` |
| Baseline U08 tip | `16454193f70b75422d9fa5066b79555a3af4dfa4` |
| U08 delivery | `81586baae3461cdf30b455fe3eb2428eb782e066` |
| Feature freeze | 严格（仅交付阻塞、审计、版本、构建、文档、门禁、备份回滚） |
| Tag | `v1.0.0-rc.1` |
| paymentsEnabled | **false** |

## 2. Android APK

| 项 | 值 |
|---|---|
| Path | `release/lumivance-1.0.0-rc.1/Lumivance-1.0.0-rc.1-debug.apk` |
| Evidence copy | `docs/ui3/evidence/u09/Lumivance-1.0.0-rc.1-debug.apk` |
| SHA-256 | `A7DCD03F3B0E55289770400E2F8ECA45BEAAB076F6BF59D08C6EA6497B1990D8` |
| versionName / versionCode | 1.0.0-rc.1 / 33 |
| Signing | **Debug** only（无正式签名条件） |
| Application ID | `com.lumivance.app` |
| min / target / compile SDK | 26 / 35 / 35 |
| Bridge | `u09-rc1` |
| IDENTITY_API_BASE | `http://10.0.2.2:3000`（模拟器） |

### U08 与 U07 APK 哈希相同原因

U08 **仅复制** U07 客户端产物（服务端修复为主），故 SHA  
`AB3E87FDB76CAA2E982616D8E4AF8EB733B34B5B056117804596D0AD50311C51` 与 U07 一致属预期。  
**U09 已重新 `assembleDebug`**（versionName + bridge bump），SHA **不同**。

### APK 分类

| 类 | 状态 |
|---|---|
| A Debug | **本交付** |
| B Internal Candidate | 等同 Debug + 授权测试说明（CONDITIONAL） |
| C Public Release | **未交付**（NO_GO_PUBLIC） |

## 3. 服务端 / 数据库

| 项 | 值 |
|---|---|
| Server version | 1.0.0-rc.1（`server/package.json`） |
| API | `/v1/*` |
| DB migrations | drizzle 0001–0003 |
| 配套要求 | 服务端须含 U08+ Gateway 幂等磁盘与 4xx 拒绝 |

## 4. 能力与测试

- 最终矩阵：`docs/ui3/UI3-U09-CAPABILITY-MATRIX.md`  
- **未**将 U08 CONDITIONAL_PASS / PARTIAL / BLOCKED 自动升 PASS  
- 旅程 D/G/I/L：PARTIAL / PARTIAL / PARTIAL / 真机锁 BLOCKED  
- J/K：BLOCKED  
- P0 代码缺陷：无未修项；环境阻塞保留  
- U08 soak 重启 12 次失败：保留为运维已知风险；幂等已落盘  

## 5. 运维脚本（已实测路径）

`scripts/ops/`：`start-server.ps1` · `stop-server.ps1` · `health-check.ps1` · `backup.ps1` · `restore-postgres.ps1` · `diag-env.ps1`  
备份样例：`release/backups/lumivance-20261210-132420/`（含 postgres + `server/data` 幂等）。

## 6. MuMu 安装验证

- 设备：`127.0.0.1:16384`  
- 安装 versionName=`1.0.0-rc.1` versionCode=`33`  
- 截图：`docs/ui3/evidence/u09/screenshots/`（Today/Life/Assistant/Memory/Me/主题）  
- 演示录屏：`docs/ui3/evidence/u09/u09-candidate-demo.mp4`  
- 真机：仍依设备授权；本轮不以 MuMu 冒充生物识别/硬件 Keystore/真麦  

## 7. 三级门禁

见 `docs/release/RELEASE-GATE.md`：

1. DEVELOPMENT_GATE：**PASS**  
2. INTERNAL_TEST_GATE：**CONDITIONAL_PASS**  
3. PUBLIC_RELEASE_GATE：**NO_GO_PUBLIC**

## 8. 交付目录

`release/lumivance-1.0.0-rc.1/` + `docs/release/*` + 本报告。

## 9. 回滚点

1. 客户端：U07/U08 APK SHA `AB3E87FD…` + 提交 `1f9ab6e` / U08 tip  
2. 服务端代码：`81586ba` 或 `1645419`  
3. 数据：`release/backups/lumivance-20261210-132420/`  
详见 `docs/release/ROLLBACK-GUIDE.md`。

## 10. 结论

第一版**最终候选**工程交付完成，可供所有者做产品体验与内部测试准入确认。  
**正式停止第一版计划开发。** 等待后续版本决策。

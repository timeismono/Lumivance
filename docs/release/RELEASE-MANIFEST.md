# Lumivance 1.0.0-rc.1 — Release Manifest

| 项 | 值 |
|---|---|
| Candidate | **1.0.0-rc.1** |
| Branch | `feature/u09-final-rc` |
| Tag / tip | `v1.0.0-rc.1`（`git rev-parse v1.0.0-rc.1`） |
| Delivery commit | `8293e7929ee6f07e94437200e33222ca5f391920` |
| Baseline U08 tip | `16454193f70b75422d9fa5066b79555a3af4dfa4` |
| Android versionName / versionCode | 1.0.0-rc.1 / 33 |
| Server npm version | 1.0.0-rc.1 |
| Native Bridge | u09-rc1 |
| Personal Config Schema | 1.0.0 |
| Module Schema | 0.1.0 |
| API | `/v1/*` |
| DB migrations | drizzle 0001–0003 |
| APK | `release/lumivance-1.0.0-rc.1/Lumivance-1.0.0-rc.1-debug.apk` |
| SHA-256 | `A7DCD03F3B0E55289770400E2F8ECA45BEAAB076F6BF59D08C6EA6497B1990D8` |
| Signing | **Debug** keystore only |
| paymentsEnabled | false |
| PUBLIC_RELEASE_GATE | **NO_GO_PUBLIC** |
| INTERNAL_TEST_GATE | CONDITIONAL_PASS |

## U08 APK 哈希相同说明

U08 交付复制了 U07 客户端产物（仅服务端变更），故 SHA 与 U07 相同属预期。  
**U09 已重新 `assembleDebug`**（versionName/bridge bump），SHA **不同于** U07/U08。

## 客户端 ↔ 服务端配套

Debug APK → `IDENTITY_API_BASE=http://10.0.2.2:3000`（模拟器访问宿主机）。  
服务端需运行 U08+ 网关修复（幂等持久化 + 4xx 拒绝）。

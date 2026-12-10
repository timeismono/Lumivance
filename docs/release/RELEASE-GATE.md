# 三级发布门禁 — 1.0.0-rc.1

| 门禁 | 判定 | 说明 |
|---|---|---|
| DEVELOPMENT_GATE | **PASS** | 本地可构建、可联调、脚本可用 |
| INTERNAL_TEST_GATE | **CONDITIONAL_PASS** | Debug APK + 本地服务；已知限制须告知测试者 |
| PUBLIC_RELEASE_GATE | **NO_GO_PUBLIC** | 签名、生产安全、未解除能力、法务未齐 |

## 硬约束

- `paymentsEnabled=false`  
- 不自动商店发布  
- 不擅自公网暴露开发服务器  
- 新安全阻塞 → 下调门禁  

## INTERNAL 条件清单

1. 使用指定 APK SHA  
2. 服务端含 U08+ 网关修复  
3. 测试数据隔离  
4. 阅读 KNOWN-ISSUES  
5. 禁止将内部包当正式版外传  

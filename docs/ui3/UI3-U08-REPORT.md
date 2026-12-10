# UI3-U08 Report — Full System Verification & Release Readiness

**判定：INTERNAL_TEST_GATE = CONDITIONAL_PASS · PUBLIC_RELEASE_GATE = NO_GO_PUBLIC**  
**停止：不得启动 U09**

## 基线

| 项 | 值 |
|---|---|
| Baseline HEAD | `9cf79144b07606f7c199254a81e181ee34b6588b` |
| Feature commit | `1f9ab6e` |
| Branch | `feature/u08-full-system-verification` |
| U08 HEAD | `81586baae3461cdf30b455fe3eb2428eb782e066` |
| Feature freeze | 严格 |
| APK | `docs/ui3/evidence/u08/Lumivance-u08-debug.apk`（客户端同 U07 polish；服务端含网关修复） |
| paymentsEnabled | false |
| NO_GO_PUBLIC | **保持** |

## 本轮允许的修复

1. Gateway 幂等磁盘持久化（跨重启）  
2. 审批/执行失败返回 HTTP 400（禁止失败当成功）  

无大型功能、无架构重写。

## 验收摘要

- 能力矩阵：`UI3-U08-CAPABILITY-MATRIX.md`  
- 旅程 A–L：见 `evidence/u08/VERIFY.json`（J/K BLOCKED）  
- Studio 3/3 model 新模块  
- 安全复测：`security-recheck.json`  
- 冷启动：`perf-cold-raw.json`（median 2709ms，负载噪声）  
- 60min soak：`soak-summary.json`  

## 回滚

```text
git checkout feature/u07-living-light-ultimate-polish
# 9cf7914
安装 docs/ui3/evidence/u07/Lumivance-u07-debug.apk
删除 server/data/gateway/idempotency.json 可选
```

## 结论

可对**知情内部测试用户**交付候选构建；**不可**公开发布。等待验收后停止。

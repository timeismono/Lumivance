# AI / 开发者交接 — 1.0.0-rc.1

## 立即事实

- 工程根：`D:\Lumivance`  
- 分支：`feature/u09-final-rc`（自 U08 `16454193…`）  
- 候选：`1.0.0-rc.1`，**非**稳定正式版  
- 门禁：DEV PASS / INTERNAL CONDITIONAL / PUBLIC NO_GO  
- **禁止**：U10、1.1、商店发布、支付开启、大功能/UI 重做  

## 先读

1. `RELEASE-MANIFEST.md`  
2. `RELEASE-GATE.md` / `KNOWN-ISSUES.md`  
3. `docs/ui3/UI3-U08-REPORT.md` + `UI3-U09-REPORT.md`  
4. `ARCHITECTURE-FINAL.md` + `DEVELOPER-HANDBOOK.md`  

## 运维

`scripts/ops/*.ps1`：start / stop / health / backup / restore / diag  

## 构建

```
cd android && .\gradlew.bat :app:assembleDebug
```

产物与 SHA 以 `release/lumivance-1.0.0-rc.1/` 为准。

## 功能冻结

仅允许：阻塞缺陷、审计、版本、构建打包、部署准备、文档、安全门禁、备份回滚、内部候选交付。

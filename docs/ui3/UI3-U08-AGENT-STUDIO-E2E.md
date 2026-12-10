# UI3-U08 Agent / Studio E2E

## Agent

- from-goal + tick → `SUCCEEDED`（`agent-run.json` / VERIFY E）
- 状态来自执行引擎；无假进度条

## Studio

三个非模板库需求全部 `generationSource=model`：

1. 阳台植物浇水  
2. 快递代收  
3. 家庭药箱  

`template_fallback=0`（本轮）。**不**把 fallback 计入自由创造成功率。

## Gateway

- 幂等：同 key 待办计数=1 且 `idempotent=true`
- 篡改参数：`approval_params_tampered` → HTTP 400
- `shell.exec` 审批：HTTP 400 `unknown_capability`/`disallowed`

## Automation

seed 成功 3 条；**依赖本地服务在线**，非永久云服务。

## 模块回滚

路径存在；本轮 list 空 → **PARTIAL**（见缺陷 U08-P2-01）。

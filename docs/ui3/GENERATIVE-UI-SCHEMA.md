# Generative UI Schema（U04-D）

## 版本

`schemaVersion: "0.1.0"`（不支持版本安全降级为纯文本）

## 组件注册表（可信）

Text / Image / List / Table / Statistic / Chart / Timeline / Budget / Schedule / Checklist / Form / ActionButton / ApprovalCard / StatusCard  

服务端别名映射见 `server/src/ui-schema/validate.ts`。

## 限制

- maxDepth 4 · maxComponents 40 · maxChildren 20  
- 禁止模型输出 HTML/JS/SQL/Shell/Shader 执行  
- 未知类型 → TextBlock  
- 图片来源受控；操作须 capability + 审批  

## 校验

`POST /v1/ui/validate`  
Living Shell 使用 createElement/textContent 渲染，禁止 `innerHTML` 注入模型 HTML。

## 场景

1. 周末家庭活动（预算估算标注）  
2. 待办总结（需授权真实数据）  
3. 图片理解（模型不支持则明确提示，不伪造）

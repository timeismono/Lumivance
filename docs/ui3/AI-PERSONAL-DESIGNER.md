# AI Personal Designer (U06-E)

## 流程

用户描述 → 读取当前配置 → 真实模型 JSON 补丁（失败则 heuristic / `template_fallback`）→ Schema normalize → 影响分析 → **草稿预览** → 用户确认 apply。

AI **不能**直接改正式配置。

## 禁止

- 任意 HTML / JS / CSS / Shader / 可执行代码
- 关键词固定主题冒充自由设计（若仅 heuristic，须标注来源）

## generationSource

| 值 | 含义 |
|---|---|
| `model` | 真实模型解析出合法 JSON 补丁 |
| `heuristic` | 本地结构化启发（非自由创造） |
| `template_fallback` | 模型输出无法解析时的回退标注 |

钓鱼模块 Studio 的 `template_fallback` **不计入**真实 AI 自由创造成功（与 U05.1 一致）。

## 验收记录

见 `docs/ui3/evidence/u06/scene4-ai-design.json`：

- 5 类需求 + 1 临时需求  
- 其中 3 次 `generationSource=model`（真实上游）  
- 其余为 heuristic（已标注，非伪装）

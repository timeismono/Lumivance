# UI3-U06 · 个性化系统审计

基线：`dfc5acb` · 分支：`feature/u06-personal-evolution-engine`

| 能力 | 状态 | 说明 |
|---|---|---|
| Design Tokens / U01 | IMPLEMENTED | Compose LumiTheme + Living CSS vars |
| Appearance / Visual Lab | PARTIAL | 本地 theme/accent/energy；六预设在 shell |
| LocalExperienceStore | IMPLEMENTED | 设备级 SharedPreferences |
| Server `/v1/experience` | PARTIAL | theme/density/nav/home 仅浅层 |
| MotionPolicy | IMPLEMENTED | reduceMotion / lowPower |
| Model Center prefs | PARTIAL | gateway prefs 内存；非完整 AI 风格 |
| Autonomy | IMPLEMENTED | approve_each 等 |
| Studio Schema | IMPLEMENTED | 私人模块；与主题包分离 |
| 配置版本 / 主题包 | IMPLEMENTED (U06) | history + theme pack |
| Layout Studio | IMPLEMENTED (U06) | 声明式 layouts Schema |
| AI Personal Designer | IMPLEMENTED (U06) | model/heuristic 标注 |
| 云同步 | BLOCKED | 明确 syncDefault=false |

策略：扩展单一 Experience/Personal Config 管线，禁止第二套冲突存储。  
闭环见 `UI3-U06-REPORT.md` · `CONDITIONAL_PASS` · STOP_NO_U07。

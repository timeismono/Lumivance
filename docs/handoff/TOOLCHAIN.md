# Lumivance · 工具链交接（P03）

> 2026-12-08（Asia/Shanghai）

---

## 谁做什么

| 角色/工具 | 负责 | 当前状态 |
|---|---|---|
| 本机 Cursor Agent / OpenCode | 文档、服务端脚手架、契约、CI、在 SDK 可用时 Gradle | **进行中** |
| Android Studio | SDK 组件安装、AVD、可视化调试、必要时 Sync 工程 | IDE 已装；SDK 空 |
| Muse 网页 | 规划/设计辅助；**不**冒充本机 SDK/真机结果 | 非本执行环境 |
| DeepSeekHarness 等 | 仅在明确交接后接续同一仓库 | 未启用 |

---

## 复现命令（本机）

```powershell
cd D:\Lumivance
git status
git log -1 --oneline
node --version
java -version
gh auth status
# SDK 补齐后：
# adb version
# docker version
```

---

## 禁止

- 修改 `D:\personal-os` 或其他无关项目  
- 将云端检查结果写成「用户 Windows 已通过」  
- 无空 `C:\Android\Sdk` 目录冒充 SDK 可用  

---

## 下一行动（自动继续策略）

1. P04：创建 monorepo；优先可运行的 `server` health + contracts；`android` 工程文件就位，构建结果如实记录。  
2. 用户补齐 SDK/Docker 后，在后续轮次重跑构建并更新证据。  

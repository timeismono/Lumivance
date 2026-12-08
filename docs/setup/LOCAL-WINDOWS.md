# Lumivance · 本地 Windows 补齐指南（P03）

> 仅官方渠道建议；避免无关管理员动作。按需执行。

---

## 1. Android SDK（优先）

Studio 已安装，但 `C:\Android\Sdk` 为空。

推荐：

1. 打开 Android Studio → More Actions → SDK Manager  
2. 安装：Android SDK Platform-Tools、至少一个 Platform（建议 API 34/35 现行稳定）、Build-Tools  
3. 设置用户环境变量：
   - `ANDROID_HOME=C:\Android\Sdk`（若 Studio 使用其他路径，以 SDK Manager 显示为准）  
   - Path 追加 `%ANDROID_HOME%\platform-tools`  
4. 新开终端验证：

```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" version
& "$env:ANDROID_HOME\platform-tools\adb.exe" devices
```

创建设备：Device Manager → Virtual Device（或连接真机开 USB 调试）。

---

## 2. Docker（后端数据库）

1. 安装 Docker Desktop for Windows（官方文档）  
2. 启用 WSL2 后端（若向导要求）  
3. 验证：

```powershell
docker version
docker compose version
```

若暂不装 Docker：P06 可改为本机安装 PostgreSQL，但须在报告标明偏离 ADR-003 的运行方式，测试库仍须隔离。

---

## 3. 已就绪项（无需重装）

- Git 2.54、Node 24、npm 10.9、JDK 17、gh（timeismono）  
- 项目路径 `D:\Lumivance`

---

## 4. 安全

- 勿把 PAT/密码写入仓库或聊天  
- `gh auth` 已足够 push；轮换凭据时用 `gh auth login`  

# Lumivance · 环境核验（P03）

> 执行环境：**本地 Windows**（非 Muse 云端冒充）  
> 核验时间：2026-12-08（Asia/Shanghai）  
> 项目路径：`D:\Lumivance`（确认，不触碰 `D:\personal-os`；该路径当前不存在）

---

## 1. 实际探测结果

| 工具 | 命令 | 结果 | 退出码/备注 |
|---|---|---|---|
| OS | `$PSVersionTable` / OSVersion | Windows NT **10.0.26300.0**；PowerShell **7.6.4** | OK |
| Git | `git --version` | **2.54.0.windows.1** | 0 |
| Node | `node --version` | **v24.22.3** | 0 |
| npm | `npm --version` | **10.9.8** | 0 |
| Java | `java -version` | **OpenJDK 17.0.19** (Microsoft) | 0 |
| javac | `javac -version` | **17.0.19** | 0 |
| GitHub CLI | `gh --version` | **2.106.1**；已登录 `timeismono` | 0 |
| Docker | `docker --version` | **未安装/不在 PATH** | 缺失 |
| Docker Compose | `docker compose version` | 同上 | 缺失 |
| Docker Desktop | 路径探测 | 未找到安装 | 缺失 |
| adb | `adb version` | 不在 PATH | 缺失 |
| ANDROID_HOME | env | 未设置 | 缺失 |
| Android SDK | `C:\Android\Sdk` | **目录存在但为空**（无 platform-tools/platforms） | 不完整 |
| Android Studio | `C:\Program Files\Android\Android Studio\bin\studio64.exe` | **存在** | 已装 IDE |
| Gradle（全局） | `where gradle` | 未找到（将用 Wrapper） | 可接受 |
| 磁盘 D: | Free | ≈ **388 GB** free | OK |
| 远端 Git | `origin` | `https://github.com/timeismono/Lumivance.git` private | OK |

---

## 2. 证据分区

| 类别 | 说明 |
|---|---|
| 本机真实 | 上表命令均在本机 PowerShell 执行 |
| 未验证 | 模拟器/真机启动、SDK 组件安装后编译、Docker 引擎实际跑容器 |
| 禁止宣称 | 不得因 Studio 图标存在而宣称 Android SDK 可用 |

---

## 3. 对后续轮次影响

| 轮次 | 影响 |
|---|---|
| P04 | 可建 monorepo、Nest 基础、contracts、CI 配置；**Android 真实 APK 构建可能 BLOCKED** |
| P06 | Postgres via Docker **BLOCKED** 直至安装 Docker 或改用本机 Postgres |
| P05/P07 | 需补齐 SDK platform-tools + 至少一个 platform + 构建工具 |

---

## 4. Git 约定（本轮固化）

- 远端：`timeismono/Lumivance` private  
- 默认分支：`main`  
- Commit：`Pxx: <摘要>`  
- Tag：仅验收里程碑后建议（如 `v0.0.1`），不强制 annotated 于文档轮  
- 忽略：根 `.gitignore` 已含 env/密钥/构建缓存  
- **永不**提交真实 `.env`、签名、个人数据  

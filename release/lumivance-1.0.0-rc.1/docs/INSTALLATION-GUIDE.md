# 安装指南（内部测试）

## 1. 启动服务（Windows）

```powershell
cd D:\Lumivance
powershell -File scripts\ops\diag-env.ps1
powershell -File scripts\ops\start-server.ps1
```

健康检查：`scripts\ops\health-check.ps1` 应显示 HEALTH OK。

## 2. 安装 APK

- MuMu / 模拟器：`adb install -r release/lumivance-1.0.0-rc.1/Lumivance-1.0.0-rc.1-debug.apk`
- 校验：`Get-FileHash ... -Algorithm SHA256` 对比 `APK-SHA256.txt`

## 3. 服务地址

| 环境 | 地址 |
|---|---|
| Android 模拟器 / MuMu（多数） | `http://10.0.2.2:3000`（已写入 Debug BuildConfig） |
| 本机浏览器 | `http://127.0.0.1:3000` |
| 真机局域网 | 改为电脑局域网 IP，需重新构建或后续配置通道 |

**不要**在手机上填 `localhost`（指向手机自身）。

## 4. 首次使用

访客进入 → Today → 我的 → 模型服务（配置 AI）→ 助手对话。  
未配置模型时按提示进入模型服务，勿期待自动采购 API。

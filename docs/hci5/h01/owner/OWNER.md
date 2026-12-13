# 所有者体验入口 · h01.3

手机 Wi-Fi 地址 192.168.31.153，电脑 192.168.31.6。电脑保持开机并连接这个局域网。APK 名称里的 ethernet 指电脑这一侧的网卡，手机仍用 Wi-Fi。

1. 从 release/lumivance-1.0.0-h01.3/ 取 Lumivance-1.0.0-h01.3-ethernet.apk，通过 USB 文件传输到手机并安装。已安装旧版时选择覆盖安装。签名冲突时先保留原应用及其数据。
2. 初次使用选择「无需注册，开始体验」→「开始访客体验」。打开「我的」→「服务连接」→「测试连接」。若是离线访客，点「连接为访客」并确认。此前的临时服务访客可能失效，连接失败时保留原数据并反馈诊断编号。
3. 「我的」→「模型服务」刷新列表，选择内置 MiniMax-M3.1-Flash。向助手发“帮我安排周末的家庭活动”。真实推理使用已配置额度。生成期间可直接点击对话顶部「停止」。如需个人模型，在模型服务中选择「打开安全录入」→「添加兼容模型」，填写 HTTPS 地址、模型名和密钥，验证会产生一次模型请求。
4. 反馈请附手机型号、时间、步骤、错误卡片诊断编号及脱敏截图。不要发送密钥、令牌或私人聊天。

## 本机控制

在 PowerShell 中进入工作树。服务已启动，日常按需运行其中一条命令。重新启动会中断正在生成的回答。

~~~powershell
Set-Location 'C:\Users\曹天赐\.codex\worktrees\h01\Lumivance'
.\tools\h01-owner.ps1 status
.\tools\h01-owner.ps1 start -Phone 192.168.31.153
.\tools\h01-owner.ps1 stop
~~~

状态应显示 PostgreSQL accepting connections、模型名、Owner TLS ready 192.168.31.6 和 Health HTTP 200。手机 Wi-Fi IP 改变时用新地址重新启动。若手机连不上，核对两端 IP、路由器客户端隔离和 Windows 对 Node 的入站限制。电脑地址改变时应重新配置证书和安装包。当前证书截至 2027-03-13 05:22 UTC，应用内仅信任该域名配置中的证书，手机系统无需安装根证书。浏览器直接访问可能提示证书未知，使用 APP 测试连接。

本机所有者数据及证书保存在 %LOCALAPPDATA%\LumivanceOwnerH01。启动脚本依赖此目录、已编译的 server/dist、D:\Lumivance\server\.env 的模型配置和本机 PostgreSQL 工具。此服务不自动随 Windows 启动。旧服务的身份与数据未迁移。不要在同一应用数据上频繁切换互不相同的服务端。

开发备用连接使用 usb.apk 和已授权 USB 调试，执行 adb -s 设备序列号 reverse tcp:3000 tcp:3017。拔线、重启后可能需重建映射。wifi.apk 仅适用于电脑地址 192.168.150.222 的另一网段，当前不用。
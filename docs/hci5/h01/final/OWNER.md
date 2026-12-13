# h01.2 所有者内部体验

在 Windows 上打开 H01 工作树。以下命令使用本机已有 Node、ADB、已编译的配套服务和仅限本机的 3001 端口。日常服务器与这次试用的访客数据相互独立。

## 1. 启动试用服务

在 PowerShell 执行以下命令。当前电脑已有授权 MiniMax 设置的原始文件位于 D:\Lumivance\server\.env。下面的启动方式从原工程读取已有模型配置，程序与依赖来自 H01 工作树。无需把 Key 放进命令行或发给他人。

~~~powershell
Set-Location 'C:\Users\曹天赐\.codex\worktrees\h01\Lumivance'
node tools/li-local-server.cjs 'D:\Lumivance\server\.env'
~~~

等窗口显示 3001 已就绪和模型配置为 true，保持窗口开启。该内部启动器约 30 分钟自动退出，使用临时访客与临时文件夹，仅用于短时体验。重启此启动器会创建新空间。需要长期保留的内容请等接入持久化服务后再录入。

## 2. 安装与连接

手机开启 USB 调试，使用数据线连接电脑，在手机上确认这台电脑。另开 PowerShell，执行以下命令。先从列表找到目标设备，将示例中的设备序列号替换为该设备的实际值。

~~~powershell
Set-Location 'C:\Users\曹天赐\.codex\worktrees\h01\Lumivance'
adb devices
$deviceId = '设备序列号'
adb -s $deviceId install -r 'release/lumivance-1.0.0-h01.2/Lumivance-1.0.0-h01.2-debug.apk'
adb -s $deviceId reverse tcp:3000 tcp:3001
adb -s $deviceId reverse --list
~~~

安装如遇签名冲突或版本降级，保留原安装并记录错误。此包固定访问设备回环 127.0.0.1:3000，USB 断开、设备重启后可能需要重做映射。普通无线使用需部署受信任的 HTTPS 服务，并使用 Gradle 参数 -PlumivanceApiBase=https://实际域名 构建对应客户端。真机连接尚待实测。

## 3. 体验和反馈

首次启动选择「无需注册，开始体验」→「开始访客体验」。在「我的」→「服务连接」测试连接。若显示本地离线访客，点击「连接为访客」并确认创建独立空间。旧临时服务签发的访客可能失效，遇到这种情况请记录错误，保留设备数据。

「我的」→「模型服务」刷新列表，选择已授权的内置模型。个人模型通过「打开安全录入」→「添加兼容模型」填写服务商、HTTPS 地址、模型名称和密钥。验证会向所选服务发送测试消息，成功后设为默认。短时访客建议直接体验内置模型。

在助手里试问“帮我安排周末的家庭活动”，再说“改为雨天室内方案”。检查正文和卡片，停止一次长回复，再次提问。重开 APP 后点击「对话历史」选择原会话。完成后用 adb -s $deviceId reverse --remove tcp:3000 移除本次映射。

如有异常，请在当前对话发回版本、手机型号、发生时间、操作、预期与实际结果、错误气泡的诊断编号和脱敏截图。请隐去密钥、令牌和私人对话。
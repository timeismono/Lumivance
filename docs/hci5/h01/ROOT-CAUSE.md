# 原始故障
基线是 H00 4b110af，MuMu user 10、li43.15 / 68，使用原有访客身份。原 APK SHA-256 为 2C9FD22B3CC63ECD0B59497CB88159562F9A08DAC59D35F082A6A2F90A141D2B。重新点击家庭活动建议并发送，截图见 evidence/before.png。默认调试地址 127.0.0.1:3000；复现前 adb reverse 无映射。宿主机监听 3000 不等于模拟器可以连接。
HostBridge.runAssistantStream 在 requireServerApi 返回 null 时直接产生 auth_required，不进入模型请求；Web 原实现忽略结构化 code，只用通用文本，且发送回调重复处理同一错误。H00 的隔离 MiniMax 请求使用服务端访客。设备该次原始请求没有跨层编号，不能据源码重构出未采集的原始事件。

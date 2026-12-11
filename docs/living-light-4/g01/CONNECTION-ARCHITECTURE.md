# 服务连接

Android 的 Identity、Chat、Gateway、Agent、Studio、Automation、Personal Config 和 Modules 复用同一份 ServiceConnection 端点，业务请求禁止自动重定向。Android 验证 HTTPS 证书，调试明文限制在开发回环域名。G01 Debug 构建默认使用 127.0.0.1:3000，可经授权的 adb reverse 接电脑上的回环服务。设备类别显示为启发式标签，部分模拟器会报告实体设备型号。

- 默认回环构建的 MuMu 与 USB 使用 adb reverse tcp:3000 tcp:3000。
- 模拟器替代配置可在构建时指定 lumivanceApiBase=http://10.0.2.2:3000。
- HTTPS 服务构建时指定可信 HTTPS origin，包含主机和可选端口。Provider 地址属于独立服务端配置。
- 当前设置页支持检查健康、重试和连接离线访客。地址固定在构建配置，无可变地址需要重置。运行时端点切换及可证明的服务实例身份仍待补齐。
- 服务器变更时，旧服务端会话会被隔离。RC.1 的会话无可信端点绑定，升级后须重新登录或创建访客。旧设备业务数据留在离线分区；恢复连接不会把这些数据上传。业务数据迁移须另行确认。
- 回环仅用于有授权的测试链路。与未受控设备上的本地监听者隔离，仍需要可信 HTTPS。

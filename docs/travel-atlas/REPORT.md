# Travel Atlas · 内部工程候选
当前结论 PARTIAL。源码基线 0c737bc453393e6e15e07ff8d1157ba37ffbe956，分支 feature/travel-atlas，独立 worktree。Android 候选 1.0.0-ta.1 / 64。paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
TA01 已提交本地 Globe.GL 地球和 Life 入口，TA02 已提交持久化导入确认，TA03 已提交相册、时间轴、编辑删除与 Today/Memory 受控接入。TA04 正在进行视觉、性能与安全验收，总体未完成。
当前已走通已知 GPS 照片到区域点亮、相册、重启恢复、删除熄灭的模拟器闭环。具体结果见 TEST-MATRIX.md，限制见 BLOCKERS.md。附件原型已实际打开，操作了缩放、卡片相册、导入、EXIF 预览、保存与时间轴；其中示例数据仅供设计理解，应用图库从零开始。
构建从 C:/Temp/lumi-ta-src junction 指向 worktree，规避 Windows 非 ASCII 路径检查；Gradle 8.11.1、JDK 17，离线构建并使用本机 g01-jvm.gradle 提供已有 JSON 测试依赖。未重启或修改服务端。
回滚应用可重新安装既有 li43.10 调试包，但 versionCode 较低需专门评估 Android 降级规则；不可卸载清除用户数据。atlas 私有目录应先备份。旧版本不读取新增表，回到新版本可恢复。回滚前仍需遵循 docs/release/ROLLBACK-GUIDE.md。

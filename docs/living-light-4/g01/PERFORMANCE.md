# G01 启动测量

最终包在 MuMu 独立用户 10 执行 20 次冷启动。TotalTime 中位 2526 ms，最短 1815 ms，最长 3576 ms。前十次服务可达，后十次移除 ADB reverse。仅覆盖已有持久化访客。正式账户及真机仍待测试。所有者偶发启动失败仍待观察。原始记录为 final-start-20.txt。

前期 cold-start-20.txt 属于异步回包修复前版本，保留作过程记录。最终 verified-build.txt 构建与 Android 单测成功，共 32 项。原始构建曾发生并行 Kotlin 缓存锁冲突，后改独立 build-g01 输出目录串行完成。

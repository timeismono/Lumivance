# 架构
入口由 ShellProjections 的本机模块注册表提供，moduleId=travel-atlas，位于 Life。保留旅行与兴趣入口。Today 固定使用当前空间的原生偏好，并通过 today projection 输出。使用现有单一 goTo/lumiBack 历史。
旅迹星球以 Web Component 承载，Globe.GL UMD 在进入时加载，Three.js/three-globe 已在同一包。退出断开 ResizeObserver、暂停并销毁渲染器，隐藏时暂停。全屏与 dialog 的系统返回由现有 lumiBack 包装处理。
HostBridge 复用原有同源、主框架、Schema 与 LocalLock 检查。TravelAtlasHost 为单线程执行器，读取与写入前核验当前身份，回复前再次核验。数据库和媒体目录以 source/user/space 的 JSON SHA-256 分隔。SQLite 保存记录和去重摘要，复用 LocalAlbumStore 转码和授权媒体输出规则。
Memory 只在二次确认后，调用现有 LocalMemoryStore.create 写入标题和关联目的标识。长期记忆未启用时拒绝，删除足迹保留独立 Memory。

# 已知问题 — 1.0.0-rc.1

## 发布阻塞（公开）

- 无正式签名 Release APK  
- 公网邮件 / 生产级 Identity 运维未闭环  
- 语音全链路、图像理解/生成未验收  
- 生物识别与硬件 Keystore 真机证据不足  
- 云同步未实现  
- 第三方素材法务「待确认」  

→ **PUBLIC_RELEASE_GATE = NO_GO_PUBLIC**

## 内部测试可接受风险

- 服务重启窗口请求失败（U08 soak 12/1178 量级）  
- Gateway 双写一致性：PARTIAL，监控中  
- 旅程 J/K 等历史 BLOCKED（见 U08）— **不得删除清单**  
- Debug 签名包仅限授权测试  

## 客户端产物

- U07/U08 APK SHA 相同：U08 未改客户端。U09 已重建，SHA 见 RELEASE-MANIFEST。

# UI3-U08 Defect Register

| ID | 级 | 描述 | 状态 |
|---|---|---|---|
| U08-P1-01 | P1 | Gateway 幂等仅内存，重启丢失 | **FIXED** 文件持久化 |
| U08-P1-02 | P1 | approvals/execute 失败仍 HTTP 2xx | **FIXED** BadRequestException |
| U08-P2-01 | P2 | 私人模块 install-test 后 list 为空导致回滚证据不足 | OPEN → 限制说明；U09 补齐发布路径证据 |
| U08-P2-02 | P2 | 冷启动 median 波动（本轮 2709ms vs U07 1993） | OPEN 同设备负载差异；记录条件不强制横向对比 |
| U08-P3-01 | P3 | 六套主题海报不全 | OPEN |
| HIST-VOICE | P0/门禁 | 真机语音未验 | **BLOCKED** 非缺陷伪装 |
| HIST-MAIL | 门禁 | 公网邮件未验 | **BLOCKED** |
| HIST-BIO | 门禁 | 生物识别/硬件 Keystore | **BLOCKED** |

## P0

本轮未发现可复现的身份绕过、跨账户读写成功、或 token 回传 Web 的 P0。  
跨账户待办隔离：PASS。

未解决 P0：**无**（阻塞项为环境 BLOCKED，非代码 P0 未修）。

# LI43 安全门禁

审计发现G03生产门禁漏洞：IdentityService始终构造文件PasswordAccountStore，但Release Guard允许只设置`LUMIVANCE_PASSWORD_STORE_MODE=db`即通过生产检查。配置标签与实现不符。已修为在DB密码库真正实现前生产启动始终fail closed，新增/更新回归覆盖伪DB标记；开发/测试仍可运行，不更改现有账号数据或身份协议。

保留唯一Launcher、Bridge精确来源/主Frame校验、Keystore存储、原生密钥录入、LocalLock、独立审批、电话免确认默认关闭与危险号码守卫。运行合并Manifest检查及60项Android JVM用例。临时快照后台/原生onPause清除；预测返回不弹栈直到提交。动态外部Intent拒绝与设备证据另列。

该修复不意味着公网邮件、硬件Keystore、生产账号库、支付或公开门禁通过。PUBLIC=NO_GO_PUBLIC，paymentsEnabled=false。

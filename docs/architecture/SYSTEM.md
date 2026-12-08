# Lumivance · 系统架构

> P02｜2026-12-08（Asia/Shanghai）｜状态：可实施设计（未编码）

---

## 1. 目标与约束

- Android 优先；模块化**单体**后端；最小纵向切片优先于空微服务。  
- 官方核心 / 官方能力 / 私人体验 / 私人能力隔离。  
- 本地优先、云端按需；客户端与模型输出不是安全边界。  
- 不引入：Kubernetes、通用代码执行沙箱（E4 研究除外）、复杂图数据库。

---

## 2. 仓库结构（目标）

```text
D:\Lumivance\
  android/                 # Kotlin + Jetpack Compose 应用
  server/                  # NestJS 模块化单体
  packages/
    contracts/             # OpenAPI / 共享 DTO / 错误码
    ui-schema/             # 生成式 UI Schema + fixtures
    module-schema/         # 私人模块 manifest Schema
  infrastructure/          # docker-compose、迁移辅助
  docs/                    # 已存在
  tests/                   # 跨包契约/集成烟测
```

---

## 3. 逻辑依赖图（最小 E2E）

```text
[Compose UI] → [ViewModel] → [Domain UseCase]
        ↓                           ↓
 [Room/DataStore] ←——— [Repository] ———→ [API Client]
                                              ↓
                                    [NestJS Adapters]
                                              ↓
                         [Authz] [Life/Module] [AI Gateway] [Postgres]
```

**P07 最小切片**：App 显式测试操作 → HTTP → 服务端校验 → 测试库读写 → App 展示成功/错误/离线。

---

## 4. 分层职责

| 层 | 职责 | 不做 |
|---|---|---|
| UI (Compose) | 渲染、导航、收集意图 | 直接 SQL；持有供应商 Key |
| ViewModel | UI 状态、调用用例 | 业务规则散落 |
| Domain | 用例、实体不变量 | 依赖 Android 框架细节 |
| Repository | 本地/远程编排、映射 | 越权假设「UI 已隐藏」 |
| Local DB | Room 权威业务事实（首期） | 默认同步上传 |
| Server | 身份、授权、API、模型代理、审计 | 信任模型批准令牌字面量 |
| Model Gateway | 供应商适配、路由、配额 | 直连任意 Shell/SQL |
| Capability Gateway | 动作 Schema、风险、审批、幂等 | 绕过空间隔离 |

---

## 5. 逻辑域映射

Identity · Space · Life · Module · Capability · Event · AI · Memory · Generative UI · Creation · Agent Runtime · Security — 首期以 NestJS modules + Android domain packages 承载，**不是**独立进程。

---

## 6. 版本与支持范围（候选）

| 项 | 候选 | 查证 | 状态 |
|---|---|---|---|
| Compose min API | 官方文档要求 **API 21+**（developer.android.com Compose setup，查证 2026-12-08） | 已查 | 已知 |
| 产品 minSdk | **API 26** 为初始产品建议（覆盖与维护权衡）；P03/P27 实测前不锁死 | 手册建议 | 待验证 |
| targetSdk | 跟随创建工程时的稳定现行政策 | P04 | 待锁定 |
| Node / Nest / PG | 以 P03 本机可运行为准锁定 | P03–P04 | 待锁定 |

---

## 7. 风险门槛（进入实现前）

- 无「最小 E2E」设计不得拆微服务。  
- 私人模块无 Schema 校验设计不得宣称可创造。  
- 未定义审批令牌绑定（用户/空间/参数/制品/期限）不得接写入工具。  

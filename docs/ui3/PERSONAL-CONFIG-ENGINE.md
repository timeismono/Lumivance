# Personal Configuration Engine (U06-A)

## 目标

统一个人主题、布局、导航、交互与 AI 偏好的配置管线，禁止第二套冲突存储。

## 核心模块

| 文件 | 职责 |
|---|---|
| `server/src/experience/personal-config.types.ts` | Schema / 组件注册表 / 官方预设常量 |
| `server/src/experience/personal-config.defaults.ts` | 官方默认与六套预设色 |
| `server/src/experience/personal-config.engine.ts` | normalize / draft / apply / history / theme pack |
| `server/src/experience/personal-designer.ts` | AI/heuristic 设计补丁 |
| `server/src/experience/experience.service.ts` | API 编排 + legacy prefs 镜像 |
| `android/.../LocalExperienceStore.kt` | 设备级偏好 + space 隔离 JSON 缓存 |

## 优先级

平台安全约束 → 官方默认 → 用户已应用 → 当前编辑预览。

## 能力

- Schema 校验与默认值补全
- 参数范围夹紧（颜色对比、透明度、字号、orb/GPU 上限）
- 版本号递增与历史快照（最多 30）
- 损坏恢复 → `POST /v1/experience/config/recover`
- 账户隔离：`spaceId` 分桶；本地缓存键 `pc.json.{spaceId}`
- **云同步未实现**：`syncDefault=false` / `cloudSync=false`

## 持久化分层

| 层 | 存储 | 说明 |
|---|---|---|
| 设备级 | SharedPreferences flags | reduceMotion / highContrast / lowPower |
| 访客/账户空间 | `data/personal-config/store.json` | 服务端按 spaceId |
| 私人模块 | Modules Engine | 不进主题包 |
| 编辑草稿 | draft 字段 | 取消不污染 applied |

## API

- `GET /v1/experience/config`
- `PUT /v1/experience/config/draft`
- `POST /v1/experience/config/apply|reset|recover`
- `POST /v1/experience/config/presets/:id`
- `GET/POST .../history|themes|theme-pack|design`

Legacy `GET/PUT /v1/experience/prefs` 仍可用，写入会映射进 Personal Config。

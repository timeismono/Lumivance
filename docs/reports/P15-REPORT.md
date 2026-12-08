# P15 — 日程、待办与今天首页

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PARTIAL**（服务端持久化闭环 PASS；Android 本地 SharedPreferences CRUD 已接线；Room/真机未验证）

## 交付

| 项 | 状态 |
|---|---|
| `GET/POST/PATCH/DELETE /v1/life/todos` | 完成，文件持久化 `server/data/life` |
| `/v1/life/schedules` CRUD | 完成 |
| `GET /v1/life/today` | 完成 |
| 能力网关 `todo.create` → life store | 完成 |
| 导出预览计数 | 接 life store |
| Android「今天」真实增删改完成 | SharedPreferences JSON |
| 隐藏「记忆」入口且不删数据 | 「我的」开关 |
| Room | **未**（无 SDK；用 SharedPreferences 过渡） |

## 证据

```text
jest life.store|capability-gateway → 5/5 pass
nest build → ok
```

冒烟（Asia/Shanghai 同日）：

- 创建待办 `P15买菜` + 日程 `晨间散步`
- `GET /v1/life/today` → todosOpen=1, schedules=1
- PATCH done=true；export-preview entities 计数更新
- DELETE 清理成功

## 未宣称

- 真机/模拟器重启留存截图（无 Android SDK）
- Room 数据库文件
- 云同步（默认同步关闭）

## 下一轮

P16 家庭/居家模块，或先补 Room 在有 SDK 环境。

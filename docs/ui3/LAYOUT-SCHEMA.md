# Layout Schema

## PageLayout

```json
{
  "page": "today|life|assistant|memory|me",
  "components": [
    {
      "id": "string",
      "type": "TrustedRegistryType",
      "size": "s|m|l|wide",
      "hidden": false,
      "pinned": false,
      "props": {}
    }
  ]
}
```

## 可信组件注册表（节选）

| type | available | note |
|---|---|---|
| LumiOrb | yes | |
| DateGreeting | yes | |
| TodayTodos | yes | |
| ScheduleTimeline | yes | |
| LifeSuggestions | yes | |
| RecentMemory | yes | |
| AiQuickAsk | yes | |
| PersonalModuleEntry | yes | Studio 模块入口 |
| AgentStatus | yes | |
| StatsCard | yes | |
| AutomationShortcut | yes | |
| ImageCard | no | 附件能力有限 |
| TextCard | yes | |
| LifeModuleGrid | yes | |

未实现组件必须 `available:false`，禁止虚构数据冒充可用。

## 约束

- 受控 Bento / 声明式 Schema，非任意像素绝对定位
- 单页组件 ≤ 24
- 未知 type 在 normalize 时丢弃
- 隐藏 ≠ 删除业务数据

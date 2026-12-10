# UI3-U07 Motion

对齐 `MotionPolicy`：

| 语义 | 目标 | 实现 |
|---|---|---|
| 点击 | 80–150ms | pressMs=120 + CSS |
| 组件变化 | 150–250ms | transitionMs=200 |
| 页面 | 200–350ms | reveal / u07Reveal ~280ms |
| Sheet | 250–400ms | revealMs=300 |

减少动效 / 低电量：`MotionLevel.NONE|REDUCED`；后台 pause。

禁止假进度、假麦、假安装。Agent/Studio 状态来自真实 API。

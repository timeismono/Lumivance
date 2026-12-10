# Config Versioning (U06-F)

## 状态

- draft：编辑预览  
- applied：当前生效（version++）  
- history：应用前快照（最多 30）  

## 操作

| API | 行为 |
|---|---|
| apply | 写入 applied + history |
| restore | 回滚到历史快照 |
| reset / recover | 官方默认 |
| saveTheme | 私人主题（不覆盖官方） |

## 边界

回滚 **只**影响界面与偏好配置：

- 不删业务记录  
- 不改身份凭证  
- 不擅自撤销数据授权  

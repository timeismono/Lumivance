# Theme Pack Format

```json
{
  "format": "lumivance.theme.pack",
  "formatVersion": "1.0.0",
  "exportedAt": "ISO-8601",
  "compatibleSchema": "1.0.0",
  "displayName": "string",
  "payload": {
    "themeMode": "system|light|dark",
    "themePresetId": "string|null",
    "colors": {},
    "material": {},
    "typography": {},
    "orb": {},
    "motion": {},
    "layouts": [],
    "navigation": { "order": [], "labels": {}, "icons": {}, "style": "", "defaultPage": "" }
  }
}
```

## 允许导出

主题参数、布局 Schema、组件引用、导航偏好、动效、兼容版本。

## 禁止导出

Access/Refresh Token、API Key、验证码、Keystore、私人记忆、聊天、财务及其他业务数据。  
禁止可执行代码字段；导入前扫描 `script|eval|javascript:|wasm` 与密钥关键字。

## 导入

1. 格式与兼容性检查  
2. normalize 夹紧  
3. 默认 **预览草稿**  
4. 用户确认后 apply  

第三方包视为不可信。无公开主题市场（本轮不开发）。

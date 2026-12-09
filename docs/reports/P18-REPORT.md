# P18 — 日记 / 相册 / 兴趣

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS**（可裁剪：日记 + 相册元数据 + 兴趣；默认不上传私密相册原图）

## 交付

- API：`/v1/personal/policy|diaries|album|interests`
- 相册仅 `localUriHint` / caption，`uploadEnabled=false`
- Android「记忆」页：日记 / 相册元数据 / 兴趣本地 CRUD
- 导出预览增加 diaries / albumItems / interests 计数

## 证据

```text
jest personal.store → pass
nest build → ok
冒烟：日记/兴趣/相册元数据 CRUD；policy.defaultUploadPrivateAlbum=false
```

## 未宣称

私密相册二进制上传、云端相册、完整记忆语义检索（P19）。

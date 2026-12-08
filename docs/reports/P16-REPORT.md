# P16 — 家庭 / 居家 / 采购（单人）

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PASS**（按可裁剪深度：单人档案 + 采购清单；明确无多人共享）

## 交付

- API：`/v1/home/profile` · `/v1/home/shopping` CRUD · `/v1/home/sharing-boundary`
- 持久化：`server/data/home`（gitignore）
- Android「生活」页：居家显示名 + 本地采购清单
- 文档：`docs/architecture/SHARING-BOUNDARY.md`

## 证据

```text
jest home.store → 2/2 pass
nest build → ok
冒烟：profile.sharingMode=single_local；shopping 增改删
```

## 未宣称

多人邀请、实时共享、成员 ACL。

# Theme Schema

`schemaVersion: 1.0.0`

## colors

`background | primary | secondary | card | text | border | statusOk | statusWarn | statusDanger`

- 仅 `#RRGGBB`
- text 不得与 background 同色（可读性守卫）

## material

| 字段 | 范围 |
|---|---|
| glassOpacity | 0.1–0.95 |
| blurStrength | 0–40 |
| shadow | 0–40 |
| radius | 4–32 |
| gradientStrength | 0–1 |
| cardElevation | 0–8 |

## typography

| 字段 | 范围 |
|---|---|
| fontScale | 0.85–1.4 |
| weightBoost | 0–2 |
| lineHeight | 1.1–1.8 |
| density | comfortable \| compact |
| cardGap | 4–24 |

## orb / motion

orb.bandCount ≤ 8；orb.sizeScale 0.5–1.5；aurora/breath/speed 0–1。  
motion.speed 0.25–1.5；`reduceMotion` 强制降速。

## 官方预设（只读基线）

1. Living Light  
2. Deep Ocean  
3. Aurora  
4. Golden Hour  
5. Obsidian  
6. Minimal  

私人主题可基于预设克隆，不可直接覆盖官方定义。

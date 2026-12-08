# ADR-001 · Android 客户端采用 Kotlin + Jetpack Compose

- 状态：Accepted  
- 日期：2026-12-08  

## 背景

需要原生 Android 主端，支持生成式 UI 原生组件注册，而非 WebView 套壳。

## 决策

使用 **Kotlin + Jetpack Compose + 官方 Architecture 分层（UI/ViewModel/Domain/Repository）+ Room/DataStore**。

## 备选

- Flutter/RN：跨端快，但与「原生组件 Schema」长期契合较差。  
- 纯 View 系统：可维护性与动态 UI 成本更高。

## 代价

需 Android 工具链；网页 Muse 无法替代真机编译。

## 可逆

极高成本；一旦 P05 落地不宜推翻。

## 证据

Compose 官方 Quick start：min API **21+**（查证 2026-12-08）。产品 minSdk 仍按 API26 候选，待 P03/P27 实测锁定。

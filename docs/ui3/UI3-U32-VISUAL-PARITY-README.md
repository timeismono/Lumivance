# UI 3.2 · Visual Parity Lab（实验）

独立调试分支：`experiment/ui32-visual-parity`  
**不覆盖 U01 Compose 工程**；不接线业务；不改服务端 / `paymentsEnabled` / `NO_GO_PUBLIC`。

## 宿主

- Activity：`com.lumivance.app.visualparity.VisualParityActivity`
- 入口 URL：`https://appassets.androidplatform.net/assets/visualparity/index.html`
- 资产：`android/app/src/main/assets/visualparity/index.html`  
  （源文件：`Lumivance-Android-Visual-Parity-Demo.html`）
- 加载：`WebViewAssetLoader`（本地打包，非外部网站主界面）
- 通信：`WebMessageListener` 通道 `LumivanceHost`，白名单 `ping|ready|pageChanged|themeChanged|requestHaptic`
- **无** `addJavascriptInterface` 通用桥；不暴露 token / 文件 / DB / Shell

## 启动

```text
adb shell am start -n com.lumivance.app/.visualparity.VisualParityActivity
```

桌面也会出现「Lumivance Visual Parity」图标（与主应用并列）。

## 本轮范围

仅验证 HTML 原型视觉在 Android WebView 中的保真度（Orb / Electric Border / SVG / 导航 / 11 页）。  
完成后停止，等待确认 UI 技术路线；**未经确认不得迁移整个客户端架构**。

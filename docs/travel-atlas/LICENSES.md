# 旅迹星球 · 内部地图与组件
Globe.GL 2.45.0 的本地 UMD 发行包封装 Three.js、three-globe 与轨道控制器。许可与传递依赖许可证见 licenses/。地图从 world-atlas 2.0.2 的 countries-50m.json 经 topojson-client 3.1.0 转为 GeoJSON。地图概化比例 1:50m，表达国家级边界；小岛、海岸及边界点存在误差。数据包采用 ISC，Natural Earth 底图为公有领域。本包仅用于内部评估。中国大陆公开地图内容与适用资质尚未审查，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
- https://github.com/vasturiano/globe.gl
- https://github.com/vasturiano/three-globe
- https://github.com/topojson/world-atlas
- https://www.naturalearthdata.com/about/terms-of-use/

设计参考包括 travel-globe 的 EXIF 导入、StarMap 的视点与相册、GeoExif 的本地处理、exifr 的元数据提取，以及 React Bits 的玻璃浮层。这些参考项目未作为运行依赖引入。
城市搜索使用 GeoNames cities15000（2026-12-12 下载），本地派生为名称/国家代码/城市中心坐标。数据按 CC BY 4.0 使用，来源 https://www.geonames.org/ ，下载说明 https://download.geonames.org/export/dump/ 。城市中心不代表照片精确位置。归档 ZIP SHA-256 为 BBD1CE7D95DF61A4E08DFEB1C17C5F52801639831F2E3F62E0C5885F565782A3。
AndroidX ExifInterface 1.4.1 AAR 来源 Google Maven，Apache-2.0 许可证在 licenses/。AAR SHA-256 为 17E17A6B86BB54074D3A7ECFA695AB920EAFF4CF667A8371ED82E377580CFCF6。
D3 geoContains 采用本地 d3-geo 3.1.2/d3-array 3.2.5，ISC，许可证均已归档。依赖精确解析版本和完整性见 package-lock.json。React Bits 许可证存在附加限制，当前模块未引入其源码。

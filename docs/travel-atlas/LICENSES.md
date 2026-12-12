# 旅迹星球 · 内部地图与组件
Globe.GL 2.45.0 的本地 UMD 发行包封装 Three.js、three-globe 与轨道控制器。许可与传递依赖许可证见 licenses/。地图从 world-atlas 2.0.2 的 countries-50m.json 经 topojson-client 3.1.0 转为 GeoJSON。地图概化比例 1:50m，表达国家级边界；小岛、海岸及边界点存在误差。数据包采用 ISC，Natural Earth 底图为公有领域。本包仅用于内部评估。中国大陆公开地图内容与适用资质尚未审查，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
- https://github.com/vasturiano/globe.gl
- https://github.com/vasturiano/three-globe
- https://github.com/topojson/world-atlas
- https://www.naturalearthdata.com/about/terms-of-use/

设计参考包括 travel-globe 的 EXIF 导入、StarMap 的视点与相册、GeoExif 的本地处理、exifr 的元数据提取，以及 React Bits 的玻璃浮层。这些参考项目未作为运行依赖引入。
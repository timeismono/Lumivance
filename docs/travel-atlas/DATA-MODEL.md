# 数据模型
filesDir/atlas/<scope>/records.db 的 footprints 表包含 id 主键、digest 唯一约束、saved 状态及 record JSON。record 包含 footprintId、ownerId、spaceId、mediaId、placeId、latitude、longitude、regionId、locationSource、locationPrecision、capturedAt、confirmedAt、title、createdAt、mapDataVersion。缺失拍摄时间保存为空，界面显示日期未记录。
saved=0 是持久化待确认草稿，saved=1 包括确认坐标或待定位记录。统计从 saved=1 的实际记录派生。删除最后记录后地区由实时集合移除。SHA-256 去重限于当前身份空间。
媒体写入后才写数据库，数据库失败清理媒体；删除先删数据库，再删专属媒体。初始化清理无数据库引用的相册媒体，覆盖进程中断造成的孤儿媒体。没有跨 SQLite 和相册索引的共同事务，崩溃一致性与磁盘损坏仍需故障注入复测。
原图经解码转为最大 2048px 预览与 480px 缩略图，EXIF 从副本去除。原始系统文件由系统保留，本模块未另存原始文件。每批最多 9 张，每张最多 15MB/5000万像素，最多 500 张。

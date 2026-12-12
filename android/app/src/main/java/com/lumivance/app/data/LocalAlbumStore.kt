package com.lumivance.app.data

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.provider.OpenableColumns
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest
import java.util.UUID
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Device-local private album (G02). Photos never leave the device: cloud sync
 * is NOT_IMPLEMENTED and album photos are never sent to the AI (image
 * understanding stays BLOCKED).
 *
 * Isolation: each identity space gets its own directory
 * filesDir/album/<spaceKey>/ where spaceKey is a SHA-256 digest of
 * userId+spaceId (the offline space uses a fixed key, mirroring how
 * HybridActivity namespaces SharedPreferences). Switching identity therefore
 * cannot list, serve or delete another space's photos.
 *
 * Import re-encodes to JPEG (max 2048px, thumbnail max 480px), which also
 * strips EXIF (including GPS) from the stored copy.
 */
class LocalAlbumStore(private val dir: File) {

    data class Photo(
        val id: String,
        val name: String,
        val createdAt: Long,
        val width: Int,
        val height: Int,
        val size: Long,
    )

    sealed class ImportResult {
        data class Ok(val photo: Photo) : ImportResult()
        data class Err(val code: String, val message: String) : ImportResult()
    }

    init {
        dir.mkdirs()
    }

    @Synchronized
    fun list(): List<Photo> {
        val index = File(dir, INDEX)
        if (!index.isFile) return emptyList()
        val arr = runCatching { JSONArray(index.readText()) }.getOrNull() ?: return emptyList()
        val out = ArrayList<Photo>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val id = o.optString("id")
            if (!isValidId(id)) continue
            // Skip rows whose files vanished (partial delete / manual cleanup).
            if (!File(dir, "$id-full.jpg").isFile || !File(dir, "$id-thumb.jpg").isFile) continue
            out += Photo(
                id = id,
                name = o.optString("name").ifBlank { "照片" },
                createdAt = o.optLong("createdAt"),
                width = o.optInt("width"),
                height = o.optInt("height"),
                size = o.optLong("size"),
            )
        }
        return out.sortedByDescending { it.createdAt }
    }

    @Synchronized
    fun import(resolver: ContentResolver, uri: Uri): ImportResult {
        if (list().size >= MAX_PHOTOS) {
            return ImportResult.Err("album_full", "相册已达到 $MAX_PHOTOS 张上限，请先删除一些照片")
        }
        val mime = resolver.getType(uri)?.lowercase()
        if (mime == null || mime !in ALLOWED_MIME) {
            return ImportResult.Err("unsupported_format", "仅支持 JPG、PNG、WebP、GIF 图片")
        }
        var name = "照片"
        var declaredSize = -1L
        runCatching {
            resolver.query(uri, null, null, null, null)?.use { c ->
                val nameIdx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = c.getColumnIndex(OpenableColumns.SIZE)
                if (c.moveToFirst()) {
                    if (nameIdx >= 0) name = c.getString(nameIdx)?.take(120)?.ifBlank { name } ?: name
                    if (sizeIdx >= 0 && !c.isNull(sizeIdx)) declaredSize = c.getLong(sizeIdx)
                }
            }
        }
        if (declaredSize > MAX_BYTES) {
            return ImportResult.Err("too_large", "单张照片不能超过 ${MAX_BYTES / 1024 / 1024}MB")
        }
        val bytes = try {
            resolver.openInputStream(uri)?.use { input ->
                val buf = ByteArrayOutputStream()
                val chunk = ByteArray(64 * 1024)
                var total = 0L
                while (true) {
                    val n = input.read(chunk)
                    if (n < 0) break
                    total += n
                    if (total > MAX_BYTES) {
                        return ImportResult.Err("too_large", "单张照片不能超过 ${MAX_BYTES / 1024 / 1024}MB")
                    }
                    buf.write(chunk, 0, n)
                }
                buf.toByteArray()
            } ?: return ImportResult.Err("unreadable", "无法读取所选照片")
        } catch (e: Exception) {
            return ImportResult.Err("unreadable", "无法读取所选照片")
        }
        return importBytes(bytes, name)
    }

    @Synchronized
    fun importBytes(bytes: ByteArray, name: String): ImportResult {
        if (bytes.size > MAX_BYTES || list().size >= MAX_PHOTOS) return ImportResult.Err("limit", "照片容量已达上限")
        if (bytes.isEmpty()) return ImportResult.Err("unreadable", "所选照片为空")

        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
            return ImportResult.Err("unsupported_format", "这张图片无法解码，可能是不支持的格式")
        }
        if (bounds.outWidth.toLong() * bounds.outHeight.toLong() > MAX_PIXELS) {
            return ImportResult.Err("too_large", "图片分辨率过高，请选择较小的照片")
        }
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_DIMENSION) sample *= 2
        val decoded = BitmapFactory.decodeByteArray(
            bytes, 0, bytes.size,
            BitmapFactory.Options().apply { inSampleSize = sample },
        ) ?: return ImportResult.Err("unsupported_format", "这张图片无法解码，可能是不支持的格式")

        val oriented = applyExifOrientation(bytes, decoded)
        val full = scaleToMax(flattenOnWhite(oriented), MAX_DIMENSION)
        val thumb = scaleToMax(full, THUMB_DIMENSION)

        val id = UUID.randomUUID().toString()
        val fullFile = File(dir, "$id-full.jpg")
        val thumbFile = File(dir, "$id-thumb.jpg")
        return try {
            fullFile.outputStream().use { full.compress(Bitmap.CompressFormat.JPEG, 88, it) }
            thumbFile.outputStream().use { thumb.compress(Bitmap.CompressFormat.JPEG, 80, it) }
            val photo = Photo(
                id = id,
                name = name,
                createdAt = System.currentTimeMillis(),
                width = full.width,
                height = full.height,
                size = fullFile.length(),
            )
            saveIndex(listOf(photo) + list())
            ImportResult.Ok(photo)
        } catch (e: Exception) {
            fullFile.delete()
            thumbFile.delete()
            ImportResult.Err("write_failed", "保存照片失败，请检查存储空间")
        } finally {
            if (thumb !== full) thumb.recycle()
            full.recycle()
        }
    }

    /** Deletes index row and both files. Returns false when id is unknown. */
    @Synchronized
    fun delete(id: String): Boolean {
        if (!isValidId(id)) return false
        val current = list()
        if (current.none { it.id == id }) return false
        File(dir, "$id-full.jpg").delete()
        File(dir, "$id-thumb.jpg").delete()
        saveIndex(current.filterNot { it.id == id })
        return true
    }

    /** Resolves a servable file, or null. Only ids present in this space's index. */
    @Synchronized
    fun fileFor(id: String, kind: String): File? {
        if (!isValidId(id) || kind !in setOf("thumb", "full")) return null
        if (list().none { it.id == id }) return null
        val file = File(dir, "$id-$kind.jpg")
        val canonicalDir = dir.canonicalPath
        if (!file.canonicalPath.startsWith(canonicalDir + File.separator)) return null
        return file.takeIf { it.isFile }
    }

    private fun saveIndex(items: List<Photo>) {
        val arr = JSONArray()
        items.forEach {
            arr.put(
                JSONObject()
                    .put("id", it.id)
                    .put("name", it.name)
                    .put("createdAt", it.createdAt)
                    .put("width", it.width)
                    .put("height", it.height)
                    .put("size", it.size),
            )
        }
        val tmp = File(dir, "$INDEX.tmp")
        tmp.writeText(arr.toString())
        if (!tmp.renameTo(File(dir, INDEX))) {
            File(dir, INDEX).writeText(arr.toString())
            tmp.delete()
        }
    }

    private fun applyExifOrientation(bytes: ByteArray, bitmap: Bitmap): Bitmap {
        val orientation = runCatching {
            ExifInterface(ByteArrayInputStream(bytes))
                .getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
        }.getOrDefault(ExifInterface.ORIENTATION_NORMAL)
        val matrix = Matrix()
        when (orientation) {
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> { matrix.postRotate(90f); matrix.postScale(-1f, 1f) }
            ExifInterface.ORIENTATION_TRANSVERSE -> { matrix.postRotate(270f); matrix.postScale(-1f, 1f) }
            else -> return bitmap
        }
        val rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
        if (rotated !== bitmap) bitmap.recycle()
        return rotated
    }

    private fun flattenOnWhite(bitmap: Bitmap): Bitmap {
        if (!bitmap.hasAlpha()) return bitmap
        val flat = Bitmap.createBitmap(bitmap.width, bitmap.height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(flat)
        canvas.drawColor(Color.WHITE)
        canvas.drawBitmap(bitmap, 0f, 0f, null)
        bitmap.recycle()
        return flat
    }

    private fun scaleToMax(bitmap: Bitmap, maxDimension: Int): Bitmap {
        val (w, h) = scaledDimensions(bitmap.width, bitmap.height, maxDimension)
        if (w == bitmap.width && h == bitmap.height) return bitmap
        return Bitmap.createScaledBitmap(bitmap, w, h, true)
    }

    companion object {
        const val MAX_BYTES = 15L * 1024L * 1024L
        const val MAX_PIXELS = 50_000_000L
        const val MAX_DIMENSION = 2048
        const val THUMB_DIMENSION = 480
        const val MAX_PHOTOS = 500
        const val MAX_PICK = 9
        private const val INDEX = "index.json"
        val ALLOWED_MIME = setOf("image/jpeg", "image/png", "image/webp", "image/gif")

        private val ID_RE = Regex(
            "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        )

        fun isValidId(id: String): Boolean = ID_RE.matches(id)

        /**
         * Directory key for one identity space. Offline records keep the
         * device-wide space (mirrors the SharedPreferences rule in
         * HybridActivity); every other space is keyed by a digest so raw
         * user/space ids never appear in file paths.
         */
        fun spaceKey(source: String, userId: String, spaceId: String): String {
            if (source == "local_offline") return "local_offline"
            val digest = MessageDigest.getInstance("SHA-256")
                .digest("$userId:$spaceId".toByteArray(Charsets.UTF_8))
            return digest.joinToString("") { "%02x".format(it) }.take(32)
        }

        fun scaledDimensions(width: Int, height: Int, maxDimension: Int): Pair<Int, Int> {
            val longest = max(width, height)
            if (longest <= maxDimension || longest <= 0) return width to height
            val ratio = maxDimension.toDouble() / longest.toDouble()
            return max(1, (width * ratio).roundToInt()) to max(1, (height * ratio).roundToInt())
        }
    }
}

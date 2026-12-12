package com.lumivance.app.data

import android.content.ContentResolver
import android.content.ContentValues
import android.database.sqlite.SQLiteDatabase
import androidx.exifinterface.media.ExifInterface
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest
import java.time.Instant

/** The authenticated host chooses the directory. No bridge input selects an owner or file. */
class TravelAtlasStore(root: File, private val owner: String, private val space: String) {
    private val album = LocalAlbumStore(File(root, "media"))
    private val db = SQLiteDatabase.openOrCreateDatabase(File(root, "records.db"), null)

    init {
        db.execSQL("CREATE TABLE IF NOT EXISTS footprints(id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, saved INTEGER NOT NULL, record TEXT NOT NULL)")
        // Repair interrupted imports and deletes. All store operations run on one host executor.
        val referenced = db.rawQuery("SELECT id FROM footprints", null).use { c -> buildSet { while(c.moveToNext()) add(c.getString(0)) } }
        album.list().filterNot { it.id in referenced }.forEach { album.delete(it.id) }
    }

    fun prepare(resolver: ContentResolver, uri: Uri): JSONObject {
        require(uri.scheme == ContentResolver.SCHEME_CONTENT)
        val bytes = resolver.openInputStream(uri)?.use { stream ->
            val output = ByteArrayOutputStream()
            val buf = ByteArray(32768)
            while (true) {
                val n = stream.read(buf)
                if (n < 0) break
                require(output.size() + n <= LocalAlbumStore.MAX_BYTES)
                output.write(buf, 0, n)
            }
            output.toByteArray()
        } ?: error("unreadable")
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
        db.rawQuery("SELECT saved,record FROM footprints WHERE digest=?", arrayOf(digest)).use { c ->
            if (c.moveToFirst()) return if (c.getInt(0)==0) JSONObject(c.getString(1)) else JSONObject().put("duplicate",true)
        }
        val exif = runCatching { ExifInterface(bytes.inputStream()) }.getOrNull()
        val coords = exif?.latLong ?: doubleArrayOf(Double.NaN, Double.NaN)
        // Some providers zero the rational values but retain the GPS tags after redaction.
        val gps = coords[0] in -90.0..90.0 && coords[1] in -180.0..180.0 &&
            (coords[0] != 0.0 || coords[1] != 0.0)
        val photo = (album.importBytes(bytes, "旅行照片") as? LocalAlbumStore.ImportResult.Ok)?.photo ?: error("decode")
        try {
            val date = exif?.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL)?.take(10)?.replace(':','-')
            val record = JSONObject().put("footprintId",photo.id).put("mediaId",photo.id)
                .put("ownerId",owner).put("spaceId",space).put("title","旅行照片")
                .put("createdAt",Instant.now().toString()).put("capturedAt",date ?: JSONObject.NULL)
                .put("latitude",if(gps) coords[0].toDouble() else JSONObject.NULL)
                .put("longitude",if(gps) coords[1].toDouble() else JSONObject.NULL)
                .put("locationSource",if(gps) "exif" else "pending")
                .put("orientation",exif?.getAttributeInt(ExifInterface.TAG_ORIENTATION,1) ?: 1)
            db.insertOrThrow("footprints",null,ContentValues().apply {
                put("id",photo.id); put("digest",digest); put("saved",0); put("record",record.toString())
            })
            return record
        } catch (e: Exception) { album.delete(photo.id); throw e }
    }

    fun list(saved: Boolean): JSONArray = db.rawQuery("SELECT record FROM footprints WHERE saved=? ORDER BY rowid DESC",arrayOf(if(saved) "1" else "0")).use { c ->
        JSONArray().apply { while(c.moveToNext()) put(JSONObject(c.getString(0))) }
    }

    fun save(j: JSONObject) {
        val id=j.getString("id")
        val row=db.rawQuery("SELECT record FROM footprints WHERE id=?",arrayOf(id)).use { c -> require(c.moveToFirst()); JSONObject(c.getString(0)) }
        val lat=j.optDouble("latitude")
        val lng=j.optDouble("longitude")
        val pending=j.isNull("latitude") && j.isNull("longitude")
        require(pending || (lat in -90.0..90.0 && lng in -180.0..180.0))
        val source=when {
            pending -> "pending"
            row.optString("locationSource")=="exif" && row.optDouble("latitude")==lat && row.optDouble("longitude")==lng -> "exif"
            else -> "manual"
        }
        val date=j.optString("capturedAt").take(10)
        if(date.isNotEmpty()) java.time.LocalDate.parse(date)
        row.put("title",j.optString("title").take(120).ifBlank { "旅行照片" }).put("capturedAt",date.ifEmpty { null } ?: JSONObject.NULL)
            .put("latitude",if(pending) JSONObject.NULL else lat).put("longitude",if(pending) JSONObject.NULL else lng)
            .put("placeId",if(pending) JSONObject.NULL else j.optString("placeId").take(96).ifBlank { "$lat,$lng" })
            .put("regionId",if(pending) JSONObject.NULL else j.optString("regionId").take(24))
            .put("locationSource",source).put("locationPrecision",if(pending) "unknown" else if(source=="exif") "photo_gps" else "user_marked")
            .put("mapDataVersion","world-atlas-2.0.2/ne-4.1.0-50m")
            .put("confirmedAt",Instant.now().toString())
        require(db.update("footprints",ContentValues().apply { put("saved",1); put("record",row.toString()) },"id=?",arrayOf(id))==1)
    }

    fun remove(id: String) { require(db.delete("footprints","id=?",arrayOf(id))==1); album.delete(id) }
    fun media(id: String, kind: String) = album.fileFor(id, kind)
    fun close() = db.close()
}

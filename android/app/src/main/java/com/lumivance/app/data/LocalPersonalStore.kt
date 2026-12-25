package com.lumivance.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

class LocalPersonalStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.personal", Context.MODE_PRIVATE)

    data class Diary(val id: String, val title: String, val body: String, val createdAt: Long? = null)
    data class AlbumMeta(val id: String, val localUriHint: String, val caption: String?)
    data class Interest(val id: String, val name: String)

    fun listDiaries(): List<Diary> {
        val arr = JSONArray(prefs.getString(KEY_DIARIES, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Diary(o.getString("id"), o.getString("title"), o.getString("body"), o.optLong("createdAt").takeIf { it > 0L })
        }
    }

    fun addDiary(title: String, body: String): Diary {
        val row = Diary(UUID.randomUUID().toString(), title.trim(), body.trim(), System.currentTimeMillis())
        saveDiaries(listOf(row) + listDiaries())
        return row
    }

    fun updateDiary(id: String, title: String, body: String): Diary? {
        val items = listDiaries()
        val idx = items.indexOfFirst { it.id == id }
        if (idx < 0) return null
        val updated = items[idx].copy(title = title.trim(), body = body.trim())
        saveDiaries(items.toMutableList().also { it[idx] = updated })
        return updated
    }

    fun deleteDiary(id: String): Boolean {
        val items = listDiaries()
        val kept = items.filterNot { it.id == id }
        if (kept.size == items.size) return false
        saveDiaries(kept)
        return true
    }

    fun listAlbum(): List<AlbumMeta> {
        val arr = JSONArray(prefs.getString(KEY_ALBUM, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            AlbumMeta(
                o.getString("id"),
                o.getString("localUriHint"),
                o.optString("caption").ifBlank { null },
            )
        }
    }

    fun addAlbumMeta(localUriHint: String, caption: String? = null): AlbumMeta {
        val row = AlbumMeta(UUID.randomUUID().toString(), localUriHint.trim(), caption)
        saveAlbum(listOf(row) + listAlbum())
        return row
    }

    fun deleteAlbum(id: String) = saveAlbum(listAlbum().filterNot { it.id == id })

    fun listInterests(): List<Interest> {
        val arr = JSONArray(prefs.getString(KEY_INTERESTS, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Interest(o.getString("id"), o.getString("name"))
        }
    }

    fun addInterest(name: String): Interest {
        val trimmed = name.trim()
        listInterests().firstOrNull { it.name.equals(trimmed, true) }?.let { return it }
        val row = Interest(UUID.randomUUID().toString(), trimmed)
        saveInterests(listOf(row) + listInterests())
        return row
    }

    fun deleteInterest(id: String) = saveInterests(listInterests().filterNot { it.id == id })

    private fun saveDiaries(items: List<Diary>) {
        val arr = JSONArray()
        items.forEach {
            arr.put(JSONObject().put("id", it.id).put("title", it.title).put("body", it.body).put("createdAt", it.createdAt))
        }
        prefs.edit().putString(KEY_DIARIES, arr.toString()).apply()
    }

    private fun saveAlbum(items: List<AlbumMeta>) {
        val arr = JSONArray()
        items.forEach {
            arr.put(
                JSONObject()
                    .put("id", it.id)
                    .put("localUriHint", it.localUriHint)
                    .put("caption", it.caption),
            )
        }
        prefs.edit().putString(KEY_ALBUM, arr.toString()).apply()
    }

    private fun saveInterests(items: List<Interest>) {
        val arr = JSONArray()
        items.forEach {
            arr.put(JSONObject().put("id", it.id).put("name", it.name))
        }
        prefs.edit().putString(KEY_INTERESTS, arr.toString()).apply()
    }

    companion object {
        private const val KEY_DIARIES = "diaries"
        private const val KEY_ALBUM = "album"
        private const val KEY_INTERESTS = "interests"
    }
}

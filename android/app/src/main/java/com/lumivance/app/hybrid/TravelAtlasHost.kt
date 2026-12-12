package com.lumivance.app.hybrid

import android.content.Context
import android.net.Uri
import android.webkit.WebResourceResponse
import com.lumivance.app.data.TravelAtlasStore
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors

class TravelAtlasHost(
    private val context: Context, source: String, owner: String, space: String,
    private val memory: com.lumivance.app.data.LocalMemoryStore,
    private val authorized: () -> Boolean, private val pick: (Boolean) -> Unit,
    private val event: (JSONObject) -> Unit,
) : WebViewAssetLoader.PathHandler {
    private val worker = Executors.newSingleThreadExecutor()
    private val scope = MessageDigest.getInstance("SHA-256").digest(org.json.JSONArray(listOf(source,owner,space)).toString().toByteArray())
        .joinToString("") { "%02x".format(it) }
    private val records = lazy { TravelAtlasStore(File(context.filesDir,"atlas/$scope"),owner,space) }
    private val prefs = context.getSharedPreferences("atlas.$scope",Context.MODE_PRIVATE)
    fun pinned() = authorized() && prefs.getBoolean("pin", false)
    private val ok get() = JSONObject().put("ok",true)

    fun request(j: JSONObject, reply: (String)->Unit) {
        worker.execute {
            val result = runCatching {
                check(authorized())
                when(j.getString("action")) {
                    "list" -> ok.put("rows",records.value.list(true)).put("drafts",records.value.list(false))
                        .put("pinned",prefs.getBoolean("pin",false)).put("quality",prefs.getString("quality","Balanced"))
                    "pick", "pickFile" -> { pick(j.getString("action")=="pickFile"); ok }
                    "save" -> { records.value.save(j); ok }
                    "memory" -> {
                        val id=j.getString("id")
                        val rows=records.value.list(true)
                        val row=(0 until rows.length()).map { rows.getJSONObject(it) }.first { it.getString("footprintId")==id }
                        val purpose="travel-atlas:$scope:$id"
                        if(!memory.isEnabled()) ok.put("ok",false).put("code","memory_disabled")
                        else {
                            if(memory.list().none { it.purpose==purpose }) checkNotNull(memory.create(row.getString("title"),purpose))
                            ok
                        }
                    }
                    "delete" -> { records.value.remove(j.getString("id")); ok }
                    "pin" -> { check(prefs.edit().putBoolean("pin",j.getBoolean("value")).commit()); ok }
                    "quality" -> { val q=j.getString("value"); require(q in setOf("Ultra","High","Balanced","Eco","Static")); check(prefs.edit().putString("quality",q).commit()); ok }
                    else -> error("action")
                }
            }.getOrElse { JSONObject().put("ok",false).put("code","atlas_request_failed") }
            reply(if(authorized()) result.toString() else """{"ok":false,"code":"locked"}""")
        }
    }

    fun picked(uris: List<Uri>) {
        worker.execute {
            var duplicates=0
            var failed=0
            for(uri in uris.take(9)) {
                if(!authorized()) return@execute
                try { if(records.value.prepare(context.contentResolver,uri).optBoolean("duplicate")) duplicates++ }
                catch(e: Exception) { failed++ }
            }
            if(authorized()) event(ok.put("type","travelAtlas").put("failed",failed).put("duplicates",duplicates).put("cancelled",uris.isEmpty()))
        }
    }

    override fun handle(path: String): WebResourceResponse? {
        val parts=path.trim('/').split('/')
        if(!authorized() || parts.size!=2 || !records.isInitialized()) return null
        val f=records.value.media(parts[0],parts[1]) ?: return null
        return runCatching { WebResourceResponse("image/jpeg",null,200,"OK",mapOf("Cache-Control" to "no-store"),f.inputStream()) }.getOrNull()
    }
    fun close() { worker.execute { if(records.isInitialized()) records.value.close() }; worker.shutdown() }
}

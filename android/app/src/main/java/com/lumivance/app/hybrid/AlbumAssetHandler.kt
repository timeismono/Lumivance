package com.lumivance.app.hybrid

import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import com.lumivance.app.data.LocalAlbumStore
import java.io.FileInputStream

/**
 * Serves album photos to the trusted Web UI under
 * https://appassets.androidplatform.net/album/<uuid>/<thumb|full>.jpg
 *
 * Only photos in the *current* identity space's index resolve; anything else
 * (unknown id, another space's id, traversal attempts) returns null and the
 * WebView gets a 404. Originals are never exposed as file:// or content://
 * URIs and no base64 is embedded in projection JSON.
 */
class AlbumAssetHandler(private val store: LocalAlbumStore) : WebViewAssetLoader.PathHandler {
    override fun handle(path: String): WebResourceResponse? {
        // Tolerate both remainder-only and full-path handler invocations.
        val parts = path.trim('/').removePrefix("album/").split('/')
        if (parts.size != 2) return null
        val id = parts[0]
        val kind = parts[1].removeSuffix(".jpg")
        if (parts[1] != "$kind.jpg") return null
        val file = store.fileFor(id, kind) ?: return null
        return WebResourceResponse(
            "image/jpeg",
            null,
            200,
            "OK",
            mapOf("Cache-Control" to "private, max-age=86400"),
            FileInputStream(file),
        )
    }
}

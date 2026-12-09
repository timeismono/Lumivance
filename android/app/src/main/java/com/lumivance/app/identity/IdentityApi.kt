package com.lumivance.app.identity

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

/**
 * Real identity HTTP client for existing server routes only.
 * Does not invent OTP / upgrade endpoints.
 */
class IdentityApi(
    private val baseUrl: String,
) {
    data class GuestBundle(
        val userId: String,
        val spaceId: String,
        val sessionToken: String,
        val expiresAt: String,
        val kind: String,
    )

    fun createGuest(): GuestBundle {
        val json = request("POST", "/v1/identity/guest", bearer = null, body = null)
        return GuestBundle(
            userId = json.getString("userId"),
            spaceId = json.getString("spaceId"),
            sessionToken = json.getString("sessionToken"),
            expiresAt = json.getString("expiresAt"),
            kind = json.optString("kind", "guest"),
        )
    }

    fun me(bearerToken: String): JSONObject =
        request("GET", "/v1/identity/me", bearer = bearerToken, body = null)

    fun logout(bearerToken: String): JSONObject =
        request("POST", "/v1/identity/logout", bearer = bearerToken, body = null)

    /** Offline-safe local guest ids when API unreachable (no cloud claims). */
    fun localOfflineGuest(): GuestBundle {
        val id = UUID.randomUUID().toString()
        val space = UUID.randomUUID().toString()
        return GuestBundle(
            userId = id,
            spaceId = space,
            sessionToken = "local.$id",
            expiresAt = "local",
            kind = "guest",
        )
    }

    private fun request(
        method: String,
        path: String,
        bearer: String?,
        body: JSONObject?,
    ): JSONObject {
        val url = URL(baseUrl.trimEnd('/') + path)
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 8_000
            readTimeout = 12_000
            if (bearer != null) setRequestProperty("Authorization", "Bearer $bearer")
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
        }
        if (body != null) {
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
        conn.disconnect()
        if (code !in 200..299) {
            throw IllegalStateException("HTTP $code $text")
        }
        return if (text.isBlank()) JSONObject() else JSONObject(text)
    }
}

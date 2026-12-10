package com.lumivance.app.data

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Authenticated server client for Agent / Studio / Gateway / Automation / Modules.
 * Never returns bearer tokens to Web callers.
 */
class ServerApi(
    private val baseUrl: String,
    private val bearerToken: String,
) {
    fun get(path: String): JSONObject = request("GET", path, null)

    fun post(path: String, body: JSONObject = JSONObject()): JSONObject =
        request("POST", path, body)

    fun put(path: String, body: JSONObject = JSONObject()): JSONObject =
        request("PUT", path, body)

    fun patch(path: String, body: JSONObject): JSONObject = request("PATCH", path, body)

    fun delete(path: String): JSONObject = request("DELETE", path, null)

    private fun request(method: String, path: String, body: JSONObject?): JSONObject {
        val url = URL(baseUrl.trimEnd('/') + path)
        val conn = ServiceConnection.open(url).apply {
            requestMethod = method
            connectTimeout = 15_000
            readTimeout = 120_000
            setRequestProperty("Authorization", "Bearer $bearerToken")
            setRequestProperty("Accept", "application/json")
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
        conn.disconnect()
        if (code !in 200..299) {
            val err = runCatching { JSONObject(text) }.getOrElse {
                JSONObject().put("raw", text.take(500))
            }
            throw IllegalStateException("HTTP $code ${err.optString("code", err.optString("message", text.take(200)))}")
        }
        return if (text.isBlank()) JSONObject() else JSONObject(text)
    }
}

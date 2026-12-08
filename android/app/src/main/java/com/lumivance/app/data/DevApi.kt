package com.lumivance.app.data

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Minimal debug API client for P07 wiring.
 * Base URL must be injected per build variant; never hardcode production.
 */
class DevApi(
    private val baseUrl: String,
) {
    fun health(requestId: String = "android-health"): JSONObject {
        return get("/health", requestId)
    }

    fun echo(requestId: String = "android-echo"): JSONObject {
        return get("/v1/dev/echo", requestId)
    }

    fun createRecord(note: String, requestId: String = "android-record"): JSONObject {
        val url = URL(baseUrl.trimEnd('/') + "/v1/dev/records")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 8_000
            readTimeout = 8_000
            doOutput = true
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("x-request-id", requestId)
        }
        conn.outputStream.use { os ->
            os.write(JSONObject().put("note", note).toString().toByteArray(Charsets.UTF_8))
        }
        val body = conn.inputStream.bufferedReader().use { it.readText() }
        conn.disconnect()
        return JSONObject(body)
    }

    private fun get(path: String, requestId: String): JSONObject {
        val url = URL(baseUrl.trimEnd('/') + path)
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 8_000
            readTimeout = 8_000
            setRequestProperty("x-request-id", requestId)
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val body = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
        conn.disconnect()
        if (code !in 200..299) {
            throw IllegalStateException("HTTP $code $body")
        }
        return JSONObject(body)
    }
}

object DebugServerConfig {
    /** Emulator loopback to host machine. Replace for physical devices. */
    const val EMULATOR_BASE_URL = "http://10.0.2.2:3000"
}

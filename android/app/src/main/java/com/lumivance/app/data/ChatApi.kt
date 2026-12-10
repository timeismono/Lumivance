package com.lumivance.app.data

import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

class ChatApi(
    private val baseUrl: String,
    private val bearerToken: String,
) {
    fun createSession(title: String = "新对话"): JSONObject {
        return post("/v1/chat/sessions", JSONObject().put("title", title))
    }

    fun send(sessionId: String, content: String): JSONObject {
        return post(
            "/v1/chat/sessions/$sessionId/messages",
            JSONObject().put("content", content),
        )
    }

    fun listSessions(): JSONArray {
        val obj = get("/v1/chat/sessions")
        return obj.optJSONArray("items") ?: JSONArray()
    }

    fun getSession(sessionId: String): JSONObject {
        return get("/v1/chat/sessions/$sessionId")
    }

    fun renameSession(sessionId: String, title: String): JSONObject {
        return patch(
            "/v1/chat/sessions/$sessionId",
            JSONObject().put("title", title),
        )
    }

    fun cancelRequest(requestId: String): JSONObject {
        return post("/v1/chat/requests/$requestId/cancel", JSONObject())
    }

    /**
     * Read SSE from POST …/messages/stream.
     * Invokes [onEvent] for each `event:` / `data:` pair.
     * Returns when the stream ends. Throws on HTTP / parse hard failures.
     */
    fun streamSend(
        sessionId: String,
        content: String,
        onEvent: (event: String, data: JSONObject) -> Unit,
        requestId: String? = null,
        cancelled: AtomicBoolean? = null,
        connectionHolder: AtomicReference<HttpURLConnection?>? = null,
    ) {
        val body = JSONObject().put("content", content)
        if (!requestId.isNullOrBlank()) body.put("requestId", requestId)
        val conn = open("/v1/chat/sessions/$sessionId/messages/stream", "POST")
        connectionHolder?.set(conn)
        try {
            conn.doOutput = true
            conn.setRequestProperty("Content-Type", "application/json")
            conn.setRequestProperty("Accept", "text/event-stream")
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }

            val code = conn.responseCode
            if (code !in 200..299) {
                val err = (if (code >= 400) conn.errorStream else conn.inputStream)
                    ?.bufferedReader()?.use { it.readText() }
                    .orEmpty()
                throw IllegalStateException("HTTP $code $err")
            }

            val reader = BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8))
            var eventName = "message"
            val dataBuf = StringBuilder()
            while (true) {
                if (cancelled?.get() == true) {
                    runCatching { conn.disconnect() }
                    break
                }
                val line = reader.readLine() ?: break
                when {
                    line.startsWith("event:") -> {
                        eventName = line.substringAfter("event:").trim().ifBlank { "message" }
                    }
                    line.startsWith("data:") -> {
                        val piece = line.substringAfter("data:").trimStart()
                        if (dataBuf.isNotEmpty()) dataBuf.append('\n')
                        dataBuf.append(piece)
                    }
                    line.isEmpty() -> {
                        if (dataBuf.isNotEmpty()) {
                            val raw = dataBuf.toString()
                            dataBuf.clear()
                            val data = runCatching { JSONObject(raw) }.getOrElse {
                                JSONObject().put("raw", raw)
                            }
                            onEvent(eventName, data)
                            eventName = "message"
                        }
                    }
                    line.startsWith(":") -> {
                        // SSE comment / keepalive
                    }
                }
            }
            if (dataBuf.isNotEmpty() && cancelled?.get() != true) {
                val raw = dataBuf.toString()
                val data = runCatching { JSONObject(raw) }.getOrElse {
                    JSONObject().put("raw", raw)
                }
                onEvent(eventName, data)
            }
        } finally {
            connectionHolder?.compareAndSet(conn, null)
            runCatching { conn.disconnect() }
        }
    }

    /** Model Center proxy helpers — never expose secrets; server returns hasApiKey only. */
    fun modelCenterGet(path: String): JSONObject = get(path)

    fun modelCenterPost(path: String, body: JSONObject = JSONObject()): JSONObject =
        post(path, body)

    private fun get(path: String): JSONObject {
        val conn = open(path, "GET")
        return read(conn)
    }

    private fun post(path: String, body: JSONObject): JSONObject {
        val conn = open(path, "POST")
        conn.doOutput = true
        conn.setRequestProperty("Content-Type", "application/json")
        conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        return read(conn)
    }

    private fun patch(path: String, body: JSONObject): JSONObject {
        val conn = open(path, "PATCH")
        conn.doOutput = true
        conn.setRequestProperty("Content-Type", "application/json")
        conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        return read(conn)
    }

    private fun open(path: String, method: String): HttpURLConnection {
        val url = URL(baseUrl.trimEnd('/') + path)
        return (url.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 15_000
            readTimeout = 120_000
            setRequestProperty("Authorization", "Bearer $bearerToken")
        }
    }

    private fun read(conn: HttpURLConnection): JSONObject {
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
        conn.disconnect()
        if (code !in 200..299) throw IllegalStateException("HTTP $code $text")
        return if (text.isBlank()) JSONObject() else JSONObject(text)
    }
}

package com.lumivance.app.data

import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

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
        return JSONObject(text)
    }
}

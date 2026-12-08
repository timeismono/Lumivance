package com.lumivance.app.data

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class UiSchemaApi(
    private val baseUrl: String,
    private val bearerToken: String,
) {
    fun catalog(): JSONObject = get("/v1/ui/catalog")

    fun weekendBudgetFixture(): JSONObject = get("/v1/ui/fixtures/weekend-budget")

    fun validate(plan: JSONObject): JSONObject = post("/v1/ui/validate", plan)

    fun executeAction(
        capabilityId: String,
        params: JSONObject,
        approvalToken: String? = null,
    ): JSONObject {
        val body = JSONObject()
            .put("capabilityId", capabilityId)
            .put("params", params)
        if (approvalToken != null) body.put("approvalToken", approvalToken)
        return post("/v1/ui/actions/execute", body)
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
            readTimeout = 60_000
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

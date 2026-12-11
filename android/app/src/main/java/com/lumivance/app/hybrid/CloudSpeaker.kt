package com.lumivance.app.hybrid

import com.lumivance.app.data.ServiceConnection
import org.json.JSONObject
import java.net.URL
import java.util.Base64

/**
 * Requests speech synthesis from the owner's Lumivance server
 * (POST /v1/ai/voice/synthesize) for phones without a system TTS engine.
 * The server synthesizes on the owner's PC in memory; audio is played
 * once and discarded. Blocking — call from a background thread.
 */
object CloudSpeaker {
    data class Result(val audio: ByteArray?, val errorMessage: String?)

    fun synthesize(accessToken: String, text: String): Result {
        return try {
            val payload = JSONObject().put("text", text).toString()
                .toByteArray(Charsets.UTF_8)
            val conn = ServiceConnection.open(
                URL(ServiceConnection.baseUrl + "/v1/ai/voice/synthesize"),
            ).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 120_000
                doOutput = true
                setRequestProperty("Authorization", "Bearer $accessToken")
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setFixedLengthStreamingMode(payload.size)
            }
            conn.outputStream.use { it.write(payload) }
            val status = conn.responseCode
            val body = (if (status in 200..299) conn.inputStream else conn.errorStream)
                ?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()
            if (status in 200..299) {
                val encoded = json?.optString("audioBase64").orEmpty()
                val audio = runCatching { Base64.getDecoder().decode(encoded) }.getOrNull()
                if (audio != null && audio.isNotEmpty()) Result(audio, null)
                else Result(null, "语音合成结果为空，请重试")
            } else {
                val message = json?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: json?.optJSONObject("message")?.optString("message")
                    ?: "语音合成失败（$status），请检查服务端是否在运行"
                Result(null, message)
            }
        } catch (e: Exception) {
            Result(null, "无法连接服务端合成语音（${e.message ?: "网络错误"}）。请确认电脑服务端已启动、手机已 adb reverse。")
        }
    }
}

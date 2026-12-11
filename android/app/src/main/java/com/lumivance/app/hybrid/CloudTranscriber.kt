package com.lumivance.app.hybrid

import com.lumivance.app.data.ServiceConnection
import org.json.JSONObject
import java.net.URL
import java.util.UUID

/**
 * Uploads one short m4a recording to the owner's Lumivance server for cloud
 * transcription (POST /v1/ai/voice/transcribe). The gateway API key never
 * reaches the phone; the server forwards in memory and discards the audio.
 * Blocking — call from a background thread.
 */
object CloudTranscriber {
    data class Result(val text: String?, val errorMessage: String?)

    fun transcribe(
        accessToken: String,
        audio: ByteArray,
        durationMs: Long,
    ): Result {
        val boundary = "----lumi" + UUID.randomUUID().toString().replace("-", "")
        val head = (
            "--$boundary\r\n" +
                "Content-Disposition: form-data; name=\"file\"; filename=\"voice.m4a\"\r\n" +
                "Content-Type: audio/mp4\r\n\r\n"
            ).toByteArray(Charsets.UTF_8)
        val tail = "\r\n--$boundary--\r\n".toByteArray(Charsets.UTF_8)
        return try {
            val conn = ServiceConnection.open(
                URL(ServiceConnection.baseUrl + "/v1/ai/voice/transcribe"),
            ).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 75_000
                doOutput = true
                setRequestProperty("Authorization", "Bearer $accessToken")
                setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
                setRequestProperty("X-Audio-Duration-Ms", durationMs.toString())
                setFixedLengthStreamingMode(head.size + audio.size + tail.size)
            }
            conn.outputStream.use { out ->
                out.write(head)
                out.write(audio)
                out.write(tail)
            }
            val status = conn.responseCode
            val stream = if (status in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()
            if (status in 200..299) {
                val text = json?.optString("text")?.trim().orEmpty()
                if (text.isNotEmpty()) Result(text, null)
                else Result(null, "没有识别到内容，请靠近麦克风再说一次")
            } else {
                val message = json?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: json?.optJSONObject("message")?.optString("message")
                    ?: "语音转写失败（$status），请检查服务端是否在运行"
                Result(null, message)
            }
        } catch (e: Exception) {
            Result(null, "无法连接服务端转写（${e.message ?: "网络错误"}）。请确认电脑服务端已启动、手机已 adb reverse。")
        }
    }
}

package com.lumivance.app.hybrid

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.sqrt

/**
 * Internal-only audio diagnostics (U04.1).
 * Never persists raw PCM. Never returns tokens or private user data.
 */
class AudioDiagnosticController(
    private val appContext: Context,
    private val onUpdate: (JSONObject) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())
    private val recording = AtomicBoolean(false)
    private var audioRecord: AudioRecord? = null
    private var recordThread: Thread? = null
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var sampleRate = 16000
    private var channelCount = 1
    private var lastRms = 0.0
    private var pcmValid = false
    private var frames = 0
    private var lastError: String? = null
    private var asrPartial = ""
    private var asrFinal = ""
    private var asrStatus = "idle"
    private var ttsStatus = "idle"
    private var captureStatus = "idle"
    private var focusStatus = "none"

    fun snapshot(): JSONObject = report("query")

    fun handle(action: String, text: String? = null): JSONObject {
        return when (action) {
            "query", "snapshot" -> snapshot()
            "startCapture" -> startCapture()
            "stopCapture" -> stopCapture()
            "startAsr" -> startAsr()
            "stopAsr" -> stopAsr()
            "speak" -> speak(text?.ifBlank { "这是一段中文语音合成测试。" } ?: "这是一段中文语音合成测试。")
            "stopTts" -> stopTts()
            "release" -> {
                release()
                snapshot()
            }
            else -> JSONObject().put("type", "error").put("code", "audio_diag_action_invalid")
        }
    }

    private fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(
            appContext,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED

    private fun startCapture(): JSONObject {
        if (!hasMicPermission()) {
            lastError = "RECORD_AUDIO not granted"
            captureStatus = "permission_denied"
            return report("permission_denied")
        }
        stopCaptureInternal()
        val rates = intArrayOf(16000, 44100, 48000, 22050)
        var created: AudioRecord? = null
        var usedRate = 16000
        for (rate in rates) {
            val min = AudioRecord.getMinBufferSize(
                rate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
            )
            if (min <= 0) continue
            val rec = AudioRecord(
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                rate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                min * 2,
            )
            if (rec.state == AudioRecord.STATE_INITIALIZED) {
                created = rec
                usedRate = rate
                break
            }
            rec.release()
        }
        if (created == null) {
            lastError = "AudioRecord init failed for common sample rates"
            captureStatus = "init_failed"
            return report("init_failed")
        }
        audioRecord = created
        sampleRate = usedRate
        channelCount = 1
        frames = 0
        pcmValid = false
        lastRms = 0.0
        recording.set(true)
        captureStatus = "recording"
        requestFocus()
        created.startRecording()
        recordThread = Thread({
            val buf = ShortArray(1024)
            while (recording.get()) {
                val n = try {
                    audioRecord?.read(buf, 0, buf.size) ?: -1
                } catch (e: Exception) {
                    lastError = e.message
                    -1
                }
                if (n > 0) {
                    frames += 1
                    var sum = 0.0
                    var peak = 0
                    for (i in 0 until n) {
                        val v = buf[i].toInt()
                        sum += (v * v).toDouble()
                        val a = kotlin.math.abs(v)
                        if (a > peak) peak = a
                    }
                    val rms = sqrt(sum / n) / 32768.0
                    // Smooth
                    lastRms = lastRms * 0.7 + rms * 0.3
                    if (peak > 80 || rms > 0.01) pcmValid = true
                    if (frames % 4 == 0) {
                        main.post { onUpdate(report("rms")) }
                    }
                } else if (n < 0) {
                    lastError = "AudioRecord read error=$n"
                    captureStatus = "read_error"
                    recording.set(false)
                    main.post { onUpdate(report("read_error")) }
                    break
                }
            }
        }, "lumi-audio-diag").also { it.isDaemon = true; it.start() }
        return report("capture_started")
    }

    private fun stopCapture(): JSONObject {
        stopCaptureInternal()
        captureStatus = "stopped"
        abandonFocus()
        return report("capture_stopped")
    }

    private fun stopCaptureInternal() {
        recording.set(false)
        runCatching { recordThread?.join(400) }
        recordThread = null
        runCatching {
            audioRecord?.stop()
            audioRecord?.release()
        }
        audioRecord = null
    }

    private fun startAsr(): JSONObject {
        if (!hasMicPermission()) {
            lastError = "RECORD_AUDIO not granted"
            asrStatus = "permission_denied"
            return report("asr_permission")
        }
        val available = SpeechRecognizer.isRecognitionAvailable(appContext)
        if (!available) {
            asrStatus = "unavailable"
            lastError = "SpeechRecognizer.isRecognitionAvailable=false (no recognition service)"
            return report("asr_unavailable")
        }
        stopAsrInternal()
        asrPartial = ""
        asrFinal = ""
        asrStatus = "starting"
        recognizer = SpeechRecognizer.createSpeechRecognizer(appContext).also { sr ->
            sr.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    asrStatus = "ready"
                    onUpdate(report("asr_ready"))
                }
                override fun onBeginningOfSpeech() {
                    asrStatus = "listening"
                    onUpdate(report("asr_begin"))
                }
                override fun onRmsChanged(rmsdB: Float) {
                    val n = ((rmsdB + 2f) / 14f).coerceIn(0f, 1f).toDouble()
                    lastRms = lastRms * 0.65 + n * 0.35
                    onUpdate(report("asr_rms"))
                }
                override fun onBufferReceived(buffer: ByteArray?) = Unit
                override fun onEndOfSpeech() {
                    asrStatus = "ending"
                    onUpdate(report("asr_end"))
                }
                override fun onError(error: Int) {
                    asrStatus = "error_$error"
                    lastError = "ASR error $error"
                    onUpdate(report("asr_error"))
                }
                override fun onResults(results: Bundle?) {
                    asrFinal = results
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                        .orEmpty()
                    asrStatus = "final"
                    onUpdate(report("asr_final"))
                }
                override fun onPartialResults(partialResults: Bundle?) {
                    asrPartial = partialResults
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                        .orEmpty()
                    asrStatus = "partial"
                    onUpdate(report("asr_partial"))
                }
                override fun onEvent(eventType: Int, params: Bundle?) = Unit
            })
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.SIMPLIFIED_CHINESE.toLanguageTag())
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
                putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, appContext.packageName)
            }
            runCatching { sr.startListening(intent) }
                .onFailure {
                    asrStatus = "start_failed"
                    lastError = it.message
                }
        }
        return report("asr_started")
    }

    private fun stopAsr(): JSONObject {
        stopAsrInternal()
        asrStatus = "stopped"
        return report("asr_stopped")
    }

    private fun stopAsrInternal() {
        runCatching {
            recognizer?.stopListening()
            recognizer?.cancel()
            recognizer?.destroy()
        }
        recognizer = null
    }

    private fun speak(text: String): JSONObject {
        ensureTts()
        if (!ttsReady || tts == null) {
            ttsStatus = "unavailable"
            lastError = "TextToSpeech engine not ready / missing Chinese voice"
            return report("tts_unavailable")
        }
        ttsStatus = "speaking"
        val id = UUID.randomUUID().toString()
        val code = tts?.speak(text.take(400), TextToSpeech.QUEUE_FLUSH, Bundle(), id)
        if (code == TextToSpeech.ERROR) {
            ttsStatus = "error"
            lastError = "TTS speak returned ERROR"
        }
        return report("tts_speak")
    }

    private fun stopTts(): JSONObject {
        runCatching { tts?.stop() }
        ttsStatus = "stopped"
        return report("tts_stopped")
    }

    private fun ensureTts() {
        if (tts != null) return
        tts = TextToSpeech(appContext) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) {
                val r = tts?.setLanguage(Locale.SIMPLIFIED_CHINESE)
                if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
                    tts?.language = Locale.US
                    lastError = "zh-CN TTS voice missing; fell back or unsupported"
                }
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        ttsStatus = "speaking"
                        onUpdate(report("tts_start"))
                    }
                    override fun onDone(utteranceId: String?) {
                        ttsStatus = "done"
                        onUpdate(report("tts_done"))
                    }
                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        ttsStatus = "error"
                        onUpdate(report("tts_error"))
                    }
                })
            } else {
                lastError = "TextToSpeech init failed status=$status"
                ttsStatus = "init_failed"
            }
            onUpdate(report("tts_init"))
        }
    }

    private fun requestFocus() {
        val am = appContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val r = am.requestAudioFocus(
            { },
            AudioManager.STREAM_MUSIC,
            AudioManager.AUDIOFOCUS_GAIN_TRANSIENT,
        )
        focusStatus = if (r == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) "granted" else "denied:$r"
    }

    private fun abandonFocus() {
        val am = appContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.abandonAudioFocus { }
        focusStatus = "abandoned"
    }

    fun release() {
        stopCaptureInternal()
        stopAsrInternal()
        runCatching { tts?.stop(); tts?.shutdown() }
        tts = null
        ttsReady = false
        abandonFocus()
        captureStatus = "released"
        asrStatus = "released"
        ttsStatus = "released"
    }

    private fun report(reason: String): JSONObject {
        val asrAvail = SpeechRecognizer.isRecognitionAvailable(appContext)
        val engines = JSONArray()
        // Best-effort engine list via intents is not always available; surface availability flags.
        return JSONObject()
            .put("type", "audioDiag")
            .put("reason", reason)
            .put("micPermission", hasMicPermission())
            .put("captureStatus", captureStatus)
            .put("sampleRate", sampleRate)
            .put("channelCount", channelCount)
            .put("pcmValid", pcmValid)
            .put("frames", frames)
            .put("rms", lastRms.coerceIn(0.0, 1.0))
            .put("audioLevel", lastRms.coerceIn(0.0, 1.0))
            .put("asrAvailable", asrAvail)
            .put("asrStatus", asrStatus)
            .put("asrPartial", asrPartial.take(200))
            .put("asrFinal", asrFinal.take(200))
            .put("ttsReady", ttsReady)
            .put("ttsStatus", ttsStatus)
            .put("audioFocus", focusStatus)
            .put("lastError", lastError)
            .put("engines", engines)
            .put("classificationHints", JSONObject()
                .put("A_host_mic", "Check MuMu mic routing + Windows default recording device")
                .put("B_permission", if (hasMicPermission()) "ok" else "RECORD_AUDIO denied")
                .put("C_audiorecord", if (pcmValid) "pcm_energy_seen" else "no_valid_pcm_yet")
                .put("D_speechrecognizer", if (asrAvail) "available" else "unavailable")
                .put("F_tts", if (ttsReady) "ready" else ttsStatus))
    }
}

package com.lumivance.app.hybrid

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.io.File
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Native segmented voice turn-taking (U04).
 * Uses [SpeechRecognizer] + [TextToSpeech] when available.
 * Honest flags: asr/tts true only while those engines are actively used.
 * Emits smoothed [audioLevel] 0..1 from recognizer RMS. Never persists raw audio.
 */
class VoiceSessionController(
    private val appContext: Context,
    private val onState: (JSONObject) -> Unit,
    /**
     * Cloud/local-server transcription fallback when the phone has no system
     * speech-recognition service. Receives m4a bytes + duration; callback
     * gets (transcript, null) or (null, user-readable error). Implemented by
     * the host with the native session token; audio goes only to the
     * owner's own Lumivance server, which transcribes locally.
     */
    private val transcribeAudio: ((ByteArray, Long, (String?, String?) -> Unit) -> Unit)? = null,
    /**
     * Server-side speech synthesis fallback when the phone has no system
     * TTS engine. Receives reply text; callback gets (mp3 bytes, null) or
     * (null, user-readable error). Implemented by the host with the native
     * session token; synthesis runs on the owner's PC, audio is played
     * once from cache and deleted.
     */
    private val synthesizeSpeech: ((String, (ByteArray?, String?) -> Unit) -> Unit)? = null,
) {
    enum class State(val id: String) {
        Idle("idle"),
        Listening("listening"),
        Thinking("thinking"),
        Speaking("speaking"),
        Paused("paused"),
    }

    @Volatile
    private var state: State = State.Idle
    private val main = Handler(Looper.getMainLooper())
    private val sessionActive = AtomicBoolean(false)
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var asrAvailable = false
    private var lastAsrUsed = false
    private var lastTtsUsed = false
    private var smoothedLevel = 0f
    private var levelPumpToken = 0
    private var lastCaption = "点击开始交流（原生 voiceSession）"
    private var pendingSpeak: String? = null
    private var cloudMode = false
    private var recorder: MediaRecorder? = null
    private var recordFile: File? = null
    private var recordStartedAt = 0L
    private var transcribing = false
    private var player: MediaPlayer? = null
    private var playerFile: File? = null
    // Generation guards: stale async callbacks/timers from an earlier turn
    // must never move the state machine of the current turn.
    private var speakSeq = 0
    private var turnSeq = 0
    // System TTS can report init SUCCESS yet stay silent (MuMu / CN phones
    // with an engine but no Chinese voice data): speak() returns SUCCESS,
    // onDone fires almost instantly, nothing is heard, and the server
    // edge-tts fallback never ran. Track actual utterance progress; on
    // silence/failure mark the engine broken for this session and fall
    // back to server synthesis for the same text.
    private var systemTtsBroken = false
    private var ttsDiag = "TTS 未初始化"
    private var currentUtteranceId: String? = null
    private var utteranceText = ""
    private var utteranceSeq = 0
    private var utteranceSentAt = 0L
    private var utteranceStartedAt = 0L
    private var focusRequest: AudioFocusRequest? = null

    /** Fired on the main thread with final ASR transcript (never raw audio). */
    @Volatile
    var onFinalTranscript: ((String) -> Unit)? = null

    fun snapshot(): JSONObject = event(state, "query")

    fun handle(action: String): JSONObject {
        return when (action) {
            "query" -> snapshot()
            "start" -> start()
            "stop" -> stop()
            "pause" -> pause()
            "resume" -> resume()
            "toggle" -> if (state == State.Idle || state == State.Paused) start() else stop()
            "finish" -> finishCloudRecording()
            else -> JSONObject()
                .put("type", "error")
                .put("code", "voice_action_invalid")
        }
    }

    /** Speak assistant reply text when a turn reaches Speaking. */
    fun speak(text: String) {
        val cleaned = cleanSpeechText(text)
        if (cleaned.isEmpty()) return
        main.post {
            pendingSpeak = cleaned
            if (state == State.Thinking || state == State.Speaking || sessionActive.get()) {
                pendingSpeak = null
                beginSpeak(cleaned)
            }
        }
    }

    private fun start(): JSONObject {
        if (!hasMicPermission()) {
            lastAsrUsed = false
            lastTtsUsed = false
            lastCaption = "需要麦克风权限才能开始语音会话"
            setState(State.Idle, "permission_needed")
            return event(State.Idle, "permission_needed")
        }
        ensureEngines()
        sessionActive.set(true)
        smoothedLevel = 0f
        lastAsrUsed = false
        lastTtsUsed = false
        if (!asrAvailable) {
            // No system recognition service (common on CN phones): record
            // m4a and let the owner's server transcribe locally.
            cloudMode = true
            beginCloudRecording("cloud_started")
            return event(state, "cloud_started")
        }
        cloudMode = false
        beginListening("started")
        return event(State.Listening, "started")
    }

    private fun stop(): JSONObject {
        sessionActive.set(false)
        pendingSpeak = null
        speakSeq++
        turnSeq++
        cancelCloudRecording()
        stopCaptureInternal()
        stopTtsInternal()
        smoothedLevel = 0f
        lastAsrUsed = false
        lastTtsUsed = false
        lastCaption = "语音会话已结束"
        setState(State.Idle, "stopped")
        return event(State.Idle, "stopped")
    }

    private fun pause(): JSONObject {
        if (state == State.Idle) return snapshot()
        sessionActive.set(false)
        speakSeq++
        turnSeq++
        cancelCloudRecording()
        stopCaptureInternal()
        stopTtsInternal()
        smoothedLevel = 0f
        lastAsrUsed = false
        lastTtsUsed = false
        lastCaption = "原生会话：已暂停"
        setState(State.Paused, "paused")
        return event(State.Paused, "paused")
    }

    private fun resume(): JSONObject {
        if (state != State.Paused) return snapshot()
        if (!hasMicPermission()) {
            lastCaption = "需要麦克风权限才能继续"
            setState(State.Idle, "permission_needed")
            return event(State.Idle, "permission_needed")
        }
        ensureEngines()
        sessionActive.set(true)
        if (!asrAvailable) {
            cloudMode = true
            beginCloudRecording("cloud_resumed")
            return event(state, "cloud_resumed")
        }
        cloudMode = false
        beginListening("resumed")
        return event(State.Listening, "resumed")
    }

    private fun ensureEngines() {
        asrAvailable = SpeechRecognizer.isRecognitionAvailable(appContext)
        if (asrAvailable && recognizer == null) {
            runCatching {
                recognizer = SpeechRecognizer.createSpeechRecognizer(appContext).also {
                    it.setRecognitionListener(listener)
                }
            }.onFailure {
                asrAvailable = false
                recognizer = null
            }
        }
        if (tts == null) {
            tts = TextToSpeech(appContext) { status ->
                main.post {
                    if (status != TextToSpeech.SUCCESS) {
                        ttsReady = false
                        ttsDiag = "系统TTS初始化失败($status)，将用服务端朗读"
                        Log.w(TAG, ttsDiag)
                        return@post
                    }
                    val engine = runCatching { tts?.defaultEngine }.getOrNull() ?: "未知引擎"
                    // Init SUCCESS is not enough: an engine without Chinese
                    // voice data accepts speak() and silently finishes.
                    val lang = runCatching {
                        tts?.setLanguage(Locale.SIMPLIFIED_CHINESE)
                    }.getOrNull()
                    tts?.setOnUtteranceProgressListener(ttsListener)
                    runCatching { tts?.setAudioAttributes(speechAttributes()) }
                    if (lang == TextToSpeech.LANG_MISSING_DATA ||
                        lang == TextToSpeech.LANG_NOT_SUPPORTED
                    ) {
                        ttsReady = false
                        systemTtsBroken = true
                        ttsDiag = "系统TTS($engine)无中文语音数据($lang)，将用服务端朗读"
                    } else {
                        ttsReady = true
                        ttsDiag = "系统TTS($engine)就绪"
                    }
                    Log.i(TAG, ttsDiag)
                }
            }
        }
    }

    private fun beginListening(reason: String) {
        if (cloudMode) {
            beginCloudRecording(reason)
            return
        }
        stopTtsInternal()
        lastTtsUsed = false
        lastAsrUsed = true
        lastCaption = "我在听…（真实麦克风 ASR）"
        setState(State.Listening, reason)
        startLevelPump()
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.SIMPLIFIED_CHINESE.toLanguageTag())
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, appContext.packageName)
        }
        runCatching {
            recognizer?.startListening(intent)
        }.onFailure {
            lastAsrUsed = false
            lastCaption = "无法启动听麦：${it.message ?: "unknown"}"
            sessionActive.set(false)
            setState(State.Idle, "asr_start_failed")
        }
    }

    private fun beginCloudRecording(reason: String) {
        stopTtsInternal()
        cancelCloudRecording()
        lastTtsUsed = false
        lastAsrUsed = true
        val file = File(appContext.cacheDir, "lumi-voice-${System.currentTimeMillis()}.m4a")
        val rec = if (Build.VERSION.SDK_INT >= 31) {
            MediaRecorder(appContext)
        } else {
            @Suppress("DEPRECATION") MediaRecorder()
        }
        try {
            rec.setAudioSource(MediaRecorder.AudioSource.VOICE_RECOGNITION)
            rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            rec.setAudioSamplingRate(16000)
            rec.setAudioChannels(1)
            rec.setAudioEncodingBitRate(64000)
            rec.setMaxDuration(60_000)
            rec.setOutputFile(file.absolutePath)
            rec.setOnInfoListener { _, what, _ ->
                if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) {
                    main.post { finishCloudRecording() }
                }
            }
            rec.prepare()
            rec.start()
        } catch (e: Exception) {
            runCatching { rec.release() }
            runCatching { file.delete() }
            lastAsrUsed = false
            lastCaption = "无法开始录音：${e.message ?: "麦克风被占用"}"
            sessionActive.set(false)
            setState(State.Idle, "cloud_record_failed")
            return
        }
        recorder = rec
        recordFile = file
        recordStartedAt = System.currentTimeMillis()
        lastCaption = "我在听…说完点「说完了」（录音发往你电脑上的 Lumivance 本机转写，不保存）"
        setState(State.Listening, reason)
        startLevelPump()
    }

    private fun finishCloudRecording(): JSONObject {
        val rec = recorder
        val file = recordFile
        if (rec == null || file == null) return snapshot()
        recorder = null
        recordFile = null
        levelPumpToken++
        val durationMs = (System.currentTimeMillis() - recordStartedAt).coerceAtLeast(0)
        val stopped = runCatching { rec.stop() }.isSuccess
        runCatching { rec.release() }
        val bytes = if (stopped && file.exists()) runCatching { file.readBytes() }.getOrNull() else null
        runCatching { file.delete() }
        smoothedLevel = 0f
        if (bytes == null || bytes.size < 1024 || durationMs < 400) {
            lastCaption = "录音太短，请再说一次"
            if (sessionActive.get()) {
                main.postDelayed({
                    if (sessionActive.get()) beginCloudRecording("cloud_retry_short")
                }, 400)
            } else {
                setState(State.Idle, "cloud_too_short")
            }
            return event(state, "cloud_too_short")
        }
        val transcribe = transcribeAudio
        if (transcribe == null) {
            lastCaption = "转写通道未就绪，请改用文字对话"
            sessionActive.set(false)
            setState(State.Idle, "cloud_unavailable")
            return event(State.Idle, "cloud_unavailable")
        }
        transcribing = true
        lastCaption = "转写中…（你电脑本机识别，首次可能稍慢）"
        setState(State.Thinking, "cloud_transcribing")
        transcribe(bytes, durationMs) { text, error ->
            main.post {
                transcribing = false
                if (!text.isNullOrBlank()) {
                    handleFinalTranscript(text)
                } else {
                    lastAsrUsed = false
                    lastCaption = error ?: "转写失败，请重试"
                    val hardSetup = error?.contains("未安装") == true ||
                        error?.contains("需要已登录") == true
                    if (sessionActive.get() && !hardSetup) {
                        main.postDelayed({
                            if (sessionActive.get()) beginListening("cloud_transcribe_retry")
                        }, 600)
                    } else {
                        sessionActive.set(false)
                        setState(State.Idle, "cloud_transcribe_failed")
                    }
                }
            }
        }
        return event(State.Thinking, "cloud_transcribing")
    }

    private fun cancelCloudRecording() {
        val rec = recorder
        val file = recordFile
        recorder = null
        recordFile = null
        if (rec != null) {
            runCatching { rec.stop() }
            runCatching { rec.release() }
        }
        if (file != null) runCatching { file.delete() }
    }

    /**
     * Single turn exit: every terminal path (spoken, TTS unavailable,
     * synthesis/playback failure, model timeout, cancel) lands here so the
     * state machine can never stick in THINKING. Listening resumes only
     * while the user still wants the session.
     */
    private fun finishTurn(reason: String) {
        lastTtsUsed = false
        smoothedLevel = 0f
        if (sessionActive.get()) {
            beginListening(reason)
        } else {
            setState(State.Idle, reason)
        }
    }

    private fun beginSpeak(text: String) {
        stopCaptureInternal()
        stopTtsInternal()
        lastAsrUsed = false
        val seq = ++speakSeq
        if (ttsReady && !systemTtsBroken && tts != null) {
            lastTtsUsed = true
            lastCaption = text.take(160)
            setState(State.Speaking, "tts")
            val id = UUID.randomUUID().toString()
            currentUtteranceId = id
            utteranceText = text
            utteranceSeq = seq
            utteranceSentAt = System.currentTimeMillis()
            utteranceStartedAt = 0L
            requestAudioFocus()
            val uttered = tts?.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), id)
            if (uttered == null || uttered == TextToSpeech.ERROR) {
                systemTtsBroken = true
                ttsDiag = "系统TTS发声被拒，已切服务端朗读"
                Log.w(TAG, ttsDiag)
                currentUtteranceId = null
                speakViaServer(text, seq)
                return
            }
            // Silent-engine watchdog: no onStart within 2.5s means the
            // engine accepted the utterance but produces no audio.
            main.postDelayed({
                if (seq == speakSeq && currentUtteranceId == id && utteranceStartedAt == 0L) {
                    systemTtsBroken = true
                    ttsDiag = "系统TTS无声(onStart超时)，已切服务端朗读"
                    Log.w(TAG, ttsDiag)
                    currentUtteranceId = null
                    runCatching { tts?.stop() }
                    speakViaServer(text, seq)
                }
            }, 2_500L)
            // Hang watchdog: started but never finishes far beyond any
            // plausible reading time for this length.
            main.postDelayed({
                if (seq == speakSeq && currentUtteranceId == id) {
                    systemTtsBroken = true
                    ttsDiag = "系统TTS朗读超时，已切服务端朗读"
                    Log.w(TAG, ttsDiag)
                    currentUtteranceId = null
                    runCatching { tts?.stop() }
                    speakViaServer(text, seq)
                }
            }, text.length * 350L + 10_000L)
            return
        }
        speakViaServer(text, seq)
    }

    /** No system TTS engine: synthesize on the owner's PC, play the mp3. */
    private fun speakViaServer(text: String, seq: Int) {
        val synthesize = synthesizeSpeech
        if (synthesize == null) {
            lastTtsUsed = false
            lastCaption = text.take(300)
            finishTurn("tts_unavailable")
            return
        }
        lastTtsUsed = true
        lastCaption = text.take(160)
        setState(State.Speaking, "server_tts")
        synthesize(text) { audio, error ->
            main.post {
                if (seq != speakSeq) return@post // interrupted / newer turn
                if (audio != null && audio.isNotEmpty()) {
                    playServerAudio(audio, text, seq)
                } else {
                    lastTtsUsed = false
                    ttsDiag = "服务端朗读失败：${error ?: "未知错误"}"
                    Log.w(TAG, ttsDiag)
                    lastCaption = listOfNotNull(
                        text.take(160),
                        error?.let { "（朗读失败：$it）" },
                    ).joinToString(" ")
                    finishTurn("server_tts_failed")
                }
            }
        }
    }

    private fun playServerAudio(audio: ByteArray, text: String, seq: Int) {
        stopPlayerInternal()
        val file = File(appContext.cacheDir, "lumi-tts-${System.currentTimeMillis()}.mp3")
        val mp = MediaPlayer()
        try {
            file.writeBytes(audio)
            mp.setAudioAttributes(speechAttributes())
            mp.setVolume(1f, 1f)
            mp.setDataSource(file.absolutePath)
            mp.setOnCompletionListener {
                main.post {
                    if (seq != speakSeq) return@post
                    stopPlayerInternal()
                    finishTurn("server_tts_done")
                }
            }
            mp.setOnErrorListener { _, what, extra ->
                main.post {
                    if (seq == speakSeq) {
                        stopPlayerInternal()
                        ttsDiag = "服务端音频播放失败(what=$what extra=$extra)"
                        Log.w(TAG, ttsDiag)
                        lastCaption = text.take(160) + "（朗读失败：$ttsDiag）"
                        finishTurn("server_tts_play_error")
                    }
                }
                true
            }
            mp.prepare()
            if (mp.duration <= 0) throw IllegalStateException("合成音频时长为0")
            requestAudioFocus()
            ttsDiag = "服务端朗读播放中(${audio.size / 1024}KB/${mp.duration}ms)"
            Log.i(TAG, ttsDiag)
            player = mp
            playerFile = file
            lastTtsUsed = true
            lastCaption = text.take(160)
            setState(State.Speaking, "server_tts_playing")
            mp.start()
        } catch (e: Exception) {
            runCatching { mp.release() }
            runCatching { file.delete() }
            ttsDiag = "服务端音频播放失败：${e.message ?: "未知错误"}"
            Log.w(TAG, ttsDiag)
            lastCaption = text.take(160) + "（朗读失败：$ttsDiag）"
            finishTurn("server_tts_play_error")
        }
    }

    private fun speechAttributes(): AudioAttributes =
        AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()

    private fun requestAudioFocus() {
        val am = appContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(speechAttributes())
            .setOnAudioFocusChangeListener { }
            .build()
        focusRequest = req
        runCatching { am.requestAudioFocus(req) }
    }

    private fun abandonAudioFocus() {
        val req = focusRequest ?: return
        focusRequest = null
        val am = appContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        runCatching { am.abandonAudioFocusRequest(req) }
    }

    private fun stopPlayerInternal() {
        abandonAudioFocus()
        val mp = player
        player = null
        if (mp != null) {
            runCatching { mp.stop() }
            runCatching { mp.release() }
        }
        playerFile?.let { runCatching { it.delete() } }
        playerFile = null
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {
            lastAsrUsed = true
            lastCaption = "请说话…"
            emitLevel(smoothedLevel, "ready")
        }

        override fun onBeginningOfSpeech() {
            lastCaption = "正在聆听…"
            emitLevel(smoothedLevel, "speech_begin")
        }

        override fun onRmsChanged(rmsdB: Float) {
            // Typical SpeechRecognizer RMS ~ -2..12 dB; map to 0..1
            val normalized = ((rmsdB + 2f) / 14f).coerceIn(0f, 1f)
            smoothedLevel = smoothedLevel * 0.72f + normalized * 0.28f
            if (state == State.Listening) {
                emitLevel(smoothedLevel, "rms")
            }
        }

        override fun onBufferReceived(buffer: ByteArray?) {
            // Intentionally unused — never persist raw audio buffers.
        }

        override fun onEndOfSpeech() {
            lastCaption = "整理识别结果…"
            smoothedLevel = smoothedLevel * 0.5f
            emitLevel(smoothedLevel, "speech_end")
        }

        override fun onError(error: Int) {
            lastAsrUsed = false
            smoothedLevel = 0f
            val msg = asrErrorMessage(error)
            if (!sessionActive.get()) {
                lastCaption = msg
                setState(State.Idle, "asr_error")
                return
            }
            // Soft errors: restart listening; hard: idle with caption
            when (error) {
                SpeechRecognizer.ERROR_NO_MATCH,
                SpeechRecognizer.ERROR_SPEECH_TIMEOUT,
                -> {
                    lastCaption = "$msg · 继续听"
                    main.postDelayed({
                        if (sessionActive.get()) beginListening("asr_retry")
                    }, 350)
                }
                SpeechRecognizer.ERROR_CLIENT,
                SpeechRecognizer.ERROR_RECOGNIZER_BUSY,
                -> {
                    lastCaption = msg
                    main.postDelayed({
                        if (sessionActive.get()) beginListening("asr_busy_retry")
                    }, 600)
                }
                else -> {
                    lastCaption = msg
                    sessionActive.set(false)
                    setState(State.Idle, "asr_error")
                }
            }
        }

        override fun onResults(results: Bundle?) {
            val texts = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            val text = texts?.firstOrNull()?.trim().orEmpty()
            handleFinalTranscript(text)
        }

        override fun onPartialResults(partialResults: Bundle?) {
            val texts = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            val partial = texts?.firstOrNull()?.trim().orEmpty()
            if (partial.isNotEmpty() && state == State.Listening) {
                lastAsrUsed = true
                lastCaption = partial
                emitLevel(smoothedLevel, "partial")
            }
        }

        override fun onEvent(eventType: Int, params: Bundle?) = Unit
    }

    private fun handleFinalTranscript(text: String) {
        stopCaptureInternal()
        lastAsrUsed = true
        lastTtsUsed = false
        smoothedLevel = 0f
        if (text.isBlank()) {
            lastCaption = "没有听清，请再说一次"
            if (sessionActive.get()) {
                main.postDelayed({
                    if (sessionActive.get()) beginListening("empty_retry")
                }, 400)
            } else {
                setState(State.Idle, "empty")
            }
            return
        }
        lastCaption = "听到：$text"
        setState(State.Thinking, "asr_final")
        val turn = ++turnSeq
        val hostWillReply = onFinalTranscript != null
        onFinalTranscript?.invoke(text)
        // Host chat path may take seconds; local echo only if no host callback or timeout.
        val waitMs = if (hostWillReply) 45_000L else 900L
        main.postDelayed({
            if (turn != turnSeq || state != State.Thinking) return@postDelayed
            val local = pendingSpeak
            pendingSpeak = null
            if (!local.isNullOrBlank()) {
                beginSpeak(local)
            } else if (hostWillReply) {
                lastCaption = "已识别：$text（等待模型回复超时，请看字幕或改用文字）"
                finishTurn("host_timeout")
            } else {
                beginSpeak("我听到了：$text")
            }
        }, waitMs)
    }

    private val ttsListener = object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) {
            main.post {
                if (utteranceId != null && utteranceId == currentUtteranceId) {
                    utteranceStartedAt = System.currentTimeMillis()
                    ttsDiag = "系统TTS发声中"
                }
            }
        }

        override fun onDone(utteranceId: String?) {
            main.post {
                if (utteranceId == null || utteranceId != currentUtteranceId) return@post
                val text = utteranceText
                val seq = utteranceSeq
                val elapsed = System.currentTimeMillis() - utteranceSentAt
                currentUtteranceId = null
                // Silent success: a real Chinese utterance of this length
                // cannot finish this fast (~5 chars/sec). Treat as no
                // voice data and re-speak via the server.
                if (text.length >= 12 && elapsed < 400) {
                    systemTtsBroken = true
                    ttsDiag = "系统TTS静默完成(${elapsed}ms/${text.length}字)，已切服务端朗读"
                    Log.w(TAG, ttsDiag)
                    if (seq == speakSeq) speakViaServer(text, seq)
                    return@post
                }
                ttsDiag = "系统TTS朗读完成(${elapsed}ms)"
                if (!sessionActive.get()) lastCaption = "语音会话空闲"
                finishTurn("tts_done")
            }
        }

        override fun onError(utteranceId: String?, errorCode: Int) {
            main.post { handleTtsError(utteranceId, "code=$errorCode") }
        }

        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) {
            main.post { handleTtsError(utteranceId, "legacy") }
        }
    }

    private fun handleTtsError(utteranceId: String?, detail: String) {
        if (utteranceId == null || utteranceId != currentUtteranceId) return
        val text = utteranceText
        val seq = utteranceSeq
        currentUtteranceId = null
        systemTtsBroken = true
        ttsDiag = "系统TTS出错($detail)，已切服务端朗读"
        Log.w(TAG, ttsDiag)
        if (seq == speakSeq && text.isNotBlank()) {
            speakViaServer(text, seq)
        } else {
            finishTurn("tts_error")
        }
    }

    private fun startLevelPump() {
        val token = ++levelPumpToken
        val tick = object : Runnable {
            override fun run() {
                if (token != levelPumpToken) return
                if (state != State.Listening) return
                if (cloudMode && recorder != null) {
                    val amp = runCatching { recorder?.maxAmplitude ?: 0 }.getOrDefault(0)
                    val normalized = (amp / 12000f).coerceIn(0f, 1f)
                    smoothedLevel = smoothedLevel * 0.6f + normalized * 0.4f
                    emitLevel(smoothedLevel, "cloud_level")
                    main.postDelayed(this, 120)
                    return
                }
                // Decay toward silence when RMS callbacks are sparse
                smoothedLevel *= 0.92f
                if (smoothedLevel < 0.02f) smoothedLevel = 0f
                emitLevel(smoothedLevel, "pump")
                main.postDelayed(this, 80)
            }
        }
        main.post(tick)
    }

    private fun stopCaptureInternal() {
        levelPumpToken++
        if (!transcribing) cancelCloudRecording()
        runCatching { recognizer?.stopListening() }
        runCatching { recognizer?.cancel() }
        smoothedLevel = 0f
    }

    private fun stopTtsInternal() {
        currentUtteranceId = null
        runCatching { tts?.stop() }
        stopPlayerInternal()
        lastTtsUsed = false
    }

    private fun setState(next: State, reason: String) {
        state = next
        onState(event(next, reason))
    }

    private fun emitLevel(level: Float, reason: String) {
        onState(event(state, reason, level))
    }

    private fun event(s: State, reason: String, level: Float? = null): JSONObject {
        val asrNow = lastAsrUsed && s == State.Listening
        val ttsNow = lastTtsUsed && s == State.Speaking
        val real = asrAvailable && (asrNow || ttsNow || s == State.Thinking || s == State.Paused)
        return JSONObject()
            .put("type", "voiceState")
            .put("state", s.id)
            .put("reason", reason)
            .put("asr", asrNow)
            .put("tts", ttsNow)
            .put("stub", false)
            .put("preview", false)
            .put("mode", if (real || s == State.Listening || s == State.Speaking) "LIVE" else "LIVE")
            .put("audioLevel", (level ?: if (s == State.Listening) smoothedLevel else 0f).toDouble().coerceIn(0.0, 1.0))
            .put("caption", lastCaption)
            .put("asrAvailable", asrAvailable || cloudMode)
            .put("cloudAsr", cloudMode)
            .put("ttsAvailable", (ttsReady && !systemTtsBroken) || synthesizeSpeech != null)
            .put("ttsDiag", ttsDiag)
    }

    /** Strip markdown so neither caption nor voice reads symbols aloud. */
    private fun cleanSpeechText(raw: String): String = raw
        .replace(Regex("```[\\s\\S]*?```"), " ")
        .replace(Regex("`([^`]*)`"), "$1")
        .replace(Regex("!?\\[([^\\]]*)\\]\\([^)]*\\)"), "$1")
        .replace(Regex("(?m)^\\s*[-*+]\\s+"), "")
        .replace(Regex("[*_#>|~]"), "")
        .replace(Regex("\\s+"), " ")
        .trim()
        .take(800)

    private fun asrErrorMessage(error: Int): String = when (error) {
        SpeechRecognizer.ERROR_AUDIO -> "麦克风音频错误（设备可能无可用麦）"
        SpeechRecognizer.ERROR_CLIENT -> "语音识别客户端错误"
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "缺少麦克风权限"
        SpeechRecognizer.ERROR_NETWORK -> "语音识别需要网络"
        SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "语音识别网络超时"
        SpeechRecognizer.ERROR_NO_MATCH -> "没有匹配到语音"
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "识别引擎忙"
        SpeechRecognizer.ERROR_SERVER -> "语音识别服务异常"
        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "没有检测到说话"
        else -> "语音识别失败 ($error)"
    }

    private fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(
            appContext,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED

    fun release() {
        sessionActive.set(false)
        pendingSpeak = null
        speakSeq++
        turnSeq++
        cancelCloudRecording()
        stopCaptureInternal()
        stopTtsInternal()
        runCatching { recognizer?.destroy() }
        recognizer = null
        runCatching { tts?.shutdown() }
        tts = null
        ttsReady = false
        state = State.Idle
        smoothedLevel = 0f
        lastAsrUsed = false
        lastTtsUsed = false
    }

    companion object {
        private const val TAG = "LumivanceVoice"
    }
}

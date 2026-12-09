package com.lumivance.app.hybrid

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import org.json.JSONObject

/**
 * Native voice session state machine for Hybrid P3.
 * Stub: no real ASR/TTS yet — drives UI state + optional mic permission check.
 */
class VoiceSessionController(
    private val appContext: Context,
    private val onState: (JSONObject) -> Unit,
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
    private var cycleToken = 0

    fun snapshot(): JSONObject = event(state, "query")

    fun handle(action: String): JSONObject {
        return when (action) {
            "query" -> snapshot()
            "start" -> start()
            "stop" -> stop()
            "pause" -> pause()
            "resume" -> resume()
            "toggle" -> if (state == State.Idle || state == State.Paused) start() else stop()
            else -> JSONObject()
                .put("type", "error")
                .put("code", "voice_action_invalid")
        }
    }

    private fun start(): JSONObject {
        if (!hasMicPermission()) {
            setState(State.Idle, "permission_needed")
            return event(State.Idle, "permission_needed")
        }
        cancelCycle()
        setState(State.Listening, "started")
        scheduleCycle()
        return event(State.Listening, "started")
    }

    private fun stop(): JSONObject {
        cancelCycle()
        setState(State.Idle, "stopped")
        return event(State.Idle, "stopped")
    }

    private fun pause(): JSONObject {
        if (state == State.Idle) return snapshot()
        cancelCycle()
        setState(State.Paused, "paused")
        return event(State.Paused, "paused")
    }

    private fun resume(): JSONObject {
        if (state != State.Paused) return snapshot()
        if (!hasMicPermission()) {
            setState(State.Idle, "permission_needed")
            return event(State.Idle, "permission_needed")
        }
        setState(State.Listening, "resumed")
        scheduleCycle()
        return event(State.Listening, "resumed")
    }

    private fun scheduleCycle() {
        val token = cycleToken
        // Simulated turn: listening → thinking → speaking → listening …
        main.postDelayed({
            if (token != cycleToken) return@postDelayed
            setState(State.Thinking, "stub_asr")
        }, 1800)
        main.postDelayed({
            if (token != cycleToken) return@postDelayed
            setState(State.Speaking, "stub_tts")
        }, 3200)
        main.postDelayed({
            if (token != cycleToken) return@postDelayed
            setState(State.Listening, "turn_complete")
            scheduleCycle()
        }, 5200)
    }

    private fun cancelCycle() {
        cycleToken++
    }

    private fun setState(next: State, reason: String) {
        state = next
        onState(event(next, reason))
    }

    private fun event(s: State, reason: String): JSONObject =
        JSONObject()
            .put("type", "voiceState")
            .put("state", s.id)
            .put("reason", reason)
            .put("asr", false)
            .put("tts", false)
            .put("stub", true)
            .put(
                "caption",
                when (s) {
                    State.Listening -> "原生会话：我在听（stub，未接 ASR）"
                    State.Thinking -> "原生会话：整理中（stub）"
                    State.Speaking -> "原生会话：Lumi 正在回答（stub，未接 TTS）"
                    State.Paused -> "原生会话：已暂停"
                    State.Idle -> "点击开始交流（原生 voiceSession）"
                },
            )

    private fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(
            appContext,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED

    fun release() {
        cancelCycle()
        state = State.Idle
    }
}

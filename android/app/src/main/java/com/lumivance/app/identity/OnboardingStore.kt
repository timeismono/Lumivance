package com.lumivance.app.identity

import android.content.Context

/** Non-secret first-run flags only (no tokens). */
class OnboardingStore(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    var onboardingCompleted: Boolean
        get() = prefs.getBoolean(KEY_DONE, false)
        set(value) = prefs.edit().putBoolean(KEY_DONE, value).apply()

    var welcomeSeen: Boolean
        get() = prefs.getBoolean(KEY_WELCOME, false)
        set(value) = prefs.edit().putBoolean(KEY_WELCOME, value).apply()

    fun resetForDebug() {
        prefs.edit().clear().apply()
    }

    companion object {
        private const val PREFS = "lumivance.onboarding"
        private const val KEY_DONE = "onboardingCompleted"
        private const val KEY_WELCOME = "welcomeSeen"
    }
}

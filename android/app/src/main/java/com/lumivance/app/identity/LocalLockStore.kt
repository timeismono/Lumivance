package com.lumivance.app.identity

import android.content.Context

/**
 * Local app-lock preference (not server auth).
 * When enabled, cold start / resume requires BiometricPrompt before identity UI continues.
 */
class LocalLockStore(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    var enabled: Boolean
        get() = prefs.getBoolean(KEY_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_ENABLED, value).apply()

    /** Process-lifetime unlock latch — cleared on process death. */
    @Volatile
    var unlockedThisProcess: Boolean = false

    fun requiresPrompt(): Boolean = enabled && !unlockedThisProcess

    fun markUnlocked() {
        unlockedThisProcess = true
    }

    fun markLocked() {
        unlockedThisProcess = false
    }

    companion object {
        private const val PREFS = "lumivance.local.lock"
        private const val KEY_ENABLED = "enabled"
    }
}

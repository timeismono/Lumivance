package com.lumivance.app.data

import android.content.Context

/**
 * Legacy plaintext guest prefs — **do not use for tokens**.
 * I01+ uses [com.lumivance.app.identity.SecureGuestSessionStore] (EncryptedSharedPreferences).
 */
@Deprecated("Use SecureGuestSessionStore for tokens")
class LocalGuestStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.guest", Context.MODE_PRIVATE)

    data class GuestSession(
        val userId: String,
        val spaceId: String,
        val sessionToken: String,
        val expiresAt: String,
    )

    fun read(): GuestSession? {
        val userId = prefs.getString(KEY_USER, null) ?: return null
        val spaceId = prefs.getString(KEY_SPACE, null) ?: return null
        val token = prefs.getString(KEY_TOKEN, null) ?: return null
        val expiresAt = prefs.getString(KEY_EXPIRES, null) ?: return null
        return GuestSession(userId, spaceId, token, expiresAt)
    }

    fun write(session: GuestSession) {
        prefs.edit()
            .putString(KEY_USER, session.userId)
            .putString(KEY_SPACE, session.spaceId)
            .putString(KEY_TOKEN, session.sessionToken)
            .putString(KEY_EXPIRES, session.expiresAt)
            .apply()
    }

    fun clear() {
        prefs.edit().clear().apply()
    }

    companion object {
        private const val KEY_USER = "userId"
        private const val KEY_SPACE = "spaceId"
        private const val KEY_TOKEN = "sessionToken"
        private const val KEY_EXPIRES = "expiresAt"
    }
}

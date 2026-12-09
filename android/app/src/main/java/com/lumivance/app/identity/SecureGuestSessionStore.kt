package com.lumivance.app.identity

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Keystore-backed encrypted storage for guest session material (I01).
 * Replaces plaintext [com.lumivance.app.data.LocalGuestStore] for tokens.
 *
 * Server guest sessions are in-memory today — persisted tokens may 401 after server restart.
 */
class SecureGuestSessionStore(context: Context) {
    data class Session(
        val userId: String,
        val spaceId: String,
        val sessionToken: String,
        val expiresAt: String,
        val kind: String,
        val source: String, // "server" | "local_offline"
    )

    private val prefs = EncryptedSharedPreferences.create(
        context,
        PREFS_NAME,
        MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    fun read(): Session? {
        val userId = prefs.getString(KEY_USER, null) ?: return null
        val spaceId = prefs.getString(KEY_SPACE, null) ?: return null
        val token = prefs.getString(KEY_TOKEN, null) ?: return null
        val expiresAt = prefs.getString(KEY_EXPIRES, null) ?: return null
        val kind = prefs.getString(KEY_KIND, "guest") ?: "guest"
        val source = prefs.getString(KEY_SOURCE, "server") ?: "server"
        return Session(userId, spaceId, token, expiresAt, kind, source)
    }

    fun write(session: Session) {
        prefs.edit()
            .putString(KEY_USER, session.userId)
            .putString(KEY_SPACE, session.spaceId)
            .putString(KEY_TOKEN, session.sessionToken)
            .putString(KEY_EXPIRES, session.expiresAt)
            .putString(KEY_KIND, session.kind)
            .putString(KEY_SOURCE, session.source)
            .apply()
    }

    fun clear() {
        prefs.edit().clear().apply()
    }

    companion object {
        private const val PREFS_NAME = "lumivance.guest.secure"
        private const val KEY_USER = "userId"
        private const val KEY_SPACE = "spaceId"
        private const val KEY_TOKEN = "sessionToken"
        private const val KEY_EXPIRES = "expiresAt"
        private const val KEY_KIND = "kind"
        private const val KEY_SOURCE = "source"
    }
}

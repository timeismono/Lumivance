package com.lumivance.app.identity

import android.content.Context
import com.lumivance.app.data.ServiceConnection
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Keystore-backed encrypted session store (I02).
 * Holds access + refresh tokens; never exposed to Web.
 */
class SecureSessionStore(context: Context) {
    data class Session(
        val userId: String,
        val spaceId: String,
        val accessToken: String,
        val refreshToken: String?,
        val expiresAt: String,
        val refreshExpiresAt: String?,
        val kind: String,
        val source: String, // server | local_offline
        /** Prior guest space retained for I03 migration opt-in (never auto-merged). */
        val previousGuestSpaceId: String? = null,
        /** Guest access token proving source ownership for migration preview (I04). */
        val previousGuestAccessToken: String? = null,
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
        val access = prefs.getString(KEY_ACCESS, null)
            ?: prefs.getString(KEY_TOKEN_LEGACY, null)
            ?: return null
        val expiresAt = prefs.getString(KEY_EXPIRES, null) ?: return null
        val source = prefs.getString(KEY_SOURCE, "server") ?: "server"
        if (source == "server" && prefs.getString(KEY_SERVER, null) != ServiceConnection.baseUrl) return null
        return Session(
            userId = userId,
            spaceId = spaceId,
            accessToken = access,
            refreshToken = prefs.getString(KEY_REFRESH, null),
            expiresAt = expiresAt,
            refreshExpiresAt = prefs.getString(KEY_REFRESH_EXPIRES, null),
            kind = prefs.getString(KEY_KIND, "guest") ?: "guest",
            source = source,
            previousGuestSpaceId = prefs.getString(KEY_PREV_GUEST_SPACE, null),
            previousGuestAccessToken = prefs.getString(KEY_PREV_GUEST_ACCESS, null),
        )
    }

    fun write(session: Session) {
        prefs.edit()
            .putString(KEY_USER, session.userId)
            .putString(KEY_SPACE, session.spaceId)
            .putString(KEY_ACCESS, session.accessToken)
            .putString(KEY_TOKEN_LEGACY, session.accessToken)
            .putString(KEY_REFRESH, session.refreshToken)
            .putString(KEY_EXPIRES, session.expiresAt)
            .putString(KEY_REFRESH_EXPIRES, session.refreshExpiresAt)
            .putString(KEY_KIND, session.kind)
            .putString(KEY_SOURCE, session.source)
            .putString(KEY_SERVER, ServiceConnection.baseUrl)
            .putString(KEY_PREV_GUEST_SPACE, session.previousGuestSpaceId)
            .putString(KEY_PREV_GUEST_ACCESS, session.previousGuestAccessToken)
            .apply()
    }

    fun clear() {
        prefs.edit().clear().apply()
    }

    companion object {
        private const val PREFS_NAME = "lumivance.guest.secure" // keep I01 filename for continuity
        private const val KEY_USER = "userId"
        private const val KEY_SPACE = "spaceId"
        private const val KEY_ACCESS = "accessToken"
        private const val KEY_TOKEN_LEGACY = "sessionToken"
        private const val KEY_REFRESH = "refreshToken"
        private const val KEY_EXPIRES = "expiresAt"
        private const val KEY_REFRESH_EXPIRES = "refreshExpiresAt"
        private const val KEY_KIND = "kind"
        private const val KEY_SERVER = "trustedServer"
        private const val KEY_SOURCE = "source"
        private const val KEY_PREV_GUEST_SPACE = "previousGuestSpaceId"
        private const val KEY_PREV_GUEST_ACCESS = "previousGuestAccessToken"
    }
}

/** @deprecated Use [SecureSessionStore] */
typealias SecureGuestSessionStore = SecureSessionStore

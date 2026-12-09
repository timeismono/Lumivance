package com.lumivance.app.identity

/**
 * Unified Identity 3.1 session/view-model state.
 * Orthogonal axes (auth × localLock × network × migration) — not a single mutex enum.
 */
data class IdentitySessionState(
    val onboardingDone: Boolean = false,
    val auth: Auth = Auth.NONE,
    val localLock: LocalLock = LocalLock.OFF,
    val network: Network = Network.UNKNOWN,
    val migration: Migration = Migration.IDLE,
    val service: Service = Service.OK,
) {
    enum class Auth {
        NONE,
        GUEST,
        VERIFYING,
        REGISTERED,
        EXPIRED,
        REVOKED,
    }

    enum class LocalLock {
        OFF,
        REQUIRED,
        UNLOCKED,
        UNSUPPORTED,
    }

    enum class Network {
        UNKNOWN,
        ONLINE,
        OFFLINE,
    }

    enum class Migration {
        IDLE,
        IN_PROGRESS,
        FAILED,
    }

    enum class Service {
        OK,
        DEGRADED,
        UNAVAILABLE,
    }

    /** Suggested trusted-asset route (does not replace Activity navigation policy). */
    fun suggestedRoute(): String = when {
        !onboardingDone && auth == Auth.NONE -> "welcome"
        auth == Auth.VERIFYING -> "authLoading"
        auth == Auth.EXPIRED || auth == Auth.REVOKED -> "methods"
        localLock == LocalLock.REQUIRED -> "lock"
        migration == Migration.IN_PROGRESS -> "migrate"
        auth == Auth.GUEST -> "identity"
        auth == Auth.REGISTERED -> "identity"
        else -> "welcome"
    }

    fun canAccessAppShell(): Boolean {
        if (localLock == LocalLock.REQUIRED) return false
        return auth == Auth.GUEST || auth == Auth.REGISTERED
    }

    fun canMutateSensitive(): Boolean {
        return auth == Auth.REGISTERED &&
            localLock != LocalLock.REQUIRED &&
            migration != Migration.IN_PROGRESS
    }

    companion object {
        fun fromStores(
            onboarding: OnboardingStore,
            session: SecureSessionStore.Session?,
            localLockRequired: Boolean,
            networkOnline: Boolean?,
        ): IdentitySessionState {
            val auth = when {
                session == null -> Auth.NONE
                session.source == "local_offline" || session.kind == "guest" -> Auth.GUEST
                session.kind == "registered" -> Auth.REGISTERED
                else -> Auth.NONE
            }
            return IdentitySessionState(
                onboardingDone = onboarding.onboardingCompleted,
                auth = auth,
                localLock = when {
                    !localLockRequired -> LocalLock.OFF
                    else -> LocalLock.REQUIRED
                },
                network = when (networkOnline) {
                    true -> Network.ONLINE
                    false -> Network.OFFLINE
                    null -> Network.UNKNOWN
                },
            )
        }
    }
}

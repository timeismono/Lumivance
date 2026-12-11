package com.lumivance.app.identity

import com.lumivance.app.data.ServiceConnection

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

/** Identity HTTP client — tokens stay in native layer only. */
class IdentityApi(
    private val baseUrl: String,
) {
    data class SessionBundle(
        val userId: String,
        val spaceId: String,
        val accessToken: String,
        val refreshToken: String?,
        val expiresAt: String,
        val refreshExpiresAt: String?,
        val kind: String,
        val isNewUser: Boolean = false,
        val durable: Boolean = true,
    )

    data class OtpChallenge(
        val challengeId: String,
        val expiresInSec: Int,
        val resendAfterSec: Int,
        val purpose: String,
    )

    fun createGuest(): SessionBundle {
        val json = request("POST", "/v1/identity/guest", null, null)
        return parseSession(json)
    }

    fun me(accessToken: String): JSONObject =
        request("GET", "/v1/identity/me", accessToken, null)

    fun logout(accessToken: String): JSONObject =
        request("POST", "/v1/identity/logout", accessToken, null)

    fun capabilities(): JSONObject =
        request("GET", "/v1/identity/capabilities", null, null)

    fun requestOtp(email: String, purpose: String = "login"): OtpChallenge {
        val json = request(
            "POST",
            "/v1/identity/otp/request",
            null,
            JSONObject().put("email", email).put("purpose", purpose),
        )
        return OtpChallenge(
            challengeId = json.getString("challengeId"),
            expiresInSec = json.optInt("expiresInSec", 600),
            resendAfterSec = json.optInt("resendAfterSec", 60),
            purpose = json.optString("purpose", purpose),
        )
    }

    fun verifyOtp(
        challengeId: String,
        code: String,
        consentAccepted: Boolean,
    ): SessionBundle {
        val json = request(
            "POST",
            "/v1/identity/otp/verify",
            null,
            JSONObject()
                .put("challengeId", challengeId)
                .put("code", code)
                .put("consentAccepted", consentAccepted),
        )
        return parseSession(json).copy(isNewUser = json.optBoolean("isNewUser", false))
    }

    fun registerWithPassword(
        account: String,
        password: String,
        consentAccepted: Boolean,
    ): SessionBundle {
        val json = request(
            "POST",
            "/v1/identity/password/register",
            null,
            JSONObject()
                .put("account", account)
                .put("password", password)
                .put("consentAccepted", consentAccepted),
        )
        return parseSession(json).copy(isNewUser = json.optBoolean("isNewUser", false))
    }

    fun loginWithPassword(account: String, password: String): SessionBundle {
        val json = request(
            "POST",
            "/v1/identity/password/login",
            null,
            JSONObject().put("account", account).put("password", password),
        )
        return parseSession(json).copy(isNewUser = json.optBoolean("isNewUser", false))
    }

    fun refresh(refreshToken: String): SessionBundle {
        val json = request(
            "POST",
            "/v1/identity/token/refresh",
            null,
            JSONObject().put("refreshToken", refreshToken),
        )
        return parseSession(json)
    }

    fun profile(accessToken: String): JSONObject =
        request("GET", "/v1/identity/profile", accessToken, null)

    fun updateProfile(accessToken: String, displayName: String?, avatarEmoji: String?): JSONObject {
        val body = JSONObject()
        if (displayName != null) body.put("displayName", displayName)
        if (avatarEmoji != null) body.put("avatarEmoji", avatarEmoji)
        return request("PATCH", "/v1/identity/profile", accessToken, body)
    }

    fun listSessions(accessToken: String): JSONObject =
        request("GET", "/v1/identity/sessions", accessToken, null)

    fun revokeSession(accessToken: String, sessionId: String): JSONObject =
        request("POST", "/v1/identity/sessions/$sessionId/revoke", accessToken, JSONObject())

    fun revokeOtherSessions(accessToken: String): JSONObject =
        request("POST", "/v1/identity/sessions/revoke-others", accessToken, JSONObject())

    fun securityEvents(accessToken: String): JSONObject =
        request("GET", "/v1/identity/security/events", accessToken, null)

    fun migrationCatalog(): JSONObject =
        request("GET", "/v1/identity/migration/catalog", null, null)

    fun migrationScan(accessToken: String, spaceId: String?): JSONObject {
        val q = if (spaceId.isNullOrBlank()) "" else "?spaceId=$spaceId"
        return request("GET", "/v1/identity/migration/scan$q", accessToken, null)
    }

    fun migrationPreview(
        accessToken: String,
        sourceSpaceId: String,
        categories: org.json.JSONArray,
        idempotencyKey: String,
        sourceGuestAccessToken: String,
    ): JSONObject =
        request(
            "POST",
            "/v1/identity/migration/preview",
            accessToken,
            JSONObject()
                .put("sourceSpaceId", sourceSpaceId)
                .put("categories", categories)
                .put("idempotencyKey", idempotencyKey)
                .put("sourceGuestAccessToken", sourceGuestAccessToken),
        )

    fun migrationExecute(
        accessToken: String,
        jobId: String,
        categories: org.json.JSONArray,
        conflictPolicy: String,
        sourceDisposition: String,
        confirmPhrase: String?,
    ): JSONObject {
        val body = JSONObject()
            .put("jobId", jobId)
            .put("categories", categories)
            .put("conflictPolicy", conflictPolicy)
            .put("sourceDisposition", sourceDisposition)
        if (confirmPhrase != null) body.put("confirmPhrase", confirmPhrase)
        return request("POST", "/v1/identity/migration/execute", accessToken, body)
    }

    fun migrationStatus(accessToken: String, jobId: String): JSONObject =
        request("GET", "/v1/identity/migration/$jobId", accessToken, null)

    fun localOfflineGuest(): SessionBundle {
        val id = UUID.randomUUID().toString()
        val space = UUID.randomUUID().toString()
        return SessionBundle(
            userId = id,
            spaceId = space,
            accessToken = "local.$id",
            refreshToken = null,
            expiresAt = "local",
            refreshExpiresAt = null,
            kind = "guest",
            durable = false,
        )
    }

    private fun parseSession(json: JSONObject): SessionBundle {
        val access = json.optString("accessToken").ifBlank {
            json.optString("sessionToken")
        }
        return SessionBundle(
            userId = json.getString("userId"),
            spaceId = json.getString("spaceId"),
            accessToken = access,
            refreshToken = json.optString("refreshToken").ifBlank { null },
            expiresAt = json.optString("expiresAt"),
            refreshExpiresAt = json.optString("refreshExpiresAt").ifBlank { null },
            kind = json.optString("kind", "guest"),
            durable = json.optBoolean("durable", true),
        )
    }

    private fun request(
        method: String,
        path: String,
        bearer: String?,
        body: JSONObject?,
    ): JSONObject {
        val url = URL(baseUrl.trimEnd('/') + path)
        val conn = ServiceConnection.open(url).apply {
            requestMethod = method
            connectTimeout = 3_000
            readTimeout = 5_000
            if (bearer != null) setRequestProperty("Authorization", "Bearer $bearer")
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
        }
        if (body != null) {
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
        conn.disconnect()
        if (code !in 200..299) {
            val errCode = runCatching { JSONObject(text).optString("code") }.getOrNull()
            throw IdentityHttpException(code, errCode, text)
        }
        return if (text.isBlank()) JSONObject() else JSONObject(text)
    }
}

class IdentityHttpException(
    val httpCode: Int,
    val apiCode: String?,
    val body: String,
) : Exception("HTTP $httpCode ${apiCode ?: body.take(120)}")

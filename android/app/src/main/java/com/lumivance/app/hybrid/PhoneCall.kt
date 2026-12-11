package com.lumivance.app.hybrid

import android.content.Context
import android.provider.ContactsContract
import org.json.JSONObject
import java.io.File
import java.time.Instant

/**
 * phone.call pure logic + on-device contact resolution.
 *
 * Privacy contract: contact lookup happens only in the native layer.
 * Resolved numbers never go to the server or the model; the Web layer
 * only ever sees a masked number and an opaque candidate token.
 * Emergency / premium-rate numbers are never dialled by the AI path —
 * the user must dial those themselves.
 */
object PhoneNumbers {
    private val EMERGENCY = setOf(
        "110", "119", "120", "122", "112", "911", "999", "000",
        "110119", // defensive: concatenated forms are invalid anyway
    )

    /** Premium-rate / paid voice-service prefixes the AI must not dial. */
    private val PREMIUM_PREFIXES = listOf("168", "160", "12590", "12580", "1259", "1258")

    /** Strip spaces/dashes/parens; fold +86 / 0086 / bare 86 mobile prefix. */
    fun normalize(raw: String): String {
        var s = raw.trim().replace(Regex("[\\s\\-()（）]"), "")
        if (s.startsWith("0086")) s = s.removePrefix("0086")
        else if (s.startsWith("+86")) s = s.removePrefix("+86")
        else if (s.startsWith("86") && s.length == 13 && s[2] == '1') s = s.removePrefix("86")
        return s
    }

    fun isEmergency(normalized: String): Boolean =
        normalized.removePrefix("+") in EMERGENCY

    fun isPremium(normalized: String): Boolean =
        PREMIUM_PREFIXES.any { normalized.startsWith(it) }

    /** Blocked = must never be dialled through the AI capability. */
    fun isBlocked(normalized: String): Boolean = isEmergency(normalized) || isPremium(normalized)

    fun isValid(normalized: String): Boolean {
        if (normalized.isBlank()) return false
        if (normalized.startsWith("+")) {
            val digits = normalized.drop(1)
            return digits.length in 7..15 && digits.all { it.isDigit() }
        }
        if (!normalized.all { it.isDigit() }) return false
        return when {
            // CN mobile
            normalized.length == 11 && normalized[0] == '1' && normalized[1] in '3'..'9' -> true
            // CN landline with area code
            normalized.length in 10..12 && normalized[0] == '0' -> true
            // Short service numbers (10086, 95588, 12345 …), emergency excluded by isBlocked
            normalized.length in 5..6 -> true
            else -> false
        }
    }

    /** 138****5678 — enough to verify, not enough to leak. */
    fun mask(normalized: String): String {
        val s = normalized
        return when {
            s.length == 11 && s[0] == '1' -> s.take(3) + "****" + s.takeLast(4)
            s.startsWith("+") && s.length > 8 -> s.take(5) + "****" + s.takeLast(4)
            s.length >= 10 -> s.take(4) + "****" + s.takeLast(4)
            s.length >= 7 -> s.take(2) + "***" + s.takeLast(2)
            else -> s
        }
    }
}

data class PhoneCandidate(
    val name: String,
    val number: String, // normalized, native-only
    val label: String, // 手机 / 住宅 / 工作 / 其他
) {
    val masked: String get() = PhoneNumbers.mask(number)
}

object PhoneCandidates {
    /** Distinct by normalized number; exact-name matches first. Never guesses. */
    fun dedupe(candidates: List<PhoneCandidate>, queryName: String): List<PhoneCandidate> {
        val seen = LinkedHashMap<String, PhoneCandidate>()
        for (c in candidates) {
            val n = PhoneNumbers.normalize(c.number)
            if (!PhoneNumbers.isValid(n) || PhoneNumbers.isBlocked(n)) continue
            if (!seen.containsKey(n)) seen[n] = c.copy(number = n)
        }
        return seen.values.sortedByDescending { it.name == queryName }
    }
}

/** Deterministic on-device intent parse: 给X打电话 / 打电话给X / 拨打X. */
object PhoneIntentParser {
    data class Intent(val name: String?, val number: String?)

    private val NEGATION = Regex("不要|别给|不用|取消|没有|昨天|刚才|上次|了吗|有没有|是否|怎么")
    private val PATTERNS = listOf(
        Regex("^(?:请|帮我|麻烦)?\\s*给\\s*(.+?)\\s*打(?:个)?电话[吧。！!？?\\s]*$"),
        Regex("^(?:请|帮我|麻烦)?\\s*打电话给\\s*(.+?)[吧。！!？?\\s]*$"),
        Regex("^(?:请|帮我|麻烦)?\\s*拨打\\s*(.+?)[吧。！!？?\\s]*$"),
        Regex("^(?:请|帮我|麻烦)?\\s*打给\\s*(.+?)[吧。！!？?\\s]*$"),
        Regex("(?i)^call\\s+(.+?)[.!?\\s]*$"),
    )

    fun parse(text: String): Intent? {
        val t = text.trim()
        if (t.isEmpty() || t.length > 60) return null
        if (NEGATION.containsMatchIn(t)) return null
        for (p in PATTERNS) {
            val m = p.find(t) ?: continue
            var target = m.groupValues[1].trim().trim('的', ' ', '，', ',')
            if (target.isEmpty()) return null
            // Pure number target (allow +86 / spaces / dashes).
            val asNumber = PhoneNumbers.normalize(target)
            if (target.replace(Regex("[\\s\\-+]"), "").all { it.isDigit() } &&
                asNumber.length >= 3
            ) {
                return Intent(name = null, number = asNumber)
            }
            if (target.length > 20) return null
            return Intent(name = target, number = null)
        }
        return null
    }
}

object ContactResolver {
    /**
     * Resolve a display name to candidate numbers from the device contacts.
     * Caller must hold READ_CONTACTS. Exact matches win; otherwise substring
     * matches are returned as candidates for the user to choose — never guessed.
     */
    fun resolve(context: Context, queryName: String): List<PhoneCandidate> {
        val name = queryName.trim()
        if (name.isEmpty()) return emptyList()
        val uri = ContactsContract.CommonDataKinds.Phone.CONTENT_URI
        val projection = arrayOf(
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER,
            ContactsContract.CommonDataKinds.Phone.TYPE,
        )
        val found = mutableListOf<PhoneCandidate>()
        runCatching {
            context.contentResolver.query(
                uri,
                projection,
                "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?",
                arrayOf("%$name%"),
                null,
            )?.use { cursor ->
                val nameIdx = cursor.getColumnIndex(projection[0])
                val numberIdx = cursor.getColumnIndex(projection[1])
                val typeIdx = cursor.getColumnIndex(projection[2])
                while (cursor.moveToNext()) {
                    val display = cursor.getString(nameIdx)?.trim().orEmpty()
                    val number = cursor.getString(numberIdx)?.trim().orEmpty()
                    if (display.isEmpty() || number.isEmpty()) continue
                    val label = when (cursor.getInt(typeIdx)) {
                        ContactsContract.CommonDataKinds.Phone.TYPE_MOBILE -> "手机"
                        ContactsContract.CommonDataKinds.Phone.TYPE_HOME -> "住宅"
                        ContactsContract.CommonDataKinds.Phone.TYPE_WORK -> "工作"
                        else -> "其他"
                    }
                    found += PhoneCandidate(display, number, label)
                }
            }
        }
        val deduped = PhoneCandidates.dedupe(found, name)
        val exact = deduped.filter { it.name == name }
        return if (exact.isNotEmpty()) exact else deduped
    }
}

/**
 * Owner opt-out: dial without the per-call confirmation popup.
 * Default OFF — every call needs ApprovalActivity until the owner
 * explicitly enables this in 我的 → 设置与安全 after a risk warning.
 * Stored native-only; Web can read/write the boolean via the
 * whitelisted phoneCallSettings bridge message and nothing else.
 * Emergency/premium blocking, candidate disambiguation and system
 * permissions are NOT bypassed by this setting.
 */
object PhoneCallPrefs {
    private const val PREFS = "lumivance.phone.call"
    private const val KEY_DIAL_WITHOUT_CONFIRMATION = "dial_without_confirmation"

    fun dialWithoutConfirmation(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getBoolean(KEY_DIAL_WITHOUT_CONFIRMATION, false)

    fun setDialWithoutConfirmation(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putBoolean(KEY_DIAL_WITHOUT_CONFIRMATION, enabled).apply()
    }
}

/**
 * On-device audit of dial events (masked numbers only, never uploaded),
 * so a no-confirmation dial is still traceable after the fact.
 */
class PhoneCallAudit(context: Context) {
    private val file = File(context.filesDir, FILE_NAME)

    @Synchronized
    fun record(event: String, name: String, maskedNumber: String, detail: String) {
        runCatching {
            val line = JSONObject()
                .put("ts", Instant.now().toString())
                .put("event", event)
                .put("name", name.take(40))
                .put("maskedNumber", maskedNumber)
                .put("detail", detail.take(120))
                .toString()
            file.appendText(line + "\n")
            if (file.length() > 200_000) {
                val keep = file.readLines().takeLast(500)
                file.writeText(keep.joinToString("\n", postfix = "\n"))
            }
        }
    }

    companion object {
        private const val FILE_NAME = "phone-call-audit.jsonl"
    }
}

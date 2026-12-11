package com.lumivance.app.hybrid

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PhoneCallTest {
    @Test
    fun normalizeFoldsCountryCodeAndSeparators() {
        assertEquals("13800138000", PhoneNumbers.normalize("+86 138-0013-8000"))
        assertEquals("13800138000", PhoneNumbers.normalize("008613800138000"))
        assertEquals("13800138000", PhoneNumbers.normalize("8613800138000"))
        assertEquals("01088888888", PhoneNumbers.normalize("010-8888-8888"))
    }

    @Test
    fun emergencyAndPremiumAreBlocked() {
        for (n in listOf("110", "119", "120", "122", "112", "911")) {
            assertTrue(n, PhoneNumbers.isBlocked(PhoneNumbers.normalize(n)))
        }
        assertTrue(PhoneNumbers.isBlocked("16812345678"))
        assertTrue(PhoneNumbers.isBlocked("1259012345"))
        assertFalse(PhoneNumbers.isBlocked("13800138000"))
        assertFalse(PhoneNumbers.isBlocked("10086"))
    }

    @Test
    fun validityRules() {
        assertTrue(PhoneNumbers.isValid("13800138000"))
        assertTrue(PhoneNumbers.isValid("01088888888"))
        assertTrue(PhoneNumbers.isValid("10086"))
        assertFalse(PhoneNumbers.isValid("12345a"))
        assertFalse(PhoneNumbers.isValid("23800138000"))
        assertFalse(PhoneNumbers.isValid(""))
    }

    @Test
    fun maskingKeepsTailVerifiable() {
        assertEquals("138****8000", PhoneNumbers.mask("13800138000"))
        assertEquals("0108****8888", PhoneNumbers.mask("01088888888"))
    }

    @Test
    fun intentParsing() {
        assertEquals("妈妈", PhoneIntentParser.parse("给妈妈打电话")?.name)
        assertEquals("妈妈", PhoneIntentParser.parse("帮我打电话给妈妈")?.name)
        assertEquals("13800138000", PhoneIntentParser.parse("拨打 138 0013 8000")?.number)
        assertEquals("110", PhoneIntentParser.parse("拨打110")?.number)
        assertNull(PhoneIntentParser.parse("昨天给妈妈打电话了"))
        assertNull(PhoneIntentParser.parse("不要给妈妈打电话"))
        assertNull(PhoneIntentParser.parse("给妈妈打电话了吗"))
        assertNull(PhoneIntentParser.parse("今天天气怎么样"))
    }

    @Test
    fun candidatesDedupeAndDropBlocked() {
        val out = PhoneCandidates.dedupe(
            listOf(
                PhoneCandidate("妈妈", "+86 138-0013-8000", "手机"),
                PhoneCandidate("妈妈", "13800138000", "手机"),
                PhoneCandidate("妈妈", "01088888888", "住宅"),
                PhoneCandidate("妈妈", "110", "其他"),
                PhoneCandidate("妈妈妈", "13900139000", "手机"),
            ),
            "妈妈",
        )
        assertEquals(3, out.size)
        assertEquals("妈妈", out[0].name)
        assertTrue(out.none { it.number == "110" })
    }

    @Test
    fun catalogValidation() {
        assertTrue(
            CapabilityCatalog.validateParams(
                "phone.call",
                JSONObject().put("name", "妈妈"),
            ),
        )
        assertTrue(
            CapabilityCatalog.validateParams(
                "phone.call",
                JSONObject().put("number", "13800138000"),
            ),
        )
        assertFalse(
            CapabilityCatalog.validateParams(
                "phone.call",
                JSONObject().put("number", "110"),
            ),
        )
        assertFalse(CapabilityCatalog.validateParams("phone.call", JSONObject()))
        assertTrue(
            CapabilityCatalog.validateParams(
                "phone.call",
                JSONObject().put("name", "妈妈")
                    .put("candidateToken", "abcdef0123456789abcdef0123456789"),
            ),
        )
        assertEquals(
            "拨打电话：妈妈",
            CapabilityCatalog.summary("phone.call", JSONObject().put("name", "妈妈")),
        )
    }
}

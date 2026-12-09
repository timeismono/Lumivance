package com.lumivance.app.identity

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class IdentityBridgeSchemaTest {
    @Test
    fun allowedTypes_includeI02Auth_andExcludeDangerous() {
        assertTrue("guestEnter" in IdentityBridge.ALLOWED)
        assertTrue("openLegal" in IdentityBridge.ALLOWED)
        assertTrue("emailOtpRequest" in IdentityBridge.ALLOWED)
        assertTrue("emailOtpVerify" in IdentityBridge.ALLOWED)
        assertTrue("logout" in IdentityBridge.ALLOWED)
        assertTrue("authStatus" in IdentityBridge.ALLOWED)
        assertTrue("getProfile" in IdentityBridge.ALLOWED)
        assertTrue("migrationPreview" in IdentityBridge.ALLOWED)
        assertTrue("listSessions" in IdentityBridge.ALLOWED)
        assertFalse("capabilityIntent" in IdentityBridge.ALLOWED)
        assertFalse("eval" in IdentityBridge.ALLOWED)
        assertFalse("readToken" in IdentityBridge.ALLOWED)
        assertFalse("getRefreshToken" in IdentityBridge.ALLOWED)
    }
}

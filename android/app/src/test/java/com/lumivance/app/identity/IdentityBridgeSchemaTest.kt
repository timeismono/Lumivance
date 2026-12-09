package com.lumivance.app.identity

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class IdentityBridgeSchemaTest {
    @Test
    fun allowsOnlyWhitelist() {
        assertTrue("guestEnter" in IdentityBridge.ALLOWED)
        assertTrue("openLegal" in IdentityBridge.ALLOWED)
        assertFalse("capabilityIntent" in IdentityBridge.ALLOWED)
        assertFalse("eval" in IdentityBridge.ALLOWED)
    }
}

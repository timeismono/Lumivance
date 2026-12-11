package com.lumivance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GuestEnterGateTest {
    @Test
    fun concurrentJoins_shareOneLeaderAndAllReplies() {
        val gate = GuestEnterGate()
        val replies = mutableListOf<String>()
        assertTrue(gate.join { replies += "a:$it" })
        assertFalse(gate.join { replies += "b:$it" })
        assertFalse(gate.join { replies += "c:$it" })
        val callbacks = gate.complete()
        assertEquals(3, callbacks.size)
        callbacks.forEach { it("ok") }
        assertEquals(listOf("a:ok", "b:ok", "c:ok"), replies)
    }

    @Test
    fun afterComplete_nextJoinLeadsAgainForRetry() {
        val gate = GuestEnterGate()
        assertTrue(gate.join {})
        gate.complete()
        assertTrue(gate.join {})
        assertEquals(1, gate.complete().size)
    }

    @Test
    fun completeWithoutJoin_isEmpty() {
        assertTrue(GuestEnterGate().complete().isEmpty())
    }
}

package com.lumivance.app

import com.lumivance.app.ui.shell.NavDestination
import org.junit.Assert.assertEquals
import org.junit.Test

class NavDestinationTest {
    @Test
    fun stableNavIds_matchContract() {
        assertEquals("nav.today", NavDestination.Today.id)
        assertEquals("nav.life", NavDestination.Life.id)
        assertEquals("nav.assistant", NavDestination.Assistant.id)
        assertEquals("nav.memory", NavDestination.Memory.id)
        assertEquals("nav.me", NavDestination.Me.id)
    }
}

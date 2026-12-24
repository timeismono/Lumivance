package com.lumivance.app.data

import java.time.Instant
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Test

class LocalLifeDatesTest {
    private val shanghai = ZoneId.of("Asia/Shanghai")
    private val losAngeles = ZoneId.of("America/Los_Angeles")

    @Test
    fun todayUsesLocalCalendarDateOnEitherSideOfUtcMidnight() {
        assertEquals("2026-12-15", LocalLifeDates.today(Instant.parse("2026-12-14T16:30:00Z"), shanghai))
        assertEquals("2026-12-14", LocalLifeDates.today(Instant.parse("2026-12-15T07:30:00Z"), losAngeles))
    }

    @Test
    fun scheduleUsesLocalDayForUtcAndOffsetInstants() {
        assertEquals("2026-12-15", LocalLifeDates.scheduleDay("2026-12-14T16:30:00Z", shanghai))
        assertEquals("2026-12-14", LocalLifeDates.scheduleDay("2026-12-15T07:30:00Z", losAngeles))
        assertEquals("2026-12-15", LocalLifeDates.scheduleDay("2026-12-14T18:30:00+02:00", shanghai))
    }

    @Test
    fun legacyLocalDateTimeKeepsItsCalendarDay() {
        assertEquals("2026-12-15", LocalLifeDates.scheduleDay("2026-12-15T10:00:00", shanghai))
    }
}

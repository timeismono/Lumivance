package com.lumivance.app.hybrid

import org.json.JSONObject
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class HostBridgeSchemaTest {
    @Test
    fun acceptsPingAndSafePage() {
        assertTrue(HostBridgeSchema.validate("ping", JSONObject()))
        assertTrue(HostBridgeSchema.validate("pageChanged", JSONObject().put("page", "today")))
    }

    @Test
    fun acceptsTodayProjection() {
        assertTrue(HostBridgeSchema.validate("queryProjection", JSONObject().put("resource", "today")))
        assertFalse(HostBridgeSchema.validate("queryProjection", JSONObject().put("resource", "all")))
    }

    @Test
    fun rejectsTraversalPageAndUnknownType() {
        assertFalse(HostBridgeSchema.validate("pageChanged", JSONObject().put("page", "../etc")))
        assertFalse(HostBridgeSchema.validate("eval", JSONObject()))
    }

    @Test
    fun rejectsSecretBearingCapabilityParams() {
        val json = JSONObject()
            .put("capabilityId", "todo.create")
            .put("params", JSONObject().put("api_key", "x").put("title", "a"))
        assertFalse(HostBridgeSchema.validate("capabilityIntent", json))
    }

    @Test
    fun acceptsCapabilityWithoutSecrets() {
        val json = JSONObject()
            .put("capabilityId", "todo.create")
            .put("params", JSONObject().put("title", "buy milk"))
        assertTrue(HostBridgeSchema.validate("capabilityIntent", json))
    }

    @Test
    fun rejectsUnknownCapability() {
        val json = JSONObject()
            .put("capabilityId", "shell.exec")
            .put("params", JSONObject())
        assertFalse(HostBridgeSchema.validate("capabilityIntent", json))
    }
}

package com.lumivance.app.hybrid

import org.json.JSONArray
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
    fun acceptsAgentStudioApprovalsProjections() {
        assertTrue(HostBridgeSchema.validate("queryProjection", JSONObject().put("resource", "agent")))
        assertTrue(HostBridgeSchema.validate("queryProjection", JSONObject().put("resource", "studio")))
        assertTrue(HostBridgeSchema.validate("queryProjection", JSONObject().put("resource", "approvals")))
        assertTrue(
            HostBridgeSchema.validate(
                "agent",
                JSONObject().put("action", "createFromGoal").put("goal", "学习计划"),
            ),
        )
        assertTrue(
            HostBridgeSchema.validate(
                "studio",
                JSONObject().put("action", "proposeAi").put("requirement", "钓鱼日志"),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "agent",
                JSONObject().put("action", "shell"),
            ),
        )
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

    @Test
    fun acceptsVoiceActions() {
        assertTrue(HostBridgeSchema.validate("voiceSession", JSONObject().put("action", "toggle")))
        assertFalse(HostBridgeSchema.validate("voiceSession", JSONObject().put("action", "exec")))
    }

    @Test
    fun acceptsOpenIdentity() {
        assertTrue(HostBridgeSchema.validate("openIdentity", JSONObject()))
    }

    @Test
    fun acceptsSafeSandboxPlan() {
        val plan = JSONObject()
            .put("schemaVersion", "0.1.0")
            .put("planId", "x")
            .put(
                "components",
                JSONArray().put(
                    JSONObject()
                        .put("type", "title")
                        .put("props", JSONObject().put("text", "hi")),
                ),
            )
        assertTrue(
            HostBridgeSchema.validate(
                "openGenerativeSandbox",
                JSONObject().put("plan", plan),
            ),
        )
    }

    @Test
    fun rejectsSandboxPlanWithAction() {
        val plan = JSONObject()
            .put("schemaVersion", "0.1.0")
            .put(
                "components",
                JSONArray().put(
                    JSONObject()
                        .put("type", "title")
                        .put("action", JSONObject().put("capabilityId", "todo.create"))
                        .put("props", JSONObject().put("text", "hi")),
                ),
            )
        assertFalse(
            HostBridgeSchema.validate(
                "openGenerativeSandbox",
                JSONObject().put("plan", plan),
            ),
        )
    }

    @Test
    fun acceptsAssistantStreamSendAndCancel() {
        assertTrue(
            HostBridgeSchema.validate(
                "assistantStream",
                JSONObject().put("text", "hello"),
            ),
        )
        assertTrue(
            HostBridgeSchema.validate(
                "assistantStream",
                JSONObject().put("action", "cancel"),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "assistantStream",
                JSONObject().put("action", "exec"),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "assistantStream",
                JSONObject().put("text", ""),
            ),
        )
    }

    @Test
    fun acceptsModelCenterReadActionsOnly() {
        assertTrue(
            HostBridgeSchema.validate(
                "modelCenter",
                JSONObject().put("action", "listProviders"),
            ),
        )
        assertTrue(
            HostBridgeSchema.validate(
                "modelCenter",
                JSONObject().put("action", "usage"),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "modelCenter",
                JSONObject().put("action", "addProvider"),
            ),
        )
    }

    @Test
    fun acceptsAssistantSendWithStreamFlag() {
        assertTrue(
            HostBridgeSchema.validate(
                "assistantSend",
                JSONObject().put("text", "hi").put("stream", true),
            ),
        )
    }

    @Test
    fun acceptsPersonalConfigActions() {
        assertTrue(
            HostBridgeSchema.validate(
                "personalConfig",
                JSONObject().put("action", "get"),
            ),
        )
        assertTrue(
            HostBridgeSchema.validate(
                "personalConfig",
                JSONObject()
                    .put("action", "design")
                    .put("requirement", "换成深海蓝主题"),
            ),
        )
        assertTrue(
            HostBridgeSchema.validate(
                "personalConfig",
                JSONObject()
                    .put("action", "saveDraft")
                    .put("patch", JSONObject().put("themeMode", "dark")),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "personalConfig",
                JSONObject().put("action", "eval"),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "personalConfig",
                JSONObject()
                    .put("action", "design")
                    .put("requirement", "x".repeat(2001)),
            ),
        )
    }
    @Test
    fun albumActionsAreStrictlyValidated() {
        assertTrue(HostBridgeSchema.validate("album", JSONObject().put("action", "pick")))
        val id = java.util.UUID.randomUUID().toString()
        assertTrue(
            HostBridgeSchema.validate("album", JSONObject().put("action", "delete").put("id", id)),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "album",
                JSONObject().put("action", "delete").put("id", "../../index"),
            ),
        )
        assertFalse(HostBridgeSchema.validate("album", JSONObject().put("action", "uploadAll")))
    }
    @Test
    fun phoneCallSettingsOnlyCarriesBoolean() {
        assertTrue(
            HostBridgeSchema.validate(
                "phoneCallSettings",
                JSONObject().put("type", "phoneCallSettings").put("action", "get"),
            ),
        )
        assertTrue(
            HostBridgeSchema.validate(
                "phoneCallSettings",
                JSONObject().put("type", "phoneCallSettings")
                    .put("action", "set").put("enabled", true),
            ),
        )
        // Numbers/contacts must never cross this bridge message.
        assertFalse(
            HostBridgeSchema.validate(
                "phoneCallSettings",
                JSONObject().put("type", "phoneCallSettings")
                    .put("action", "set").put("enabled", true).put("number", "13800138000"),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "phoneCallSettings",
                JSONObject().put("type", "phoneCallSettings")
                    .put("action", "set").put("enabled", "yes"),
            ),
        )
        assertFalse(
            HostBridgeSchema.validate(
                "phoneCallSettings",
                JSONObject().put("type", "phoneCallSettings").put("action", "dial"),
            ),
        )
    }
}

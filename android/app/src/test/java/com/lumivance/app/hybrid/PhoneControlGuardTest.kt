package com.lumivance.app.hybrid

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PhoneControlGuardTest {
    private fun node(
        text: String = "",
        clickable: Boolean = true,
        editable: Boolean = false,
        password: Boolean = false,
        pkg: String = "com.example.app",
    ) = ScreenNodeInfo(
        id = "0.1", text = text, clickable = clickable,
        editable = editable, password = password, packageName = pkg,
    )

    @Test
    fun passwordFieldIsSensitiveAndNeverInputTarget() {
        val pwd = node(text = "支付密码", editable = true, password = true)
        assertTrue(PhoneControlGuard.isSensitiveField(pwd))
        assertNull(PhoneControlGuard.findInputField(listOf(pwd)))
        assertTrue(PhoneControlGuard.hasSensitiveField(listOf(pwd)))
    }

    @Test
    fun verificationCodeFieldIsSensitiveByLabel() {
        val code = node(text = "请输入验证码", editable = true)
        assertTrue(PhoneControlGuard.isSensitiveField(code))
    }

    @Test
    fun paymentButtonsAreBlocked() {
        assertTrue(PhoneControlGuard.isPaymentAction(node("确认支付")))
        assertTrue(PhoneControlGuard.isPaymentAction(node("立即转账")))
        assertTrue(PhoneControlGuard.isPaymentText("点击确认付款"))
        assertFalse(PhoneControlGuard.isPaymentAction(node("Wi-Fi")))
        assertFalse(PhoneControlGuard.isPaymentAction(node("发送")))
    }

    @Test
    fun bankingAndPaymentAppsAreReadOnly() {
        assertTrue(PhoneControlGuard.isBlockedPackage("com.eg.android.AlipayGphone"))
        assertTrue(PhoneControlGuard.isBlockedPackage("com.tencent.mm"))
        assertTrue(PhoneControlGuard.isBlockedPackage("com.icbc"))
        assertFalse(PhoneControlGuard.isBlockedPackage("com.android.settings"))
        assertEquals(
            PhoneControlGuard.ScreenRisk.BLOCKED_APP,
            PhoneControlGuard.screenRisk("com.eg.android.AlipayGphone", listOf(node("余额"))),
        )
    }

    @Test
    fun paymentScreenRiskDetected() {
        val nodes = listOf(node("订单金额"), node("确认支付"))
        assertEquals(
            PhoneControlGuard.ScreenRisk.PAYMENT_SCREEN,
            PhoneControlGuard.screenRisk("com.taobao.taobao", nodes),
        )
    }

    @Test
    fun redactMasksPhoneIdAndBankCard() {
        assertEquals("138****5678", PhoneControlGuard.redact("13812345678"))
        assertTrue(PhoneControlGuard.redact("110101199001011234").contains("**********"))
        val card = PhoneControlGuard.redact("6222021234567890123")
        assertTrue(card.startsWith("6222"))
        assertTrue(card.endsWith("0123"))
        assertFalse(card.contains("1234567890"))
    }

    @Test
    fun findTargetExactThenContainsPreferClickable() {
        val nodes = listOf(
            node("Wi-Fi", clickable = false),
            node("Wi-Fi 和移动网络", clickable = true),
            node("蓝牙", clickable = true),
        )
        assertEquals("Wi-Fi", PhoneControlGuard.findTarget(nodes, "Wi-Fi")?.label)
        assertEquals("蓝牙", PhoneControlGuard.findTarget(nodes, "蓝牙")?.label)
        assertNull(PhoneControlGuard.findTarget(nodes, "不存在的入口"))
    }

    @Test
    fun plannerOpenThenClick() {
        val steps = PhoneControlPlanner.parse("打开设置，然后点击 Wi-Fi")
        assertEquals(2, steps?.size)
        assertEquals(ControlStepKind.OPEN_APP, steps?.get(0)?.kind)
        assertEquals("设置", steps?.get(0)?.target)
        assertEquals(ControlStepKind.CLICK, steps?.get(1)?.kind)
        assertEquals("Wi-Fi", steps?.get(1)?.target)
    }

    @Test
    fun plannerOpenClickNoSeparator() {
        val steps = PhoneControlPlanner.parse("帮我打开设置点蓝牙")
        assertEquals(listOf("设置", "蓝牙"), steps?.map { it.target })
    }

    @Test
    fun plannerMessageFlow() {
        val steps = PhoneControlPlanner.parse("打开微信，给妈妈发消息说我晚点回")
        assertEquals(
            listOf(
                ControlStepKind.OPEN_APP, ControlStepKind.CLICK,
                ControlStepKind.INPUT, ControlStepKind.CLICK,
            ),
            steps?.map { it.kind },
        )
        assertEquals("我晚点回", steps?.get(2)?.text)
        assertEquals("发送", steps?.get(3)?.target)
    }

    @Test
    fun plannerRejectsQuestionsAndNegatives() {
        assertNull(PhoneControlPlanner.parse("怎么打开设置"))
        assertNull(PhoneControlPlanner.parse("不要打开微信"))
        assertNull(PhoneControlPlanner.parse("今天天气怎么样"))
        assertFalse(PhoneControlPlanner.looksLikeControlRequest("今天天气怎么样"))
        assertTrue(PhoneControlPlanner.looksLikeControlRequest("打开设置，然后点击 Wi-Fi"))
    }

    @Test
    fun plannerInputScrollBackHome() {
        assertEquals(
            ControlStepKind.INPUT,
            PhoneControlPlanner.parse("输入「你好，明天见」")?.get(0)?.kind,
        )
        assertEquals("你好，明天见", PhoneControlPlanner.parse("输入「你好，明天见」")?.get(0)?.text)
        assertEquals(ControlStepKind.SCROLL_DOWN, PhoneControlPlanner.parse("下滑")?.get(0)?.kind)
        assertEquals(ControlStepKind.BACK, PhoneControlPlanner.parse("返回")?.get(0)?.kind)
        assertEquals(ControlStepKind.HOME, PhoneControlPlanner.parse("回到主页")?.get(0)?.kind)
    }
}

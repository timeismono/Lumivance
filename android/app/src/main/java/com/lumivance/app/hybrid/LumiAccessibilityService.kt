package com.lumivance.app.hybrid

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.ComponentName
import android.content.Context
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Rect
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Lumi phone control: read the current window's node tree and, only after
 * explicit per-step approval, tap / long-press / type / scroll.
 *
 * Safety shape:
 * - Default off: the user must enable this service in system settings.
 * - No screenshots, no notification reading (event types are window-only,
 *   and events are not even consumed — snapshots are taken on demand
 *   during an approved task).
 * - Password fields are blanked in snapshots and never typed into;
 *   payment buttons and banking/payment apps are blocked by
 *   [PhoneControlGuard] before any action is proposed.
 * - Approval card and stop pill are accessibility overlays, so they work
 *   above other apps and the user can stop at any moment.
 */
class LumiAccessibilityService : AccessibilityService() {

    private var windowManager: WindowManager? = null
    private var overlayView: View? = null
    private var stopView: View? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        windowManager = getSystemService(WindowManager::class.java)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Intentionally not consumed: Lumi only reads the screen on demand
        // during a user-approved task, never in the background.
    }

    override fun onInterrupt() {
        PhoneControlController.onServiceInterrupted()
    }

    override fun onDestroy() {
        hideOverlays()
        if (instance === this) instance = null
        PhoneControlController.onServiceGone()
        super.onDestroy()
    }

    // ---- screen snapshot -------------------------------------------------

    data class Snapshot(val packageName: String, val nodes: List<ScreenNodeInfo>)

    fun snapshot(): Snapshot? {
        val root = rootInActiveWindow ?: return null
        val pkg = root.packageName?.toString().orEmpty()
        val out = mutableListOf<ScreenNodeInfo>()
        walk(root, "0", pkg, 0, out)
        return Snapshot(pkg, out)
    }

    private fun walk(
        node: AccessibilityNodeInfo,
        path: String,
        pkg: String,
        depth: Int,
        out: MutableList<ScreenNodeInfo>,
    ) {
        if (out.size >= MAX_NODES || depth > MAX_DEPTH) return
        val rect = Rect()
        node.getBoundsInScreen(rect)
        val isPassword = node.isPassword
        out += ScreenNodeInfo(
            id = path,
            // Never read password content, even into a snapshot.
            text = if (isPassword) "" else node.text?.toString().orEmpty(),
            contentDescription = node.contentDescription?.toString().orEmpty(),
            className = node.className?.toString().orEmpty(),
            packageName = node.packageName?.toString() ?: pkg,
            clickable = node.isClickable,
            longClickable = node.isLongClickable,
            editable = node.isEditable,
            password = isPassword,
            scrollable = node.isScrollable,
            enabled = node.isEnabled,
            bounds = "${rect.left},${rect.top},${rect.right},${rect.bottom}",
        )
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            walk(child, "$path.$i", pkg, depth + 1, out)
        }
    }

    private fun nodeAtPath(path: String): AccessibilityNodeInfo? {
        var node = rootInActiveWindow ?: return null
        val parts = path.split(".").drop(1)
        for (part in parts) {
            val index = part.toIntOrNull() ?: return null
            node = node.getChild(index) ?: return null
        }
        return node
    }

    // ---- actions (only called after approval + guard checks) ------------

    fun clickNode(nodeId: String): Boolean {
        var node = nodeAtPath(nodeId) ?: return false
        // Walk up to a clickable ancestor when the label itself is not.
        var hops = 0
        while (!node.isClickable && hops < 6) {
            node = node.parent ?: break
            hops++
        }
        if (node.isClickable && node.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
            return true
        }
        val rect = Rect()
        node.getBoundsInScreen(rect)
        if (rect.isEmpty) return false
        return tap(rect.centerX().toFloat(), rect.centerY().toFloat(), longPress = false)
    }

    fun longClickNode(nodeId: String): Boolean {
        val node = nodeAtPath(nodeId) ?: return false
        if (node.isLongClickable &&
            node.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK)
        ) {
            return true
        }
        val rect = Rect()
        node.getBoundsInScreen(rect)
        if (rect.isEmpty) return false
        return tap(rect.centerX().toFloat(), rect.centerY().toFloat(), longPress = true)
    }

    fun setText(nodeId: String, text: String): Boolean {
        val node = nodeAtPath(nodeId) ?: return false
        if (node.isPassword) return false // hard rule, re-checked at execution
        node.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
        val args = Bundle().apply {
            putCharSequence(
                AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                text,
            )
        }
        return node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun scroll(down: Boolean): Boolean {
        val root = rootInActiveWindow ?: return false
        val scrollable = findScrollable(root)
        if (scrollable != null) {
            val action = if (down) {
                AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
            } else {
                AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
            }
            if (scrollable.performAction(action)) return true
        }
        // Gesture fallback: swipe through the middle of the screen.
        val metrics = resources.displayMetrics
        val x = metrics.widthPixels / 2f
        val y1 = metrics.heightPixels * if (down) 0.72f else 0.32f
        val y2 = metrics.heightPixels * if (down) 0.32f else 0.72f
        val path = Path().apply { moveTo(x, y1); lineTo(x, y2) }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 320))
            .build()
        return dispatchGesture(gesture, null, null)
    }

    private fun findScrollable(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        if (node.isScrollable) return node
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            findScrollable(child)?.let { return it }
        }
        return null
    }

    fun globalBack(): Boolean = performGlobalAction(GLOBAL_ACTION_BACK)
    fun globalHome(): Boolean = performGlobalAction(GLOBAL_ACTION_HOME)

    private fun tap(x: Float, y: Float, longPress: Boolean): Boolean {
        val path = Path().apply { moveTo(x, y) }
        val gesture = GestureDescription.Builder()
            .addStroke(
                GestureDescription.StrokeDescription(
                    path, 0, if (longPress) 650 else 60,
                ),
            )
            .build()
        return dispatchGesture(gesture, null, null)
    }

    // ---- overlays: approval card + stop pill -----------------------------

    fun showApproval(
        title: String,
        body: String,
        approveLabel: String,
        onApprove: () -> Unit,
        onReject: () -> Unit,
        onStop: () -> Unit,
    ) {
        hideApproval()
        val ctx = this
        fun dp(v: Float) = Ll4NativeStyle.dp(ctx, v)
        val card = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.PAPER, 27f)
            setPadding(dp(22f), dp(20f), dp(22f), dp(18f))
            elevation = dp(10f).toFloat()
        }
        card.addView(TextView(ctx).apply {
            text = title
            textSize = 21f
            typeface = Ll4NativeStyle.serif()
            setTextColor(Ll4NativeStyle.INK)
        })
        card.addView(TextView(ctx).apply {
            text = body
            textSize = 15f
            setTextColor(Ll4NativeStyle.INK)
            setLineSpacing(0f, 1.4f)
            background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.SOFT, 18f)
            setPadding(dp(14f), dp(12f), dp(14f), dp(12f))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(12f) }
        })
        card.addView(TextView(ctx).apply {
            text = "每一步都要你确认。点「停止任务」随时终止，Lumi 不会自己继续。"
            textSize = 12f
            setTextColor(Ll4NativeStyle.MUTED)
            setPadding(0, dp(10f), 0, 0)
        })
        val actions = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(14f), 0, 0)
        }
        val reject = Button(ctx).apply {
            text = "拒绝"
            contentDescription = "拒绝这一步"
            Ll4NativeStyle.styleSecondary(this)
            setOnClickListener { hideApproval(); onReject() }
        }
        val approve = Button(ctx).apply {
            text = approveLabel
            contentDescription = approveLabel
            Ll4NativeStyle.stylePrimary(this)
            setOnClickListener { hideApproval(); onApprove() }
        }
        actions.addView(reject, LinearLayout.LayoutParams(0, dp(52f), 1f).apply {
            marginEnd = dp(10f)
        })
        actions.addView(approve, LinearLayout.LayoutParams(0, dp(52f), 1f))
        card.addView(actions)
        card.addView(Button(ctx).apply {
            text = "停止任务"
            contentDescription = "停止整个手机操控任务"
            setTextColor(0xFF9C3B2E.toInt())
            setBackgroundColor(0)
            isAllCaps = false
            textSize = 14f
            minHeight = dp(48f)
            setOnClickListener { hideOverlays(); onStop() }
        })

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.BOTTOM
            y = dp(18f)
            horizontalMargin = 0.04f
        }
        runCatching {
            windowManager?.addView(card, params)
            overlayView = card
        }
    }

    fun showStopPill(onStop: () -> Unit) {
        hideStopPill()
        val ctx = this
        fun dp(v: Float) = Ll4NativeStyle.dp(ctx, v)
        val pill = Button(ctx).apply {
            text = "● Lumi 操控中 · 停止"
            contentDescription = "Lumi 正在操控手机，点按停止"
            setTextColor(Ll4NativeStyle.WHITE)
            background = Ll4NativeStyle.rounded(ctx, Ll4NativeStyle.HERO, 999f)
            isAllCaps = false
            textSize = 14f
            setPadding(dp(18f), dp(10f), dp(18f), dp(10f))
            minHeight = dp(48f)
            elevation = dp(8f).toFloat()
            setOnClickListener { hideOverlays(); onStop() }
        }
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dp(36f)
        }
        runCatching {
            windowManager?.addView(pill, params)
            stopView = pill
        }
    }

    fun hideApproval() {
        overlayView?.let { runCatching { windowManager?.removeView(it) } }
        overlayView = null
    }

    fun hideStopPill() {
        stopView?.let { runCatching { windowManager?.removeView(it) } }
        stopView = null
    }

    fun hideOverlays() {
        hideApproval()
        hideStopPill()
    }

    companion object {
        private const val MAX_NODES = 500
        private const val MAX_DEPTH = 40

        @Volatile
        var instance: LumiAccessibilityService? = null
            private set

        fun isEnabled(context: Context): Boolean {
            val expected = ComponentName(
                context, LumiAccessibilityService::class.java,
            ).flattenToString()
            val enabled = Settings.Secure.getString(
                context.contentResolver,
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
            ) ?: return false
            return enabled.split(':').any {
                it.equals(expected, ignoreCase = true) ||
                    it.endsWith("/.hybrid.LumiAccessibilityService") ||
                    it.endsWith("/com.lumivance.app.hybrid.LumiAccessibilityService")
            }
        }
    }
}

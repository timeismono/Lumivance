package com.lumivance.app.data

import android.content.Context
import org.json.JSONArray

/** Personal Experience (E1/E2) — local overlay; does not delete module data. */
class LocalExperienceStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.experience", Context.MODE_PRIVATE)

    enum class ThemeMode { SYSTEM, LIGHT, DARK }
    enum class Density { COMFORTABLE, COMPACT }

    fun themeMode(): ThemeMode =
        when (prefs.getString(KEY_THEME, "system")) {
            "light" -> ThemeMode.LIGHT
            "dark" -> ThemeMode.DARK
            else -> ThemeMode.SYSTEM
        }

    fun setThemeMode(mode: ThemeMode) {
        val v = when (mode) {
            ThemeMode.LIGHT -> "light"
            ThemeMode.DARK -> "dark"
            ThemeMode.SYSTEM -> "system"
        }
        prefs.edit().putString(KEY_THEME, v).apply()
    }

    fun density(): Density =
        if (prefs.getString(KEY_DENSITY, "comfortable") == "compact") Density.COMPACT
        else Density.COMFORTABLE

    fun setDensity(density: Density) {
        prefs.edit()
            .putString(
                KEY_DENSITY,
                if (density == Density.COMPACT) "compact" else "comfortable",
            )
            .apply()
    }

    fun highContrast(): Boolean = prefs.getBoolean(KEY_HIGH_CONTRAST, false)

    fun setHighContrast(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_HIGH_CONTRAST, enabled).apply()
    }

    fun navOrder(): List<String> {
        val raw = prefs.getString(KEY_NAV_ORDER, null)
        if (raw.isNullOrBlank()) return DEFAULT_NAV.toList()
        val arr = JSONArray(raw)
        val order = (0 until arr.length()).map { arr.getString(it) }.toMutableList()
        DEFAULT_NAV.forEach { if (!order.contains(it)) order.add(it) }
        return order.distinct()
    }

    fun setNavOrder(order: List<String>) {
        val merged = order.toMutableList()
        DEFAULT_NAV.forEach { if (!merged.contains(it)) merged.add(it) }
        val arr = JSONArray()
        merged.distinct().forEach { arr.put(it) }
        prefs.edit().putString(KEY_NAV_ORDER, arr.toString()).apply()
    }

    fun moveNavUp(navId: String) {
        val order = navOrder().toMutableList()
        val i = order.indexOf(navId)
        if (i <= 0) return
        val tmp = order[i - 1]
        order[i - 1] = order[i]
        order[i] = tmp
        setNavOrder(order)
    }

    fun moveNavDown(navId: String) {
        val order = navOrder().toMutableList()
        val i = order.indexOf(navId)
        if (i < 0 || i >= order.lastIndex) return
        val tmp = order[i + 1]
        order[i + 1] = order[i]
        order[i] = tmp
        setNavOrder(order)
    }

    fun hiddenNav(): Set<String> {
        val arr = JSONArray(prefs.getString(KEY_HIDDEN, "[]"))
        return (0 until arr.length())
            .map { arr.getString(it) }
            .filter { it != PROTECTED_ME }
            .toSet()
    }

    fun setHidden(navId: String, hidden: Boolean) {
        if (navId == PROTECTED_ME) return
        val set = hiddenNav().toMutableSet()
        if (hidden) set.add(navId) else set.remove(navId)
        val arr = JSONArray()
        set.forEach { arr.put(it) }
        prefs.edit().putString(KEY_HIDDEN, arr.toString()).apply()
    }

    fun isHidden(navId: String): Boolean = hiddenNav().contains(navId)

    fun homeSections(): List<String> {
        val raw = prefs.getString(KEY_HOME, null) ?: return DEFAULT_HOME.toList()
        val arr = JSONArray(raw)
        val list = (0 until arr.length()).map { arr.getString(it) }
        return list.ifEmpty { DEFAULT_HOME.toList() }
    }

    fun setHomeSections(sections: List<String>) {
        val arr = JSONArray()
        sections.ifEmpty { DEFAULT_HOME.toList() }.forEach { arr.put(it) }
        prefs.edit().putString(KEY_HOME, arr.toString()).apply()
    }

    fun resetToDefaults() {
        prefs.edit().clear().apply()
    }

    companion object {
        const val PROTECTED_ME = "nav.me"
        val DEFAULT_NAV = listOf(
            "nav.today",
            "nav.life",
            "nav.assistant",
            "nav.memory",
            "nav.me",
        )
        val DEFAULT_HOME = listOf("greeting", "suggestions", "todos", "schedules")
        private const val KEY_THEME = "themeMode"
        private const val KEY_DENSITY = "density"
        private const val KEY_HIGH_CONTRAST = "highContrast"
        private const val KEY_NAV_ORDER = "navOrder"
        private const val KEY_HIDDEN = "hiddenNav"
        private const val KEY_HOME = "homeSections"
    }
}

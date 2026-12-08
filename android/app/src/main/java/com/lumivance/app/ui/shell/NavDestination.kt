package com.lumivance.app.ui.shell

enum class NavDestination(
    val id: String,
    val label: String,
) {
    Today("nav.today", "今天"),
    Life("nav.life", "生活"),
    Assistant("nav.assistant", "助手"),
    Memory("nav.memory", "记忆"),
    Me("nav.me", "我的"),
}

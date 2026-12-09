package com.lumivance.app.data

data class LocalSuggestion(
    val id: String,
    val title: String,
    val reason: String,
)

object LocalSuggest {
    fun forToday(
        life: LocalLifeStore,
        home: LocalHomeStore,
        memory: LocalMemoryStore,
        personal: LocalPersonalStore,
    ): List<LocalSuggestion> {
        val out = mutableListOf<LocalSuggestion>()
        if (life.todayTodos().none { !it.done }) {
            out += LocalSuggestion(
                "s-todo-empty",
                "今天还没有待办",
                "在「今天」添加，或经助手审批写入",
            )
        }
        val openShop = home.listShopping().count { !it.done }
        if (openShop >= 3) {
            out += LocalSuggestion(
                "s-shop-batch",
                "采购清单有 $openShop 项未完成",
                "可与今日行程合并安排",
            )
        }
        if (!memory.isEnabled()) {
            out += LocalSuggestion(
                "s-memory-off",
                "长期记忆仍关闭",
                "需要跨会话偏好时再显式开启",
            )
        }
        if (personal.listInterests().isNotEmpty() && personal.listDiaries().isEmpty()) {
            out += LocalSuggestion(
                "s-diary-interest",
                "兴趣可写成短日记",
                "私人资料便于日后回顾",
            )
        }
        return out
    }
}

package com.lumivance.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** Single-person household + shopping list (local). No multi-user share. */
class LocalHomeStore(context: Context) {
    private val prefs = context.getSharedPreferences("lumivance.home", Context.MODE_PRIVATE)

    data class ShoppingItem(
        val id: String,
        val title: String,
        val qty: String?,
        val done: Boolean,
    )

    fun displayName(): String = prefs.getString(KEY_NAME, "我的居家") ?: "我的居家"

    fun setDisplayName(name: String) {
        prefs.edit().putString(KEY_NAME, name.trim().ifBlank { "我的居家" }).apply()
    }

    fun sharingMode(): String = "single_local"

    fun listShopping(): List<ShoppingItem> {
        val arr = JSONArray(prefs.getString(KEY_SHOPPING, "[]"))
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            ShoppingItem(
                id = o.getString("id"),
                title = o.getString("title"),
                qty = o.optString("qty").ifBlank { null },
                done = o.optBoolean("done", false),
            )
        }
    }

    fun addShopping(title: String, qty: String? = null): ShoppingItem {
        val item = ShoppingItem(UUID.randomUUID().toString(), title.trim(), qty, false)
        save(listOf(item) + listShopping())
        return item
    }

    fun setDone(id: String, done: Boolean) {
        save(listShopping().map { if (it.id == id) it.copy(done = done) else it })
    }

    fun delete(id: String) {
        save(listShopping().filterNot { it.id == id })
    }

    private fun save(items: List<ShoppingItem>) {
        val arr = JSONArray()
        items.forEach {
            arr.put(
                JSONObject()
                    .put("id", it.id)
                    .put("title", it.title)
                    .put("qty", it.qty)
                    .put("done", it.done),
            )
        }
        prefs.edit().putString(KEY_SHOPPING, arr.toString()).apply()
    }

    companion object {
        private const val KEY_NAME = "displayName"
        private const val KEY_SHOPPING = "shopping"
    }
}

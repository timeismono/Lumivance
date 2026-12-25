package com.lumivance.app.hybrid

import com.lumivance.app.data.LocalAlbumStore
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.data.LocalHomeStore
import com.lumivance.app.data.LocalLifeStore
import com.lumivance.app.data.LocalMemoryStore
import com.lumivance.app.data.LocalModulesStore
import com.lumivance.app.data.LocalPersonalStore
import com.lumivance.app.data.LocalSensitiveStore
import com.lumivance.app.data.LocalSuggest
import com.lumivance.app.identity.IdentitySessionState
import com.lumivance.app.identity.LocalLockStore
import com.lumivance.app.identity.OnboardingStore
import com.lumivance.app.identity.SecureSessionStore
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * Read-only projections for Living Light App Shell (U02).
 * Never includes tokens/secrets.
 */
object ShellProjections {
    private const val MAX = 40
    private const val ALBUM_MAX = 200

    fun today(
        lifeStore: LocalLifeStore,
        home: LocalHomeStore,
        memory: LocalMemoryStore,
        personal: LocalPersonalStore,
        session: SecureSessionStore.Session?,
    ): JSONObject {
        val zone = ZoneId.systemDefault()
        val now = Instant.now().atZone(zone)
        val dayKey = now.toLocalDate().toString()
        val dateLabel = DateTimeFormatter.ofPattern("M月d日 · EEEE", Locale.CHINA).format(now)
        val hour = now.hour
        val greet = when {
            hour < 5 -> "夜深了"
            hour < 11 -> "早上好"
            hour < 14 -> "中午好"
            hour < 18 -> "下午好"
            else -> "晚上好"
        }
        val displayName = when {
            session == null -> null
            session.kind == "guest" -> "访客"
            else -> "朋友"
        }
        val base = LifeProjection.today(lifeStore)
        val suggestions = JSONArray()
        LocalSuggest.forToday(lifeStore, home, memory, personal).take(5).forEach { s ->
            suggestions.put(
                JSONObject()
                    .put("id", s.id)
                    .put("title", s.title)
                    .put("reason", s.reason)
                    .put("source", "local_rules"),
            )
        }
        return base
            .put("resource", "today")
            .put("dateLabel", dateLabel)
            .put("greeting", greet)
            .put("displayName", displayName)
            .put("authKind", session?.kind ?: "none")
            .put("suggestions", suggestions)
            .put("voiceReady", true)
            .put("voiceNote", "语音需你主动开始；无麦/无 ASR 时会诚实降级，不会伪装听麦")
    }

    fun life(
        lifeStore: LocalLifeStore,
        home: LocalHomeStore,
        sensitive: LocalSensitiveStore,
        modules: LocalModulesStore,
        personal: LocalPersonalStore,
    ): JSONObject {
        val dayKey = Instant.now().atZone(ZoneId.systemDefault()).toLocalDate().toString()
        val openTodos = lifeStore.todayTodos(dayKey).count { !it.done }
        val shopOpen = home.listShopping().count { !it.done }
        val expenses = sensitive.listExpenses().size
        val health = sensitive.listHealth().size
        val interests = personal.listInterests().size

        fun mod(
            id: String,
            title: String,
            category: String,
            available: Boolean,
            subtitle: String,
            version: String = "local-1",
            permissions: List<String> = emptyList(),
            ownerScope: String = "personal",
        ): JSONObject = JSONObject()
            .put("moduleId", id)
            .put("title", title)
            .put("icon", id)
            .put("availability", if (available) "available" else "unavailable")
            .put("version", version)
            .put("permissions", JSONArray(permissions))
            .put("ownerScope", ownerScope)
            .put("displayConfig", JSONObject().put("category", category).put("subtitle", subtitle))
            .put("route", "module:$id")

        val registry = JSONArray()
            .put(
                mod(
                    "calendar",
                    "日程与待办",
                    "日程",
                    true,
                    if (openTodos > 0) "今天 · $openTodos 件未完成" else "今天暂无待办",
                    permissions = listOf("life.read", "life.write"),
                ),
            )
            .put(
                mod(
                    "home",
                    "居家管理",
                    "家庭",
                    true,
                    if (shopOpen > 0) "采购 · $shopOpen 项" else "采购清单为空",
                    permissions = listOf("home.read"),
                ),
            )
            .put(
                mod(
                    "wallet",
                    "财务记录",
                    "财务",
                    true,
                    if (expenses > 0) "本机 $expenses 笔" else "尚无记账",
                    permissions = listOf("sensitive.finance"),
                ),
            )
            .put(
                mod(
                    "heart",
                    "健康记录",
                    "健康",
                    true,
                    if (health > 0) "本机 $health 条" else "尚无指标",
                    permissions = listOf("sensitive.health"),
                ),
            )
            .put(
                mod(
                    "family",
                    "家庭生活",
                    "家庭",
                    false,
                    "共享家庭空间未实现",
                ),
            )
            .put(
                mod(
                    "travel-atlas", "旅迹星球", "兴趣", true, "在私人地球上收藏旅行照片",
                ),
            )
            .put(
                mod(
                    "travel",
                    "旅行与兴趣",
                    "兴趣",
                    interests > 0 || true,
                    if (interests > 0) "$interests 个兴趣标签" else "可添加兴趣标签",
                    permissions = listOf("personal.read"),
                ),
            )
            .put(
                mod(
                    "studio",
                    "Studio 创造",
                    "创造",
                    false,
                    "完整 Studio 属后续阶段 · 入口已预留",
                    version = "contract-u05",
                ),
            )

        modules.list().forEach { m ->
            registry.put(
                mod(
                    m.id,
                    m.displayName,
                    "私人",
                    m.status == "active",
                    "个人模块 · ${m.status}",
                    version = "user-local",
                    ownerScope = "user_module",
                ),
            )
        }

        return JSONObject()
            .put("type", "projection")
            .put("resource", "life")
            .put("modules", registry)
            .put("filters", JSONArray(listOf("全部", "家庭", "健康", "兴趣", "私人")))
            .put("overview", JSONObject()
                .put("demoBudget", false)
                .put("note", "预算进度仅在有真实财务数据时显示；当前不展示演示金额"))
    }

    fun memory(
        personal: LocalPersonalStore,
        memory: LocalMemoryStore,
        albumStore: LocalAlbumStore? = null,
    ): JSONObject {
        val diaries = JSONArray()
        personal.listDiaries().take(MAX).forEach { d ->
            diaries.put(
                JSONObject()
                    .put("id", d.id)
                    .put("title", d.title)
                    .put("createdAt", d.createdAt)
                    .put("body", d.body.take(280))
                    .put("kind", "user_diary"),
            )
        }
        // Real device-local photos only. Legacy album metadata hints (no
        // bitmap behind them) are no longer projected as if they were photos.
        // URLs resolve through AlbumAssetHandler for the current space only;
        // no base64 and no file/content URIs cross into the Web layer.
        val album = JSONArray()
        albumStore?.list()?.take(ALBUM_MAX)?.forEach { p ->
            album.put(
                JSONObject()
                    .put("id", p.id)
                    .put("caption", p.name)
                    .put("createdAt", p.createdAt)
                    .put("width", p.width)
                    .put("height", p.height)
                    .put("size", p.size)
                    .put("thumbUrl", "/album/${p.id}/thumb.jpg")
                    .put("fullUrl", "/album/${p.id}/full.jpg")
                    .put("kind", "album_photo"),
            )
        }
        val longTerm = JSONArray()
        if (memory.isEnabled()) {
            memory.list().take(MAX).forEach { m ->
                longTerm.put(
                    JSONObject()
                        .put("id", m.id)
                        .put("content", m.content.take(280))
                        .put("purpose", m.purpose)
                        .put("kind", "ai_long_term_opt_in"),
                )
            }
        }
        return JSONObject()
            .put("type", "projection")
            .put("resource", "memory")
            .put("diaries", diaries)
            .put("album", album)
            .put("longTermEnabled", memory.isEnabled())
            .put("longTerm", longTerm)
            .put(
                "policy",
                JSONObject()
                    .put("mixForbidden", true)
                    .put("note", "日记 / AI 长期记忆 / 对话历史分区展示，不自动混合上传"),
            )
    }

    fun me(
        session: SecureSessionStore.Session?,
        onboarding: OnboardingStore,
        localLock: LocalLockStore,
        experience: LocalExperienceStore,
    ): JSONObject {
        val state = IdentitySessionState.fromStores(
            onboarding,
            session,
            localLock.requiresPrompt(),
            networkOnline = null,
        )
        return JSONObject()
            .put("type", "projection")
            .put("resource", "me")
            .put("authenticated", session != null)
            .put("kind", session?.kind ?: "none")
            .put("source", session?.source)
            .put("hasPreviousGuestSpace", !session?.previousGuestSpaceId.isNullOrBlank())
            .put("onboardingDone", onboarding.onboardingCompleted)
            .put("localLockEnabled", localLock.enabled)
            .put("localLockRequired", localLock.requiresPrompt())
            .put("suggestedRoute", state.suggestedRoute())
            .put("canAccessAppShell", state.canAccessAppShell())
            .put("auth", state.auth.name)
            .put("paymentsEnabled", false)
            .put("publicLaunchHint", "NO_GO_PUBLIC")
            .put(
                "experience",
                JSONObject()
                    .put("themeMode", experience.themeMode().name)
                    .put("highContrast", experience.highContrast())
                    .put("reduceMotion", experience.reduceMotion())
                    .put("lowPowerVisuals", experience.lowPowerVisuals())
                    .put("navOrder", JSONArray(experience.navOrder()))
                    .put("hiddenNav", JSONArray(experience.hiddenNav().toList())),
            )
            // Never tokens.
    }

    fun experience(experience: LocalExperienceStore): JSONObject =
        JSONObject()
            .put("type", "projection")
            .put("resource", "experience")
            .put("themeMode", experience.themeMode().name)
            .put("highContrast", experience.highContrast())
            .put("reduceMotion", experience.reduceMotion())
            .put("lowPowerVisuals", experience.lowPowerVisuals())
            .put("density", experience.density().name)
            .put("navOrder", JSONArray(experience.navOrder()))
            .put("hiddenNav", JSONArray(experience.hiddenNav().toList()))
            .put("homeSections", JSONArray(experience.homeSections()))
            .put(
                "navContract",
                JSONObject()
                    .put("editable", true)
                    .put("protected", JSONArray(listOf(LocalExperienceStore.PROTECTED_ME)))
                    .put("note", "U06 Personal Config · nav.me 不可隐藏 · 非云同步"),
            )
            .put("personalConfigEngine", true)
            .put("cloudSync", false)
}
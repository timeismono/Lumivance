# Lumivance Liquid Interaction 4.3 原型解析

> 来源：`~/workspace/user/files/Liquid-Interaction.html`（91K，单文件，无外部依赖；`<style>` 约 35.6K、`<script>` 约 47.9K，均为压缩单行）。
> 范围：只做分析，未改原型、未改产品代码。所有时长/缓动/尺寸均逐字取自原型源码；标注「推论」处为移植时的注意事项，非原型行为。
> 结构：原型 = LL4 页面层（`pages`/`renderers`/`render`/`sheet`/`toast`）+ LI4.3 覆盖层（文件尾部 IIFE 式补丁：重写 `go`/`goBack`/`back`/`render`/`decorate`/`closeSheet`/`saveTask`，新增 `navigate`/`transition`/`fallbackTransition`/`renderScheduleState`/`demoState` 等）。覆盖层靠函数重赋值叠加，后定义者胜出。

---

## 0. 全局令牌（CSS 变量）

| 变量 | 值 | 用途 |
|---|---|---|
| `--ease` | `cubic-bezier(.22,1,.36,1)` | 主缓动：共享元素、FLIP、Sheet、按压缩放（强减速、无过冲） |
| `--spring` | `cubic-bezier(.2,.8,.25,1.12)` | 弹性缓动：导航 blob、Toast（末端 12% 过冲） |
| `--bg / --paper / --ink / --muted / --line` | `#f4f5ef / #fffffa / #19322b / #65786f / #dbe5da`（LI 层覆盖 LL4 的 `#f8f7f1/#fffefa/#192d27/#75827a/#e3e5db`） | 基础色 |
| `--accent / --soft` | `#235f4f / #e2ece0` | 强调/柔和底 |
| `--hero / --hero2` | `#123c33 / #0a2826` | 深色 hero 渐变两端 |
| `--gold` | `#c5a36b` | 点缀 |
| `--glass` | `color-mix(in srgb, var(--paper) 72%, transparent)` | 玻璃面底色 |
| `--glint` | `color-mix(in srgb, var(--paper) 90%, white)`；night 主题 `#ffffff22` | 玻璃描边/高光 |
| `--glassBlur` | `15px` | 卡片级毛玻璃模糊 |
| `--glassShadow` | `0 7px 20px #183d2f0c, 0 1px 2px #102b2110, inset 0 1px 0 #ffffffbd`；night：`0 8px 22px #0003, inset 0 1px 0 #ffffff16` | 玻璃投影 + 顶部内高光 |
| `--px / --py` | JS 按压时写入的 px 值，默认 `50%` | 触点聚光中心 |
| `--tab` | JS 写入的根页下标（0–4） | 导航 blob 初始位（后被 inline transform 覆盖） |
| `--spot` | 从未被赋值，恒为默认 `0` | 聚光不透明度兜底（实际由 `[data-press]` 控制） |

主题（`data-theme`，仅换变量、不换布局）：`light` Living Light、`ocean`（bg `#f1f5f7` accent `#275d81` hero `#153954→#102637` glow `#9ac9ed`）、`night`（bg `#17241f` paper `#21332b` ink `#e5ede3` accent `#b7d9bd`）、`gold`（bg `#faf4e9` accent `#8b6535` hero `#503d2a→#35281e`）。

布局基线：手机框 `414×850px`、padding `6px`、圆角 `43px`；`.app` 圆角 `36px`、`isolation:isolate`；状态栏高 `31px`；顶栏 `57px`、padding `0 19px`；`.main` padding `7px 18px 24px`、`overflow:auto`、隐藏滚动条、`overscroll-behavior:contain`；区块间距 `.section{margin-top:21px}`；标题 `.display` Georgia/思源宋体 `32px/1.3`、字距 `-1.2px`。≤700px 时手机框变全屏 `100dvh`，顶栏/导航/ Sheet 加 `env(safe-area-inset-*)`。

根页面（有玻璃导航）：`rootPages = ['today','life','assistant','memory','me']`；详情页：`voice, agent, studio, module, appearance, layout, privacy, model, welcome, journal, schedule, lab`（LI 新增）。

---

## 1. 交互总表

| # | 名称 | 触发 | 时长 | 缓动 | 状态恢复 |
|---|---|---|---|---|---|
| 1 | 卡片展开（共享元素 VT） | 点带 `data-route-key` 的卡片进详情 | 380ms（root 交叉淡化 260ms） | `--ease` | 返回时按 `routeKey` 找回原卡收拢 |
| 2 | 卡片展开/收拢（FLIP 兼容） | 同上，`labMode='fallback'` 或无 VT | 360ms；内容交叉淡化 220/270ms | `--ease` | 同上；`finally` 恢复目标可见性、移除克隆层 |
| 3 | 无源/不可见源淡入 | 程序化 `go()`、源滚出视口、无 detail-hero | 220ms | `--ease`（FLIP 内为 `ease-out`） | 无需恢复 |
| 4 | 转场中断排队 | 转场中再次导航/返回 | 当前转场结束后立即执行 | — | 单槽 `pendingNav`，只保留最后一次 |
| 5 | 返回收拢 | 返回键/Esc/顶栏返回 | 同 1/2 | 同 1/2 | 弹出来源栈、恢复来源滚动位 |
| 6 | 触点聚光 + 按压缩放 | `pointerdown` 于 `.li-press` | 缩放 150ms、阴影 180ms、聚光淡入/出 300ms | `--ease`/`ease` | `pointerup/cancel/leave` 清除 `data-press` |
| 7 | 玻璃导航 blob 滑动 | 切根页 | 360ms | `--spring`（过冲） | 双 rAF 从旧下标起滑，重渲染不从 0 重播 |
| 8 | 玻璃材质（卡片/导航/Sheet/Toast） | 常驻 | — | — | 主题只换变量 |
| 9 | 骨架屏 loading | `demoState('loading')` | shimmer 1.65s 循环；1800ms 后自动恢复 | `linear` | 恢复后 agenda 淡入 240ms + Toast |
| 10 | 空状态 empty | `demoState('empty')` | 无入场动画（`.page` 动画已关） | — | CTA 新建待办成功自动回 ready |
| 11 | 错误状态 error | `demoState('error')` | 无 | — | 「重新加载」→ loading → ready；或返回正常演示 |
| 12 | 离线状态 offline | `demoState('offline')` | 无 | — | 保留原内容仅插入提示卡；「尝试连接」→ loading |
| 13 | 局部刷新 refresh | `demoState('refresh')` | spinner 0.8s 循环；1100ms 后恢复 | `linear` | 内容全保留，仅顶部刷新条；恢复淡入 240ms |
| 14 | Sheet 底部弹层 | `sheet()` / 关闭 / 点遮罩 / 返回 | 入 340ms、出 240ms、遮罩 220/200ms | `--ease`/`ease-out`/`ease` | `animationend` 或 330ms 超时兜底移除 |
| 15 | Toast | `toast(msg)` | 入 280ms、停留 2400ms | `--spring` | 单例：新 Toast 先删旧的并清计时器 |
| 16 | 减少动效 | 系统 `prefers-reduced-motion` 或应用内开关 | 全部 0 | — | 即时切换；系统变化监听重渲染 |

---

## 2. 导航与转场算法

### 2.1 源卡片捕获（`captured` + `decorate`）

- `decorate()`（每次 render 后执行）：扫描 `main button[onclick]`，正则 `^go\('([^']+)'\)$` 精确匹配内联跳转，赋稳定身份 `data-route-key = 目标页 + '-' + 出现序号`（如 `schedule-1`）。注释意图是「稳定身份而非瞬时 DOM 下标」，但实际仍是同目标内的出现次序——列表增删/重排会改变序号（推论：移植时应换业务 id）。
- 同批给 `.tile,.journal,.listitem,.heroaction`（路由卡）及全局 `.tile,.card,.suggest,.button,.iconbtn,.themechoice,.heroaction,.pill,.journal` 加 `.li-press`。
- 点击捕获：`app` 上 capture 阶段 `click` 监听，`captured = e.target.closest('[data-route-key]')`，`setTimeout(0)` 后若未被消费则清零。capture 先于内联 `onclick` 执行，保证 `navigate` 读到的是本次点击的卡片；程序化 `go()` 无点击 → `captured=null` → 走淡入路径（#3）。

### 2.2 详情 hero 合成（共享元素的目标端）

LI 层 `render` 包装器在原 render 后：非根页且非 `voice`/`welcome` 时，把页面首个 `.overline` + `.display`（+ 可选 `.sub`）搬进新建的 `.detail-hero` 容器并 `prepend` 到页首，尾部插入 55×55 图标块（图标 29px）。`studio/agent/schedule` 加 `.dark-detail`（深翡翠渐变 `#123c33→#0a2826`、字 `#ecf7e9`），其余为浅色 `linear-gradient(130deg, var(--paper), var(--soft))`。参数：`min-height:155px; padding:22px 19px; border-radius:28px; border:1px solid var(--glint); box-shadow:var(--glassShadow)`；标题缩至 `29px`、`max-width:92%`；右上径向光晕伪元素 `inset:-35% -25% 0 35%`、`radial-gradient(ellipse,#badac960,transparent 70%)`。若页面无 overline+title 则不合成 hero，目标为 `null` → 淡入兜底。

即：展开动画的「终点」不是整页，而是这块 155px 高的 hero——卡片长成 hero，其余内容随 root 交叉淡化/直接切换。

### 2.3 `navigate(p, reverse=false)` — 状态机

```
if (!pages[p]) return                          // 无效页直接丢弃（转场中也不排队）
if (activeTransition) { pendingNav={p,reverse}; return }   // 中断处理：单槽排队
if (p===state.page && !reverse) return         // 同页不重复
scrollMap[from] = main.scrollTop               // 记当前页滚动
if (reverse) { origin = currentOrigins.pop(); src = main.querySelector('.detail-hero') }
else {
  src = (captured && main.contains(captured)) ? captured : null
  if (!rootPages.includes(p)) currentOrigins.push({page:from, key:src?.dataset.routeKey||null, scroll:main.scrollTop})
  else currentOrigins = []                     // 回根页清空来源栈
}
destScroll = reverse ? (origin?.scroll||0) : (rootPages.includes(p) ? (scrollMap[p]||0) : 0)
update = () => { state.page=p; render({scroll:destScroll}) }
target = () => reverse ? (origin?.key ? getSource(origin.key) : null)
                       : main.querySelector('.detail-hero')
activeTransition = transition(src, update, target)
activeTransition.finally(() => {               // 排队恢复
  activeTransition = null
  q = pendingNav; pendingNav = null
  if (q) q.reverse ? goBack() : go(q.p)        // 注意：反向排队走 goBack() 重新评估，而非原样 navigate(p,true)
})
```

要点：
- **来源栈** `currentOrigins`：详情→详情嵌套时逐层 push，返回逐层 pop 收拢到各自原卡；切根页整栈清空（与旧 `stack` 语义一致，旧 `stack` 在 LI 层已被绕过）。
- **滚动恢复**：根页各自记 `scrollMap` 并在回访时恢复；详情页进入置 0；返回恢复来源页离开时的滚动位（`origin.scroll`，使原卡回到视口内以便收拢可见）。`render` 包装器另有同页重渲染保留 `main.scrollTop` 的逻辑（`lastPath===state.page` 时），`opts.scroll` 显式值优先。
- **中断**：转场进行中（380/360/220ms 窗口内）的导航不打断动画、不并行，写入单槽 `pendingNav` **覆盖**前一次排队（连点只执行最后一次），当前 Promise `finally` 后立即派发。反向排队调用 `goBack()` 而非保存的 `p`——会重新检查 Sheet 是否打开、重新取栈顶来源（推论：若排队期间来源栈已被当前转场改变，落点以最新栈为准）。
- `goBack()` 优先级：先关打开中的 Sheet（`.sheetback:not(.closing)`），否则 `navigate(origin?.page||'today', true)`；无来源时也以 reverse 方式回 today（src=当前 hero、target=null → 淡入兜底）。Esc 键同样触发 `goBack()`。

### 2.4 `transition(source, update, targetFn)` — 三路分发

1. **减少动效** `lowMotion()`（`state.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches`）：直接 `update()`，返回已决议 Promise，零动画。
2. **源不可见** `!rectVisible(source)`：`update()` 后整页 `main.animate` 淡入：`opacity .75→1, translateY(5px)→none`，**220ms**，`cubic-bezier(.22,1,.36,1)`。`rectVisible` 判据：宽高 >0 且与 `.main` 纵向相交（`r.bottom>c.top && r.top<c.bottom`；不查横向）。
3. **View Transitions**（`document.startViewTransition` 存在且 `labMode!=='fallback'`）：源卡设 `viewTransitionName='li-card'`；回调内先清源名、`update()` 换页、取目标、目标可见则赋同名 `li-card`，浏览器自动做共享元素形变。CSS：`::view-transition-group(li-card){animation-duration:380ms; animation-timing-function:var(--ease)}`，old/new 快照同 380ms、`mix-blend-mode:normal; overflow:clip`（防默认交叉淡化发灰、防内容溢出形变框）；`::view-transition-old/new(root)` **260ms** `--ease`（整页背景交叉淡化比卡片快 120ms，卡片「浮」在页面之上）。`vt.finished.catch(()=>{}).finally(清两端 viewTransitionName)`——取消/跳过也不留残名。
4. 否则 → `fallbackTransition`（FLIP）。

### 2.5 `fallbackTransition(source, update, targetFn)` — FLIP 克隆形变

算法（First-Last-Invert-Play 的克隆变体，动画的是几何属性而非 transform）：

1. 记录源 `getBoundingClientRect()`、`.app` 矩形、源计算样式背景色与圆角；`cloneSurface(source)` 深克隆（逐个把源 `<canvas>` 画进克隆 canvas，保住 orb 图形；清 `data-press`、`pointerEvents:none; transform:none; animation:none`）。
2. `update()` 换页，取目标；目标不可见 → 整页淡入 `opacity .65→1, translateY(5px)→none`，**220ms ease-out**，直接返回（注意此处不透明度起点 .65，与 §2.4 的 .75 不同）。
3. 目标可见：建绝对定位包裹层 `.li-fallback`（`z-index:60; pointer-events:none; overflow:hidden; box-shadow:0 14px 30px #183d2f30`），初始几何 = 源矩形相对 `.app` 的偏移、源圆角、源背景；内含两层 `.fclone.start`（源克隆）与 `.fclone.end`（目标克隆，初始 `opacity:0`），克隆子元素强制 `width/height:100%!important; margin:0` 填满包裹层。真实目标 `visibility:hidden` 防重影。
4. 三条 WAAPI 动画并行：
   - 包裹层几何：`left/top/width/height/borderRadius` 源→目标，**360ms**，`cubic-bezier(.22,1,.36,1)`，`fill:'forwards'`；
   - 源克隆淡出：`opacity 1→0`，**220ms**，`fill:'forwards'`（无显式缓动，默认 ease）；
   - 目标克隆淡入：`opacity 0→1`，**270ms、delay 75ms**，`fill:'both'`（75+270=345ms，略早于几何结束，末段已是目标内容在收尾形变）。
5. `anim.finished.catch(()=>{}).finally(()=>{ target.style.visibility=''; wrap.remove() })`——动画被取消也恢复目标可见、清克隆层，无残留。

推论：动画 `left/top/width/height` 触发逐帧布局（非合成器 transform），原型 360ms 单元素可接受；移植到 Android/WebView 正式实现宜换 transform scale + 圆角插值或原生共享元素。

### 2.6 页面入场（已禁用，避免双动画）

LL4 层 `.page{animation:enter .22s ease-out}`（`opacity .4→1, translateY(5px)→none`），LI 层覆盖 `.page{animation:none}`——共享元素/淡入兜底已承担入场，再叠加会双重位移。移植时保留此互斥。

---

## 3. 触点聚光与按压反馈（`.li-press`）

- 触发：`app` 上 `pointerdown`，命中最近 `.li-press` 祖先；把触点相对卡片左上角的 px 坐标写入 `--px/--py`，置 `data-press="true"`。
- 聚光层 `:after`：`position:absolute; inset:0; border-radius:inherit; z-index:2; pointer-events:none; mix-blend-mode:soft-light; background:radial-gradient(150px circle at var(--px,50%) var(--py,50%), #ffffff69 0%, #a8e5bb25 33%, transparent 70%)`；`opacity` 由 `[data-press=true]` 置 1，`transition:opacity 300ms ease`——按下聚光以触点为心亮起，松手 300ms 柔和熄灭（比缩放慢，形成余晖）。
- 缩放：`:active{transform:scale(.978)}`，`transition:transform 150ms var(--ease), box-shadow 180ms ease`；`touch-action:manipulation` 去点击延迟；容器 `position:relative; isolation:isolate; overflow:hidden` 裁聚光于圆角内。
- 恢复：`pointerup/pointercancel/pointerleave`（capture 阶段）统一 `releasePress()` 清除所有 `[data-press=true]`——滑出、系统取消都不残留亮斑。注意聚光位置只在 `pointerdown` 采样，按住拖动不跟随。

## 4. 玻璃导航与玻璃材质

### 4.1 底部玻璃导航 + blob

- 容器 `.nav`：`height:64px; margin:0 12px 6px; padding:3px 6px 4px; border-radius:27px; background:color-mix(in srgb,var(--paper) 73%,transparent); backdrop-filter:blur(22px) saturate(1.5); border:1px solid var(--glint); box-shadow:0 7px 28px #193f3320, inset 0 1px 0 #fff9; isolation:isolate; overflow:hidden`；`:before` 顶部渐隐高光（`inset:-24px -3px 0`，`linear-gradient(0deg,var(--glass),transparent)`，z -2）。仅根页显示（详情页 `.hide`）。
- blob `.navblob`（`decorate` 注入 `<i>`）：`position:absolute; left:0; top:5px; bottom:5px; width:20%`（5 等分一格）；`border-radius:23px; background:linear-gradient(160deg, color-mix(in srgb,var(--paper) 85%,var(--soft)), var(--soft)); border:1px solid var(--glint); box-shadow:inset 0 1px 0 #ffffff80, 0 2px 9px #254b3714; z-index:0; pointer-events:none`；位移 `transform:translateX(calc(var(--tab,0)*100%))`，`transition:transform 360ms var(--spring)`——带 1.12 过冲的液态滑动。按钮 `flex:1; z-index:1` 浮于 blob 之上；助手页图标为深绿渐变块 `40×32`。
- **重渲染防重播**（LI 层 `decorate` 包装器）：render 会重建 nav DOM，新 blob 若直接落在新下标会无动画或从 0 滑。做法：记住 `oldIndex`，新 blob 先 `transition:none` + `translateX(oldIndex*100%)`，双层 `requestAnimationFrame`（等一帧布局/样式落定，且查 `blob.isConnected`）后恢复 transition 并滑到 `n*100%`，更新 `oldIndex=n`。详情页 `n=-1` 不处理，`oldIndex` 保留上一个根页下标，返回时从原位继续。

### 4.2 其他玻璃面（同一令牌体系，模糊分级）

| 表面 | 背景 | backdrop | 圆角/备注 |
|---|---|---|---|
| 卡片 `.card` / 磁贴 `.tile` / `.suggest` / `.themechoice` | `linear-gradient(145deg, paper 94%, var(--glass))`，边框 `color-mix(glint 68%, line)` | `blur(var(--glassBlur)=15px) saturate(1.2)` | card 22px；tile 24px、`min-height:139px`、padding 16px |
| 图标按钮/头像 | `var(--glass)` + glint 边 + glassShadow | `blur(12px)` | — |
| 输入栏 `.prompt` | `var(--glass)` | `blur(18px)` | 24px |
| 底导航 `.nav` | paper 73% | `blur(22px) saturate(1.5)` | 27px |
| Sheet | paper 92% | `blur(28px) saturate(1.4)` | 顶部 32px |
| Toast | hero 92% | `blur(15px)` | 17px，边框 `#c7e2c63a` |
| 侧栏说明 `.notes`（原型外壳） | `#ffffff64` | `blur(18px)` | 23px |
| 状态插图 `.stateart` / detail-icon | paper→soft 径向 / `var(--glass)` | — | 31px / 21px |

模糊强度随层级升高（卡片 15 → 导航 22 → Sheet 28），饱和度同步提升补偿发灰。night 主题下卡片边框改 `#ffffff1b`、glint 改 `#ffffff22`。

---

## 5. 状态系统（`routeMode` / `demoState` / `renderScheduleState`）

状态只作用于 `schedule` 页演示：`routeMode ∈ {ready, loading, empty, error, offline, refresh}`，初始 `ready`。入口：交互实验室页五行、原型右侧说明栏状态按钮（`decorate` 同步其 active 态）。

### 5.1 `demoState(mode)` — 切换与自动恢复

```
app.querySelector('.toast')?.remove(); clearTimeout(toastTimer); clearTimeout(refreshTimer)
routeMode = mode
state.page!=='schedule' ? go('schedule') : render()     // 跨页进入时走正常转场动画
if (mode==='loading' || mode==='refresh')
  refreshTimer = setTimeout(() => {
    if (routeMode!==mode) return                        // 陈旧计时器守卫
    routeMode = 'ready'
    if (state.page==='schedule') {
      render()
      if (!lowMotion()) agenda.animate([{opacity:.38},{opacity:1}], {duration:240, easing:'ease-out'})
      toast('演示内容已就绪')
    } else decorate()                                   // 已离开则只同步侧栏态，不打扰
  }, mode==='loading' ? 1800 : 1100)
```

- loading 模拟请求 1800ms、refresh 1100ms 后自动回 ready；内容区 `.agenda` 以 240ms ease-out 从 .38 淡入（「数据到达」而非闪现），Toast 确认。
- 切换状态先清旧计时器 + 守卫双保险，快速连点不同状态不会被旧计时器误恢复。
- 空/错/离线为**驻留态**，无计时器，靠 CTA 恢复（见下）。

### 5.2 `renderScheduleState()` — 渲染策略（保留 hero，按模式分流）

render 包装器在 `state.page==='schedule' && routeMode!=='ready'` 时调用；取 `.page` 与其中 `.detail-hero`（无 hero 直接返回），`rest` = hero 之外全部子节点：

| 模式 | 对既有内容 | 插入内容 |
|---|---|---|
| `refresh` | **全保留** | hero 后插 `.refreshstrip`（spinner +「模拟正在更新，保留现有内容」），立即返回 |
| `offline` | **全保留** | hero 后插离线状态卡（缓存提示），原列表仍在下方 |
| `loading` | 删除 `rest` | 状态行 + 骨架卡 + 按钮骨架 + 说明 |
| `empty` / `error` | 删除 `rest` | 对应状态卡 |

原则：有可用内容时（refresh/offline）绝不清空——局部刷新与离线都「保留内容、不闪屏」；无内容可展示时（loading/empty/error）才整区替换，但 hero 始终保留以维持空间连续性（也是返回收拢的源）。

### 5.3 骨架屏（loading）

- 结构与真实 agenda 同构：行数 `Math.max(2, state.tasks.length)`（与待办数对齐，防恢复时高度跳变）；每行 `.skrow`（flex、gap 12px、padding 13px 0、底边框 line，末行无边框）：左块 `42×36px`、中 `.skcopy`（flex:1、grid gap 8px）两条文本骨架（宽 82%/54%、高 13px/9px）、右圆 `25×25px`；卡下另加按钮骨架 `height:46px; margin-top:15px; border-radius:17px`（与真实「新建待办」按钮同高同圆角）。容器 `aria-busy="true"`。
- `.skeleton`：`background:linear-gradient(100deg, var(--soft) 24%, color-mix(in srgb,var(--paper) 90%,var(--soft)) 48%, var(--soft) 72%); background-size:230% 100%; border-radius:11px; min-height:12px; animation:shimmer 1.65s linear infinite`；`@keyframes shimmer{to{background-position:-230% 0}}`——高光带以 100° 斜扫、1.65s 一周期。
- 顶部 `.status-demo` 行：spinner +「正在加载 · 模拟请求」（10px muted）；底部 `.safe-note`「布局匹配的骨架 · 不连接任何网络」。
- 减少动效：`.reduced .skeleton{animation:none}` 静止灰块。

### 5.4 空 / 错误 / 离线状态卡（`scheduleStateBody`）

统一 `.card.statepanel`：`padding:24px 20px; text-align:center; margin-top:16px`；插图 `.stateart` 92×92、圆角 31px、`radial-gradient(ellipse at 25% 20%, var(--paper), var(--soft))`、glassShadow、glint 边、accent 色图标 39px；外圈装饰环 `:before{inset:-7px; border:1px solid var(--line); border-radius:38px; transform:rotate(-8deg)}`。标题 20px；正文 12px/1.8、muted、`max-width:260px` 居中；按钮全宽、间距 8px（主 CTA + 「返回正常演示」outline 次按钮）。

| 模式 | 图标 | 标题 | 正文 | 主 CTA → 恢复路径 |
|---|---|---|---|---|
| empty | calendar | 没有安排的一天 | 给自己留一点空间，或者添加第一项待办。 | 创建待办 → `addTask()` 弹 Sheet；`saveTask` 包装器检测任务数增加且处于非 ready 态 → 自动 `routeMode='ready'` + render（建完即见列表） |
| error | link | 暂时无法载入日程 | 模拟网络请求失败。你的已有记录没有被删除，可以重新尝试。 | 重新加载 → `demoState('loading')`（骨架 1800ms → ready）；插图转暖红 `#a75b44`、底 `linear-gradient(135deg,#fff9ee,#f0ded0)` |
| offline | clock | 当前处于离线状态 | 以下是本地缓存演示记录。连接恢复后可以继续刷新。 | 尝试连接 → `demoState('loading')`；原内容保留在卡下方 |

错误文案要点：明确「已有记录没有被删除」消除数据丢失焦虑；恢复路径永远有两条（重试 / 返回正常），不困死用户。

### 5.5 局部刷新（refresh）与 spinner

`.refreshstrip`：`background:var(--soft); color:var(--accent); border-radius:12px; padding:8px 10px; margin:6px 0 10px; font-size:11px; display:flex; gap:8px`，内含 `.spinner`（13×13、2px 边框 currentColor、右边透明、`animation:spin .8s linear infinite` 旋转 360°）+「模拟正在更新，保留现有内容」。1100ms 后整页 render 回 ready + agenda 240ms 淡入 + Toast。减少动效下 spinner 静止（`.reduced .spinner{animation:none}`）。

---

## 6. Sheet 与 Toast

### 6.1 Sheet 底部弹层

- 入场：遮罩 `.sheetback`（`position:absolute; inset:0; z-index:20; background:#0c251c69; backdrop-filter:blur(9px); display:flex; align-items:flex-end`）`veil-in .22s ease-out`（opacity 0→1）；面板 `.sheet`（paper 92%、`blur(28px) saturate(1.4)`、顶部圆角 32px、`max-height:90%` 可滚、padding 底 26px）`sheet-in .34s var(--ease)`（`translateY(100%)→none`）。
- 关闭（LI 层重写 `closeSheet`）：找 `.sheetback:not(.closing)`（防重复关闭）；减少动效直接移除；否则加 `.closing`：遮罩 `veil-out .20s ease forwards` + `pointer-events:none`（关闭中不挡触摸），面板 `sheet-out .24s var(--ease) forwards`（滑回 100%）；`animationend` 一次性监听移除节点，另设 **330ms** `setTimeout` 兜底（动画被打断/不触发也不残留）。
- 触发关闭：关闭按钮、点遮罩空白（`e.target===el`）、返回键/Esc（`goBack` 优先关 Sheet）、路由切换时 render 包装器**同步**移除所有 `.sheetback`（换页不播关闭动画，避免与转场叠加）。
- 注意：原 `sheet()` 开头调用 `closeSheet()`，在 LI 层即动画版——连开两个 Sheet 时旧的会播 240ms 关闭动画与新入场并存（推论：移植时开新弹层应同步清旧）。

### 6.2 Toast

单例：`toast(s)` 先移除已有 `.toast` 并 `clearTimeout(toastTimer)`，新建（check 图标 18px + 文案转义）`append` 到 `.app`，`toastTimer` **2400ms** 后移除。入场 `toast-in .28s var(--spring)`：`opacity 0, translateY(14px) scale(.96) → 正常`。定位 `bottom:90px; left/right:20px; z-index:30`（浮于导航之上）。无退场动画，直接移除。

---

## 7. 减少动效（全局降级）

- 判据 `lowMotion() = state.reduced || osReduce.matches`；启动时 `state.reduced ||= osReduce.matches` 并持久化（localStorage `liquid43-demo`），监听系统变化 `osReduce.addEventListener('change', render)`；外观页可手动开关（`toggleMotion`）。
- 生效面：`.app` 加 `reduced no-motion` 类 → `.no-motion *{animation:none!important; transition:none!important}`，且 `@media (prefers-reduced-motion: reduce)` 同样全局禁用；JS 侧 `transition()` 直达、Sheet 即时移除、恢复淡入跳过、orb 时间冻结 `t=0`；骨架/spinner/blob 另有 `.reduced` 定向禁用（冗余保险）。
- 即：动效全关但**状态机不变**——导航、排队、滚动恢复、状态恢复逻辑照常，只是零时长。

## 8. 关键帧清单

| 名称 | 定义 | 使用处 |
|---|---|---|
| `enter` | opacity .4→1、translateY(5px)→none | `.page` 220ms ease-out（LI 层已禁用） |
| `shimmer` | background-position → -230% 0 | 骨架 1.65s linear infinite |
| `spin` | rotate 360° | spinner 0.8s linear infinite |
| `veil-in / veil-out` | opacity 0→1 / →0 | Sheet 遮罩 220ms ease-out / 200ms ease |
| `sheet-in / sheet-out` | translateY(100%)→none / →100% | Sheet 面板 340/240ms `--ease` |
| `toast-in` | opacity 0 + translateY(14px) scale(.96) → 正常 | Toast 280ms `--spring` |
| `wave` | （语音波形，LL4 层） | 语音页，reduced 时停 |

WAAPI 内联动画（无关键帧名）：无源淡入 220ms、FLIP 几何 360ms + 双克隆交叉淡化 220/270ms、状态恢复淡入 240ms。VT 伪元素动画 380/260ms。

## 9. 移植注意（推论，非原型行为）

1. `routeKey` 是出现序号而非业务 id，动态列表需换稳定 id，否则返回收拢到错卡。
2. FLIP 动画几何属性逐帧布局；正式实现优先原生共享元素 / transform。
3. `pendingNav` 单槽覆盖：快速连点丢弃中间目标——产品若需完整历史栈需改队列语义。
4. 聚光 `mix-blend-mode:soft-light` + 多层 `backdrop-filter` 在低端 WebView 成本高，需真机帧率验证；原型未做降级分级。
5. 状态系统仅演示于 schedule 页且计时器为模拟值（1800/1100ms）；真实接入应以请求生命周期驱动，保留「有内容不清空、hero 保留、恢复淡入 240ms」的策略骨架。
6. Sheet 连开并存、Toast 无退场、聚光不跟随拖动，均为原型简化，移植时按产品标准补齐。

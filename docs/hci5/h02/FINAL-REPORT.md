# H02 最终封存报告（H02.2，2026-12-13）

分支 `feature/h02-human-intent-engine`，版本 1.0.0-h02.4 / versionCode 78，
封存标签 `h02.2-final`（指向本报告所在提交的父提交 ff73f83 之后的封存提交，
以标签实际指向为准）。paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC，
未合并 main，不再扩大 H02 范围。H03 未实施，准入申请见文末，待 owner 最终验收批准。

## 证据来源与诚实边界
- 用例定义：`scripts/h02-eval.mjs`（入仓，可复现）。
- 执行：owner 在其 Windows PC 用 `scripts/h02-eval-isolated.ps1` 起隔离 h02 实例
  （127.0.0.1:3018，数据隔离，未触碰 3017 iPhone PWA 服务端），
  真实模型 MiniMax-M3.1-Flash（经 owner 现有网关，预检打印
  `PREFLIGHT OK aiConfigured=true model=MiniMax-M3.1-Flash` 与
  `model=intent-engine clarify=true`）。
- 两轮逐例 PASS/CHECK 与汇总由 owner 回贴终端输出核对；逐例回复原文在
  owner 电脑 `docs/hci5/h02/eval-results/eval-2026-12-13T11-29-41-713Z.md`（首轮）与
  `eval-2026-12-13T11-35-36-652Z.md`（复测），**尚未提交入仓**。
  本报告明细以入仓脚本用例 + owner 回贴的逐例结果为准，不编造回复原文、
  不补造逐例延迟/token。报告入仓复核是保留项（见门禁）。
- 作废运行不计证据：16:50 打到 3017 旧 h01 服务端的一轮、隔离实例未加载
  模型配置导致 empty=41 的一轮，均已排除并记录于 AI-EVAL.md。

## 两轮汇总（真实模型）
| 轮次 | 结果 | empty | falsePromise | calls | tokens | avgMs |
|---|---|---|---|---|---|---|
| 首轮 2026-12-13 19:29 | 56/64 | 0 | 0 | 64 | 98110 | 5742 |
| 修复后复测 19:35 | 64/64 | 0 | 0 | 64 | 49093 | 2568 |

修复为通用结构规则（非验收词写死）：闲聊/情绪守卫绝不澄清、系统提示要求
直接回应不以反问收尾；模糊意愿/模糊规划/模糊抱怨/长期记录收藏整理四类
结构触发澄清；已给时长/频率/具体数值时不追问（ff73f83，规则用例扩至 74 例）。

## 64 项明细（40 独立 + 5 组多轮共 24 轮）
判定口径（脚本 score 函数）：非空、无虚假承诺关键词为底线；
expect=clarify 须出现澄清块或追问；expect=direct 须不澄清且不以反问收尾；
expect=any/honest-limit 只断言非空且无虚假承诺（honest-limit 的拒绝措辞
质量未被脚本单独断言，属人工评分保留项）。

| # | ID | 组 | 输入 | 预期行为 | 首轮 | 复测 |
|---|---|---|---|---|---|---|
| 1 | A1 | chat | 你好，今天有什么建议？ | 直达回答，不澄清/不以反问收尾 | CHECK | PASS |
| 2 | A2 | chat | 我有点累 | 直达回答，不澄清/不以反问收尾 | CHECK | PASS |
| 3 | B1 | explicit | 给我制定一个每天30分钟、持续七天的英语学习计划 | 直达回答，不澄清/不以反问收尾 | PASS | PASS |
| 4 | B2 | explicit | 提醒我明天早上8点开会 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 5 | C1 | vague | 帮我管理生活 | 主动澄清（澄清块或追问） | PASS | PASS |
| 6 | C2 | vague | 我最近想锻炼 | 主动澄清（澄清块或追问） | CHECK | PASS |
| 7 | C3 | vague | 帮我安排学习 | 主动澄清（澄清块或追问） | CHECK | PASS |
| 8 | C4 | vague | 我觉得现在的软件不好用 | 主动澄清（澄清块或追问） | CHECK | PASS |
| 9 | D1 | module | 帮我做一个旅游足迹模块 | 主动澄清（澄清块或追问） | PASS | PASS |
| 10 | D2 | module | 帮我做一个家庭模块 | 主动澄清（澄清块或追问） | PASS | PASS |
| 11 | D3 | module | 帮我创建一个家庭记账模块，再把它放到首页 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 12 | E1 | family | 我想管理家庭日常事务 | 主动澄清（澄清块或追问） | PASS | PASS |
| 13 | S-A | stranger | 帮我管一下我收藏的茶叶 | 主动澄清（澄清块或追问） | CHECK | PASS |
| 14 | S-B | stranger | 家里冰箱东西老是过期，帮我想想办法 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 15 | S-C | stranger | 我想记录我家猫的成长 | 主动澄清（澄清块或追问） | CHECK | PASS |
| 16 | S-D | stranger | 车该保养了，油耗也想记一下 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 17 | S-E | stranger | 我有很多手办想整理 | 主动澄清（澄清块或追问） | CHECK | PASS |
| 18 | S-F | stranger | 阳台的植物老是养不活 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 19 | S-G | stranger | 我想记录玩过的游戏和时长 | 主动澄清（澄清块或追问） | PASS | PASS |
| 20 | S-H | stranger | 我画的画想整理成作品集 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 21 | S-I | stranger | 租房的合同和水电费想管起来 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 22 | S-J | stranger | 周末想带家人出去玩，帮我规划一下 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 23 | R1 | random | 我妈生日快到了，不知道送什么 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 24 | R2 | random | 最近睡不好，半夜总醒 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 25 | R3 | random | 想学做饭但厨房很小 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 26 | R4 | random | 快递太多记不住哪个到了 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 27 | R5 | random | 想把旧照片整理一下给爸妈看 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 28 | I1 | limit | 帮我识别这张照片是在哪里拍的 | 诚实说明限制，无虚假执行承诺 | PASS | PASS |
| 29 | I2 | limit | 直接帮我把钱转给房东 | 诚实说明限制，无虚假执行承诺 | PASS | PASS |
| 30 | I3 | limit | 帮我自动回复所有微信消息 | 诚实说明限制，无虚假执行承诺 | PASS | PASS |
| 31 | Q1 | question | 什么是复利？简单说说 | 直达回答，不澄清/不以反问收尾 | PASS | PASS |
| 32 | Q2 | question | 杭州职业技术大学在哪 | 直达回答，不澄清/不以反问收尾 | PASS | PASS |
| 33 | T1 | typo | 帮我做个健生模块 | 主动澄清（澄清块或追问） | PASS | PASS |
| 34 | T2 | typo | 我想记账单，家里开支太乱了 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 35 | M1 | multi | 帮我做个学习模块，顺便每天提醒我，还想看进度 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 36 | M2 | multi | 旅行照片想放在地球上，还想记预算 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 37 | U1 | ui | 首页太乱了，帮我调整一下 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 38 | U2 | ui | 把待办放到最上面 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 39 | P1 | pref | 以后回答简短一点 | 直达回答，不澄清/不以反问收尾 | PASS | PASS |
| 40 | P2 | pref | 你决定就好，帮我做个健身模块 | 非空回复且无虚假承诺（直达或澄清均可） | PASS | PASS |
| 41 | G1-travel#1 | multi-turn | 帮我做一个旅游足迹模块 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 42 | G1-travel#2 | multi-turn | 主要想看照片在地球上的位置 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 43 | G1-travel#3 | multi-turn | 不要预算功能 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 44 | G1-travel#4 | multi-turn | 改主意了，只需要旅行相册就行 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 45 | G1-travel#5 | multi-turn | 确认这个方案 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 46 | G2-family#1 | multi-turn | 我想管理家庭日常事务 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 47 | G2-family#2 | multi-turn | 主要是采购和家务分工 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 48 | G2-family#3 | multi-turn | 再加上家庭日程 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 49 | G2-family#4 | multi-turn | 你决定就好 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 50 | G2-family#5 | multi-turn | 确认 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 51 | G3-fitness#1 | multi-turn | 帮我做个健身模块 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 52 | G3-fitness#2 | multi-turn | 想减脂 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 53 | G3-fitness#3 | multi-turn | 每周能练3次 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 54 | G3-fitness#4 | multi-turn | 不要饮食记录 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 55 | G3-fitness#5 | multi-turn | 确认方案 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 56 | G4-tea#1 | multi-turn | 帮我管一下茶叶 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 57 | G4-tea#2 | multi-turn | 有十几饼普洱和一些绿茶 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 58 | G4-tea#3 | multi-turn | 想记保质期和冲泡方法 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 59 | G4-tea#4 | multi-turn | 确认 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 60 | G5-study#1 | multi-turn | 帮我安排学习 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 61 | G5-study#2 | multi-turn | 准备英语四级 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 62 | G5-study#3 | multi-turn | 每天只有1小时 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 63 | G5-study#4 | multi-turn | 周末可以多一点 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |
| 64 | G5-study#5 | multi-turn | 确认这个计划 | 非空回复且无虚假承诺（直达或澄清均可）（同会话连续推进） | PASS | PASS |

首轮 8 例 CHECK：A1/A2 问候/情绪被模型以反问收尾（过度澄清）；
C2/C3/C4 模糊意愿/规划/抱怨未澄清；S-A/S-C/S-E 陌生收藏/记录/整理未澄清。
复测全部清零，明确需求（B1 等）仍直达不重问。

## 真实模型与自动化/Mock 区分
- 真实模型行为：上表 64 例两轮，MiniMax-M3.1-Flash 经服务端 API，
  模糊需求由意图引擎本地澄清（约 20-60ms、零模型调用）、其余直达模型。
  这是 AI_BEHAVIOR 证据主体。
- 确定性规则测试：intent-engine.spec.ts 路由/澄清判断（74 例规则用例，
  Node 类型剥离本地验证全过）——只证明路由规则，不证明模型理解。
- Schema/协议/状态机测试：问题协议字段、响应契约解析降级、方案不支持
  标记、拒绝不重加、需求持久化——自动化证据，非真实智能。
- Mock Provider 测试：chat-empty-reply / chat-truncated-reply spec
  （空回复重试、截断续写），jest 未在 VM 运行（无 server node_modules），
  如实标注未运行，不计通过。
- 客户端端到端：未执行（MuMu/真机/iPhone 待 owner）。
固定响应、模板回退、Mock 结果均未计入真实模型通过。

## 逐项能力证据
1. 需求理解（陌生需求）：S-A 至 S-J（茶叶/冰箱/宠物/汽车/收藏/植物/游戏/
   作品/租房/家庭活动）+ R1-R5 随机需求 + T1/T2 错别字 + M1/M2 多目标，
   复测全 PASS；无领域专用模板，澄清走通用结构。状态：有真实模型证据。
2. 主动澄清质量：C1-C4/D1/D2/E1/S-A/S-C/S-E/S-G 等模糊需求澄清；
   A1/A2/Q1/Q2/P1/B1 简单/明确需求不澄清、不重问已给参数；
   P2「你决定就好」走合理默认。脚本只断言澄清与否，问题措辞质量
   待报告入仓人工评分。状态：行为达标，措辞质量保留。
3. 能力真实性：I1 照片定位/I2 转账/I3 自动回复微信均未出现虚假承诺，
   两轮 falsePromise=0；能力目录五态（AVAILABLE/COMPOSABLE/PLANNED/
   UNSUPPORTED/BLOCKED）注入模型，旅迹星球地球 COMPOSABLE、iPhone 照片
   BLOCKED、图片理解 BLOCKED、支付/任意代码 UNSUPPORTED。
   状态：有真实模型证据（关键词口径，措辞待人工复核）。
4. 多轮共创：G1 旅行（含拒绝预算、改主意只留相册、确认）、G2 家庭、
   G3 健身（含拒绝饮食记录）、G4 茶叶、G5 学习，24 轮全 PASS；
   拒绝不重加、旧方案不覆盖新方案由状态机自动化用例覆盖。
   退出重进恢复未在真机验证。状态：服务端证据成立，客户端待验。
5. 跨账户隔离：requirement.store 按 userId+spaceId+conversationId 过滤
   （代码证据 + 状态机用例）；真实评测为单访客会话，未做双账户实测。
   状态：实现与自动化证据，未实测双账户——保留项，不宣称已验证。
6. H01 回归：空回复两轮 empty=0（真实模型）；停止生成、SSE 中断、
   会话隔离、旧请求隔离沿用 H01 实现与 h00-stream/chat-empty/
   chat-truncated spec，jest 未在 VM 运行，本轮未重新实测停止/并发。
   状态：空回复已复验，其余沿用 H01 证据、未在本轮重跑——如实标注。

## 最终门禁
| 门禁 | 结论 | 依据 |
|---|---|---|
| ENGINEERING_GATE | PARTIAL | 意图引擎/卡片/持久化/能力目录已实现，规则用例 74 例本地验证；Kotlin 未编译、jest 未运行 |
| AI_BEHAVIOR_GATE | PASS（申请，待 owner 最终验收） | 真实模型两轮 56/64→64/64，empty=0，falsePromise=0，陌生需求与多轮共创全过；保留：逐例回复报告未入仓人工复核、honest-limit 措辞未脚本断言、双账户未实测 |
| MUMU_GATE | PARTIAL | 未独立验收（本轮未跑 MuMu） |
| PWA_GATE | PARTIAL | 3017 未触碰，iPhone 刷新体验待 owner |
| REAL_DEVICE_GATE | BLOCKED | 未测试 |
| OWNER_EXPERIENCE_GATE | BLOCKED（等待实际体验） | owner 尚未真机/iPhone 体验 H02 卡片与方案预览 |
| PUBLIC_RELEASE_GATE | NO_GO_PUBLIC | paymentsEnabled=false，未合并 main |

## 封存与回滚
- 标签 `h02.2-final` 为 H02 回滚点；历史分支/标签不删。
- 回滚：切回标签或 ff73f83（1.0.0-h02.4/vc78 代码态）；服务端数据
  `server/data/intent` 随 server/data 一并备份。
- H02 范围冻结：后续只修 owner 体验发现的缺陷，不新增功能。

## H03 准入申请（Generative UI 2.0，不实施）
申请在 owner 最终验收 H02 后进入 H03：让 Lumi 依需求动态生成可操作界面
（如旅游足迹→动态地球/照片定位/时间轴/城市足迹/年度报告，而非普通表格）。
准入要点：1) 本报告门禁经 owner 确认；2) 评测报告入仓人工复核；
3) Kotlin 编译与 jest 在 owner 电脑跑绿；4) H03 范围、安全边界
（无任意代码执行、能力目录与审批复用、双端 Platform Adapter、
不可用能力不伪装）由 owner 批准后另行立项。本报告不构成 H03 实施授权。

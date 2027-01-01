---
slug: dungeons
title: 普通地牢攻略：经典地牢、主线 5 座洞窟与首领机制
subtitle: Dungeon of Eternal Slumber 与 The Mountainside / Overgrowth / Well / Ship / Wicker 全机制、体力分配与关底首领应对
category: 战斗与副本
icon: 🏰
order: 3
verified_patch: 1.21.2
verified_date: 2026-12-30
confidence: verified
summary: 梳理 Zeeverse 经典 3v3 地牢与主线 5 座洞窟的解锁顺序、刷级与副产物定位、以及 Cragoth / Dredger / Thatch & Thresh 等全地牢首领核心机制应对。
---

> 想查精确的 Lv.1→99 升级场次与体力预算？直接看 [快速升级与经验表](guide:leveling) 或 [升级经验与体力计算器](tool:xp-calculator)；进阶高难副本请看专属页 [🌑 暗影 5v5（Stronghold of Umbra）](guide:umbra) 与 [♾️ 无尽试炼（Hollow Trials）](guide:hollow-trials)。

## 一、全 PvE 地牢体力与去向速查

在把日常体力（Energy）投入刷本前，先对照下表分清各类地牢的定位：日常刷级与攒基础资源优先 **`The Wicker` 14 层**，刷暗影图纸与高阶工具木料去 **`Stronghold of Umbra`**，每 12 小时还要记得打一轮 **0 体力**的 **`Hollow Trials`**！

| 地牢类型（游戏内正式名） | 编队 | 体力 / 冷却 | 解锁方式与上限 | 核心产出与专题直达 |
| --- | :---: | :---: | --- | --- |
| **Dungeon of Eternal Slumber**（经典地牢） | 3v3 | 1 体力 / 场 | 主城早期解锁（常见 60 层） | 早期过渡与 `A Cut Made` 前置；后期效率低于 `The Wicker` |
| **主线洞窟：`The Mountainside` / `The Overgrowth` / `The Well`** | 3v3 → 5v5 | 1 体力 / 场 | [主线 Part 1–2](quests:main-campaign)（5F / 8F / 10F） | 新手成长与机制教学（`The Well` 10F 关底为 `Cragoth`） |
| **主线洞窟：`The Ship` / `The Wicker`** | 5v5 | 1 体力 / 场 | [主线 Part 3](quests:main-campaign#part-3)（12F / 14F） | **`The Wicker` 14F 为当前版本综合最优刷级点**（0 阶基础 590 XP/场，随收藏家段位最高至 1,180 + 遗物/鱼/蛋/藏宝图） |
| **Stronghold of Umbra**（暗影 5v5） | 5v5 | 1 体力 / 场 | [A Cut Made](quests:a-cut-made)（每 3 层 Boss） | 暗影套图纸、`Frost`/`Coral Wood` 与传送石板 → [查看暗影 5v5 专题](guide:umbra) |
| **Hollow Trials**（无尽试炼） | 5v5 | **0 体力 · 每 12h 一次** | [The Oath](quests:the-oath)（无尽爬层） | 战败结 XP + 大厅台子 `20/40/60/80` 档遗物 → [查看无尽试炼专题](guide:hollow-trials) |

---

## 二、经典地牢 vs 主线 5 座洞窟：为什么优先推到 `The Wicker`？

1. **不必死磕经典地牢 60 层**：
   - 不少旧攻略推荐在 `Dungeon of Eternal Slumber` 60 层硬刷升级，但在 `v1.21.2` 中，经典地牢仅支持 3 只 Zee 出战、单场耗时明显偏长（70–140 秒）。只需要推到足够解锁任务前置，就可以把重心转向主线 5v5 洞窟。
2. **主线 5 座洞窟推进路线**：
   - **Part 1 — `The Mountainside`（5F）**：早期起步试炼，通关奖励与 Stage 4 常规蛋（如 `Drax Egg`）帮新手快速成型。
   - **Part 2 — `The Overgrowth`（8F）与 `The Well`（10F）**：进入 5v5 编队节奏，`The Well` 10F 关底 `Cragoth` 是第一道机制考题。
   - **Part 3 — `The Ship`（12F）与 `The Wicker`（14F）**：打通第三章即解锁当前版本最舒服的日常刷图双核：
     - **`The Ship` 12 层（0 阶基础 ~430 XP / 场，9 阶 Jade 实测 816 XP，约 15–20 秒）**：刚通第三章还打不过 `The Wicker` 14 层时的最佳过渡刷点，同时掉落藏宝图；
     - **`The Wicker` 14 层（0 阶基础 590 XP / 场，2 阶 708 / 9 阶 1,120 XP，约 15–20 秒）**：**全版本综合最优练级与攒资副本**——5 只存活宠物各自拿满全额经验（队友不平分，且按萨满收藏家段位 I–X 等比加成），后排低级宠存活率极高，且同步稳定产出 `Ornate Bottle`、`Ancient Jug`（卖给 The Hoarder 换 `Spirit`）、`Raw Snork`、常规蛋（`Zoomba` / `Hotpot` / `Chaka`）、`Spiral Gold Necklace` 与藏宝图。
3. **三条刷本小细节**：
   - **每级达线立刻点升级**：升级时会把当前溢出经验直接清零，切忌攒一大堆经验连升（详查 [快速升级与经验表](guide:leveling)）。
   - **藏宝图上限 1 张**：`The Ship`、`The Wicker` 与暗影 Boss 掉落的 `Treasure Map` 同时最多持有 **1 张**，出了记得立刻去挖（看 [藏宝图实拍点位](tool:treasure-maps)）才会再掉下一张；开箱有 **5%** 概率再出一张藏宝图（[2026-11-05 AMA](ama:2026-11-05)），稀有传奇戒指 `Ring of Fortune`（20% 重骰掉落表）AMA 目标掉率约 **1 / 5,000（0.02%）**（[2026-09-24 AMA](ama:2026-09-24)）。
   - **吃满免费 PvE 加成**：Taming 等级提供最高 `+10%` 全队 HP/DMG/DEF，Spell Book 拖入 **Auto-Cast** 槽位边刷本边练萨满经验，Travel Bag 放烤鱼应急回血。

---

## 三、主线洞窟与地牢首领核心机制应对

| 首领名称 | 所属副本 / 场景 | 核心机制与实战应对要点 |
| --- | --- | --- |
| **Cragoth（与蛇头 Crog）** | `The Well` 10F（主线 Part 2） | 被动 `Serpent Shield` 让蛇头替本体分摊 **80% 伤害**；蛇头被击杀后会在 **3 回合**后以 **50% HP** 重生。**打法**：不要硬刮挂盾本体，先集火秒掉蛇头 `Crog`，趁 3 回合空窗期把主力爆发全灌给本体。 |
| **Dredger（沉船首领）** | `The Ship` 12F（主线 Part 3） | `Rough Seas` 全体伤害且**每第 3 次攻击**召唤 1 条触手；血量降至 **50% HP** 时通过 `All Hands` 一次性召唤 **3 条触手**。触手阵亡会造成全体伤害并附加 `Rising Tide`，否则 3 回合后自行沉没。**打法**：奶量吃紧时少盲目清触手，靠 `Zoomba` 净化抬血、直接压本体。 |
| **Thatch & Thresh（柳条双首领）** | `The Wicker` 14F（主线 Part 3） | `Thatch` 全体递增伤害且**每第 3 回合**给双 Boss 各套 **10% 最大血量**护盾（1 回合内未打破即引爆）；`Thresh` 单体递增伤害且**每第 3 击**附带眩晕。**打法**：前排 `Drax` 吃三连击、`Zoomba` 解晕抬血，每逢第 3 回合立刻集火破盾防止引爆。 |
| **Vorah / Vulcan / Seether** | 进阶与活动首领 | `Vorah` 携带厄运护盾（`Doom Shield`）；`Vulcan` 为火系首领；`Seether` 为草虫首领，低血阶段有强化反扑技能 `Guts and Roses`。 |

*(世界 Boss Mulcher 的 30 分钟刷新机制与 100% 掉落率表见 [世界 Boss Mulcher 指南](guide:mulcher)。)*

---

## 四、直达配装、计算器与进阶战斗

- **地牢推荐阵容（平民 3v3 → 暗影自制 5v5 → 顶配）**：[查看常用 Build · 地牢专区](builds:#dungeons)
- **进阶高难副本专题**：[🌑 暗影 5v5（Stronghold of Umbra）](guide:umbra) · [♾️ 无尽试炼（Hollow Trials）](guide:hollow-trials)
- **升级规划与战前演练**：[快速升级与经验表](guide:leveling) · [升级经验计算器](tool:xp-calculator) · [3v3 / 5v5 战斗模拟器](tool:battle-simulator)
- **主线解锁流程**：[主线战役 Part 1–3 完整攻略](quests:main-campaign)

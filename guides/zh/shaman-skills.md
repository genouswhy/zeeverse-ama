---
slug: shaman-skills
title: 萨满技能、制魂与驯服全指南（Shamanism · Soulcrafting · Taming）
subtitle: 寻魂解锁流程、3 座灵泉与 6 大灵魂来源、Lv.1–35 萨满法术表、Auto-Cast 自动施法实操及 Taming 二阶段 +10% PvE 红利
category: 萨满与成长
icon: 🔮
order: 7
verified_patch: 1.21.2
verified_date: 2026-12-30
confidence: official
summary: 完整拆解萨满三大核心成长技能：灵魂制作灵泉表、1.21.2 Spear/Roar 破盾与双传送法术全表、Spell Book 自动施法配置，以及 Taming 装备门槛与 +10% PvE 永久加成。
---

> **先分清右下角三个高频面板**：
> - **蓝色光球手掌 `SPELL BOOK`（PC 快捷键 `S`）**：施放实用法术（回城/传暗影本/点化）与配置战斗自动施法 **`Auto-Cast`**（**完成 `Soul Searching` 后才会出现**）。
> - **交叉工具 `SKILLS`**：查看 `Shamanism / Soulcrafting / Taming` 等级进度、全部法术/灵魂配方与 Taming 装备解锁图鉴。
> - **绿叶木面具 `SHAMAN`**：查看萨满基础属性、7 槽位穿戴装备、金色词条被动与当前 **Taming PvE 百分比加成**。
>
> 想查钓鱼、伐木、采矿、农耕、炼药等 8 项采集生产技能，请看 [🎣 生活技能全指南](guide:life-skills)。

## 一、从零开启萨满体系的三步闭环

很多新手在右下角找不到蓝色法术书图标，是因为还没走完前置任务链。按以下 3 步即可完整打通「打空魂 → 灵泉制魂 → 挂自动施法练萨满」闭环：

1. **伐木 Lv.10 → 完成 [Mask of Roots](quests:mask-of-roots)**：
   - 拿到 `Mask of Roots` 后，**`v1.21.2` 已大幅增强掉落**：只要戴着根源面具击败**任意等级野生 Zee**，**必掉 1 个 `Empty Soul`**（不再受野怪等级限制）。
2. **伐木 Lv.20 → 完成 [Soul Searching](quests:soul-searching)（原 `Soulchain`）**：
   - `v1.21.2` 已将该任务更名重做（保留原进度）：前往 **Well of Mirages** 击败 Ashurak 拿 `Essence of Fire`，并解锁 **Well of Mire** 第二战拿 `Essence of Water`；完成后正式开启 **Soulcrafting（制魂）**、**Shamanism（萨满术）** 与右下角 **`SPELL BOOK`**。
3. **挂机刷本双涨经验**：
   - 随身背包带足灵魂球，把伤害法术拖进 `SPELL BOOK` 顶部 **`Auto-Cast`** 槽位，刷 `The Wicker` 或打野开自动战斗（`A`）即可同步涨 **Shamanism XP** 与 **Taming XP**，顺手冲过 **`A Cut Made`** 所需的 **萨满 Lv.25**（同时解锁回城法术 `Village Teleport`！）。

## 二、灵魂制作（Soulcrafting）与六大灵魂来源

施放萨满法术需要同时消耗**元素灵魂（Element Souls）**与**行动灵魂（Action Souls）**，且灵魂**必须放在随身背包（Backpack）内**（放在 Stash 仓库里无法触发施法）。

### 1. 三大元素灵魂（可在灵泉制作，或地牢/GEX 获取）
带 `Empty Soul` + 对应元素精华（`Essence`）前往三座圣泉交互即可合成（`v1.19+` 已移除繁琐二次确认弹窗，可快速连点）：

| 元素灵魂 | 颜色 | 制魂等级 | 单次 XP | 对应圣泉 | 1.21 地图位置 |
| --- | :---: | ---: | ---: | --- | --- |
| **Soul of Earth** | 绿色 | Lv.1 | `4` | **Well of the Plains** | 东部 **`WILDS`** 最东端 |
| **Soul of Fire** | 红色 | Lv.2 | `4` | **Well of Mirages** | 北部 **`MEADOW`** |
| **Soul of Water** | 蓝色 | Lv.5 | `5` | **Well of Mire** | 中南部 **`PEAK`** 东侧 |

### 2. 三大行动灵魂（副本掉落或 GEX 购买）

| 行动灵魂 | 颜色 | 获取来源 | 主要用途 |
| --- | :---: | --- | --- |
| **Soul of Ruin** | 黑色 | 地牢 / 暗影副本掉落 / `GEX` | 全部 6 个元素伤害法术（`Spear` / `Roar`） |
| **Soul of Echo** | 紫色 | 地牢 / 暗影副本掉落 / `GEX` | 两大传送法术（`Village Teleport` / `Ritual Site Teleport`） |
| **Soul of Wither** | 黄色 | 地牢 / 暗影副本掉落 / `GEX` | 点化变现 `Lesser Transmutation` 与吸血法术 `Bloodthirst` |

- **制魂推荐随从**：带 **`Rako`**、**`Tumsa`** 或 **`Karu`**（设为第 1 格随从时，Lv.99 最高 **25%** 概率让 `Empty Soul` 产出**双倍灵魂**，并照常给制魂 XP）。

## 三、萨满法术全表（Shamanism Lv.1–35）与 1.21.2 破盾机制

- **1.21.2 破盾重做**：6 个元素伤害法术已统一更名为 **`Spear`（破单个敌人的同属性护盾）** 与 **`Roar`（破敌方全体的同属性护盾）**。在重做后的 `Soul Searching` 战斗中，Ashurak 的 Zee 会开启地/火/水护盾，必须用对应属性 `Spear / Roar` 击破。
- **伤害加成因素**：战斗法术威力受 **Shamanism 等级**、法术基础威力与**属性克制**影响（例如火法术打草系 Zee 伤害更高）。

| 解锁等级 | 当前名称（旧版译名） | 分类 | 灵魂消耗（背包扣除） | 解锁途径 | 核心实战效果 |
| ---: | --- | :---: | --- | --- | --- |
| **Lv.1** | **草系单体 `Spear`**（原 `Stone Lance`） | 战斗 | `Soul of Ruin` ×1 + `Soul of Earth` ×1（黑1+绿1） | 等级自动解锁 | 单体草伤 30，击破单体地/草护盾 |
| **Lv.6** | **火系单体 `Spear`**（原 `Magma Strike`） | 战斗 | `Soul of Ruin` ×1 + `Soul of Fire` ×1（黑1+红1） | 等级自动解锁 | 单体火伤 30，击破单体火护盾 |
| **Lv.10** | **水系单体 `Spear`**（原 `Aqua Bolt`） | 战斗 | `Soul of Ruin` ×1 + `Soul of Water` ×1（黑1+蓝1） | 等级自动解锁 | 单体水伤 30，击破单体水护盾 |
| **Lv.13** | **草系全体 `Roar`**（原 `Quake Wave`） | 战斗 | `Soul of Ruin` ×1 + `Soul of Earth` ×2（黑1+绿2） | 等级自动解锁 | 全体草伤 10，击破敌方全体地/草护盾 |
| **Lv.17** | **火系全体 `Roar`**（原 `Inferno Burst`） | 战斗 | `Soul of Ruin` ×1 + `Soul of Fire` ×2（黑1+红2） | 等级自动解锁 | 全体火伤 10，击破敌方全体火护盾 |
| **Lv.21** | **水系全体 `Roar`**（原 `Tidal Surge`） | 战斗 | `Soul of Ruin` ×1 + `Soul of Water` ×2（黑1+蓝2） | 等级自动解锁 | 全体水伤 10，击破敌方全体水护盾 |
| **Lv.25** | **`Village Teleport`** | 实用 | `Earth` ×2 + `Water` ×2 + `Echo` ×1（绿2+蓝2+紫1） | 等级自动解锁 | 大世界**一键回城**，直达主城 **WAKATLAN** 仓库旁 |
| **Lv.30** | **`Lesser Transmutation`** | 实用 | `Earth` ×2 + `Fire` ×2 + `Wither` ×1（绿2+红2+黄1） | 等级自动解锁 | 将背包多余装备/道具直接点化换取 **`Spirit`** |
| **Lv.31** | **`Bloodthirst`** | 战斗 | `Water` ×2 + `Fire` ×2 + `Wither` ×1（蓝2+红2+黄1） | **5v5 Umbra 掉落卷轴** | 吸血型萨满战斗法术 |
| **Lv.35** | **`Ritual Site Teleport`** | 实用 | `Earth` ×2 + `Fire` ×2 + `Echo` ×1（绿2+红2+紫1） | **5v5 Umbra 掉落石板** | 大世界**一键直传**西北 **RUINS** 5v5 暗影地牢入口 |

- **萨满练级推荐随从**：带 **`Kosma`**、**`Inti`**、**`Yutu`** 或二阶 **`Rako → Rakoru`**（设为随从时，Lv.99 最高 **20%** 概率施法**零灵魂消耗**，大幅省魂冲级）。

## 四、`SPELL BOOK` 法术书与自动施法 `Auto-Cast` 实操（v1.21.2 实机）

自 `v1.20.1` 起，`SPELL BOOK` 只展示你**已经学会**的法术，并在顶部新增了紫色的 **`Auto-Cast`** 自动施法栏：

1. **大世界灰显是正常的，照样可以拖进自动槽**：
   - 在大世界非战斗状态下，6 个伤害法术会呈灰色不可直接点击，但你**依然可以直接按住图标拖进上方紫色 `Auto-Cast` 空格**（放进去后上栏会亮起彩色图标）。
2. **自动槽不止 4 格，可以横向滑动放第 5 个**：
   - 塞满肉眼可见的 4 个位置后，**沿紫色自动条横向拖动滚动**，右侧会露出新的空位，可继续拖入更多法术。
3. **回城 / 点化无需清空自动槽**：
   - 在大世界打开蓝手 `SPELL BOOK`，直接点击亮起的 **`Village Teleport`**（蓝紫光柱）或 **`Ritual Site Teleport`** 即可瞬移，顶部已配好的 `Auto-Cast` 槽位会完整保留。
4. **实战触发条件**：
   - 进地牢或打野时，需同步开启右上角 **`Auto-Play`（PC 快捷键 `A`，图标变绿）**；自动施法会对随机敌人释放已配置法术，照常消耗背包灵魂并获得全额 **Shamanism XP**。

## 五、驯服系统（Taming Phase 2）：装备门槛与最高 +10% PvE 红利

**Taming（驯服）** 是代表萨满战斗阅历的核心成长技能，随你携带 Zee 参与地牢、暗影本和野外战斗自然累积经验。自 **`v1.20.1`** 实装 **Taming Phase 2** 后，驯服等级直接关联两项关键收益：

### 1. 高阶装备穿戴门槛与“老装备不断档”保护
- **门槛范围**：高阶战斗装备按品级设有 Taming 等级门槛，从 **Genesis Rare 装的 Lv.15** 递增至 **顶级套装的 Lv.70**；具体需求可在每件装备详情页或 **`SKILLS → Taming`** 图鉴中查看。
- **完全无门槛（0 限制）清单**：所有 **Common 青铜 / 铁 / 钢装**、**戒指（Ring）**、**项链（Necklace）**、**节日套装**、**生活工具**、**无属性外观饰品**，以及**所有 Zee 与进化**均**没有任何 Taming 等级限制**。
- **已穿装备保护提醒**：如果更新前身上已穿着高于当前 Taming 等级的装备，**只要不脱下来就能继续生效**；但一旦卸下，在 Taming 练到门槛前将暂时无法重新穿上，换装前请先确认等级。

### 2. 永久免费全队 PvE 属性红利（最高 +10% HP / DMG / DEF）

| Taming 里程碑等级 | 当级新增全队加成 | 累计永久 PvE 加成（HP / DMG / DEF） | 生效范围 |
| --- | :---: | :---: | --- |
| **Lv.10** | `+1%` | **`+1%`** | 经典地牢 / 主线地牢 / 5v5 暗影 / Hollow Trials / 打野 |
| **Lv.30** | `+1%` | **`+2%`** | 同上 |
| **Lv.50** | `+1%` | **`+3%`** | 同上 |
| **Lv.75** | `+1%` | **`+4%`** | 同上 |
| **Lv.80 / 85 / 90 / 95** | 各 `+1%` | **`+5% → +8%`** | 同上 |
| **Lv.99（满级）** | **`+2%`** | **`+10%`** | 同上（**明确不带入 PvP 与 Heist**） |

> **如何核对实时加成与金色被动**：点右下角绿叶木面具打开 **`SHAMAN`** 面板，中间穿戴栏下方会直接显示你当前的 **Taming Level 与实时 PvE 百分比加成**；左侧属性栏下方列出所有激活的金色词条被动（鼠标悬停可读完整说明，如 `Reinforced Shields`、`Bloodthirst` 等）。至于 **萨满收藏家等级**（持有 Genesis Mask / Land 提供额外 XP 与 Spirit 加成，最高 Obsidian 段位 `+100%`），属于可选收藏加成，平民依靠 Taming 的免费 `+10%` 全队属性与常规配装即可畅玩全部 PvE 玩法。

---

**参考与致谢**：本文依据 [Zeeverse 官方 Shamanism / Soulcrafting / Taming 文档](https://gamedocs.zeeverse.com/gameplay/skills/shamanism)、[v1.20.1 / v1.21.2 官方更新日志](https://zeeverse.com/news/) 与 v1.21.2 实机面板校对编写；法术总表参考致谢 [關關 Notion 指南](https://guanguangjo.notion.site/Zeeverse-94424c0cd9c24a6d9c23f0afba1bb48b)。

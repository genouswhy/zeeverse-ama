---
slug: economy
title: 经济系统、货币互转与生活技能百科
subtitle: $VEE / Gold / Spirit 精确 1:1 互转矩阵、三大交易渠道与钓鱼/农耕/炼药/萨满全攻略
category: 经济与技能
icon: 💰
order: 4
verified_patch: 1.21.2
verified_date: 2026-12-27
confidence: official
summary: 一图看懂三大货币单双向互转规则、The Hoarder/GEX/Marketplace/OpenSea 分工，以及 1.21.2 实盘核验的生活技能配方。
---

> 想直接查询“手里资产 A 怎么换成 B、收多少手续费、能不能提现”？直接使用 [代币与经济专区 · 互转速查器](economy:#currency-helper)。

## 一、三大货币身份与精确互转矩阵

1.9.0 更名后，老攻略常把 `Coins` / `Gold` / `$VEE` 混为一谈，请一律以最新权威口径为准：

- **`Spirit`（原 `Coins`）**：游戏内纯链下养成资源，用于升级 Zee、强化词条、孵蛋、开宝箱等日常消耗。
- **`Gold`（原链下 `$VEE`）**：游戏客户端内显示的链下交易余额，用于在 **GEX** 与 **Marketplace** 买卖材料、装备与 Zee。
- **`$VEE`（链上代币）**：存在于 Arbitrum / Ronin / Ethereum 链上，也是官网网页端 Market 的展示计价单位。

| 转换方向 | 能否转换 | 兑换比例 | 官方入口与注意事项 |
| --- | --- | :---: | --- |
| **`$VEE → Gold`** | ✅ 可以 | **`1 : 1`** | 官网 `VEE → Deposit` 选 **`Gold`**（需链上 Gas） |
| **`Gold → $VEE`** | ✅ 可以 | **`1 : 1`** | 官网 `VEE → Withdraw`（**仅限整数单位**，提现至绑定钱包） |
| **`$VEE → Spirit`** | ✅ 可以 | **`1 : 1`** | 官网 `VEE → Deposit` 选 **`Spirit`**（⚠️ **单向充值，不可反提！**） |
| **`Gold → Spirit`** | ⚠️ 需中转 | **`1 : 1`** | 无直转按钮：先 `Withdraw` 成链上 `$VEE`，再 `Deposit` 成 `Spirit`（耗两次 Gas） |
| **`Spirit → $VEE`** | ❌ **不能** | — | 官网提现页没有 `Spirit` 入口，只进不出 |
| **`Spirit → Gold`** | ❌ **不能** | — | 游戏内无直转且无法提链，只能通过养成战力打本/生活技能产出道具再出售 |

## 二、三大卖货渠道与生活变现路径

1. **游戏内 `The Hoarder`（换 `Spirit`）**：位于 `WAKATLAN`、`RUINS`、`WILDS` 三大据点，收购链下掉落物、生活产物与遗物（Relics）。卖出前需先从 `Stash` 取出到随身背包；哪怕 **0 收藏品（0% 加成）** 的纯平民玩家，卖遗物依然是日常 `Spirit` 的核心来源（持有 Genesis Mask / Land 提升萨满收藏家等级可额外享最高 `+100%` 加成）。
2. **游戏内 `GEX` & `Marketplace` / 官网 Market（换 `Gold` / `$VEE`）**：
   - 位于主城 `WAKATLAN`，并与官网 [Market 页](https://zeeverse.com/app/account?tab=market) 共用同一套链下账本（游戏内显 `Gold`，网页端显 `$VEE`）；
   - **`GEX`**：流动性池，买卖可堆叠标准材料/消耗品（矿石、木头、鱼、鱼饵、药水、种子），手续费 **5%**；
   - **`Marketplace`**：固定价挂单买卖装备与 Zee 等非标单品（不支持 Genesis Mask 与 Land）。
3. **OpenSea（链上 NFT 市场）**：仅限已 `Mint` 上链的资产（`zeeverse-items`、`zeeverse-masks`、`zeeverse-lands`、`curve-4th-dimension`）。**创世面具与土地只能走链上渠道**。
4. **用生活技能赚 `Spirit` 与 `Gold`**：
   - **萨满 Lv.30 `Lesser Transmutation`**：消耗灵魂球直接把多余背包物品点化为 `Spirit`；
   - **`Clay Masks`（黏土面具）**：完成 `The Mudman` 支线后采黏土加水批量制作并卖给村民赚 `Spirit`；
   - **采集加工卖 GEX**：钢锭（`Steel Bar`）、能量药水、草药与高阶矿木市场需求稳定。

## 三、核心生活技能全速查

### 1. 钓鱼与烹饪（Fishing & Cooking）
- 必须使用真正的**鱼竿**（`Fishing Stick`、`Bamboo/Bronze/Iron/Steel/Enchanted Fishing Pole`）搭配 `Fishing Bait`，`Wood Rod` 只是合成木料。
- 在营火（`WAKATLAN` 与 `WILDS` 各有营火）烤熟生鱼获得烹饪经验，烤鱼放入 Travel Bag 可在战斗中拖给受伤的 Zee 回血（每回合 1 次）。**1.16.0 后熟鱼不能换能量药**。

### 2. 农业与堆肥（Farming & Compost）
- **三件套**：`Garden Rake`（除草）、`Bucket of Water`（河边取水浇水）、`Garden Scissors`（收获享 +10% 额外产出，或直接砍除病株）。
- **生病处理**：作物有 **10%** 概率生病，可用 `Cure Sickness Potion` 救活，低级廉价种子也可直接用剪刀清除重种。
- **堆肥（Compost）**：投入 10 颗种子或 5 株作物制堆肥，必须在**播种后、浇水前**施用，高于解锁等级每 5 级提高多倍收获率（上限 +15 级给 5% 四倍收获）。

| 种子名称 | 解锁等级 | 生长周期（4 阶段） | 收获经验 |
| --- | ---: | --- | ---: |
| `Sunflare Seed` | Lv.1 | `15m × 4`（1 小时） | `30 XP` |
| `Moonbloom Seed` | Lv.10 | `30m × 4`（2 小时） | `75 XP` |
| `Crimsoncap Spore` | Lv.25 | `1h × 4`（4 小时） | `180 XP` |
| `Tentaflora Seed` | Lv.50 | `2h × 4`（8 小时） | `600 XP` |

### 3. 草药学与炼药（Herbalism）
- 将 `Empty Vial`（GEX 购买或击败高阶野生 Lapsa/Fipsa 掉落）**拖到任意水域装水**得 `Vial of Water` → 与作物合成 `Potion Mix` → 加入副材料（常规产自副本 Boss 层、Mulcher 或 GEX）。
- **1.21.2 新增 3 种采集经验药水**：分别提升 **Fishing / Woodcutting / Mining XP `+30%`**，持续 **30 分钟**，消耗采集掉落的稀有 Spirit 材料制作，**三种加成可同时生效**。
- **常用实盘核验配方**：
  - `Cure Sickness Potion`（Lv.1 / 20 XP）：`Sunflare Potion Mix` + `Stray Teeth`
  - `Unfinished Pink Dye`（Lv.1）：`Sunflare Potion Mix` + `Glooper`（任务需再烤制）
  - `Potion of Guarding`（Lv.4）：`Sunflare Potion Mix` + `Frozen Scales`
  - `Potion of Fortuity`（Lv.8）：`Moonbloom Potion Mix` + `Strange Cake`
  - `Potion of Swiftness`（Lv.20）：`Crimsoncap Potion Mix` + `Tickly Feather`
  - `Potion of Truth`（Lv.25 任务）：`Vial of Water` + 主城 `Tuno` 发放的紫色任务材料
  - `Potion of Power`（Lv.36）：`Tentaflora Potion Mix` + 对应副材料
  - *口径与性价比提示*：旧版官方文档仍写老倍率（如 100%/30%），当前游戏内标准增益药水（Guarding / Fortuity / Swiftness / Power）以官方物品目录的 **12%** 为准。日常打怪或单刷世界 Boss 时，**`Potion of Power` 成本偏贵**，平民优先消耗性价比更高的 **`Potion of Fortuity`（暴击）** 与 **`Potion of Guarding`（防御）** 即可。

### 4. 木匠重做（1.21.2）与萨满法术全表（Lv.1–35）
- **木匠秒做（Woodworker Rework，1.21.2）**：支付额外金币即可瞬间将原木制作成木杆（rods）、木板（planks）与树干（trunks），零动画零等待直接进背包。
- **萨满法术（Shamanism）**：完成 [Soul Searching](quests:soul-searching) 后开启；1.21.2 起 6 个伤害法术统一更名为 **`Spear`（破单体同属性护盾）** 与 **`Roar`（破全体同属性护盾）**；高阶卷轴（如 `Bloodthirst`、`Ritual Site Teleport`）由 5v5 暗影 Boss 掉落解锁。

| 技能等级 | 技能定位 / 历史译名 | 灵魂消耗 | 核心实战效果 |
| ---: | --- | --- | --- |
| Lv.1 | **草系单体 `Spear`**（原 `Stone Lance`） | 黑 1 + 绿 1 | 单体草伤 30，击破单体地/草护盾 |
| Lv.6 | **火系单体 `Spear`**（原 `Magma Strike`） | 黑 1 + 红 1 | 单体火伤 30，击破单体火护盾 |
| Lv.10 | **水系单体 `Spear`**（原 `Aqua Bolt`） | 黑 1 + 蓝 1 | 单体水伤 30，击破单体水护盾 |
| Lv.13 | **草系全体 `Roar`**（原 `Quake Wave`） | 黑 1 + 绿 2 | 全体草伤 10，击破敌方全体地/草护盾 |
| Lv.17 | **火系全体 `Roar`**（原 `Inferno Burst`） | 黑 1 + 红 2 | 全体火伤 10，击破敌方全体火护盾 |
| Lv.21 | **水系全体 `Roar`**（原 `Tidal Surge`） | 黑 1 + 蓝 2 | 全体水伤 10，击破敌方全体水护盾 |
| Lv.25 | **`Village Teleport`** | 绿 2 + 蓝 2 + 紫 1 | 立刻传送回南方主城 **WAKATLAN** 仓库旁 |
| Lv.30 | **`Lesser Transmutation`** | 绿 2 + 红 2 + 黄 1 | 将背包多余装备/物品直接点化为 **Spirit** |
| Lv.31 | **`Bloodthirst`**（5v5 卷轴解锁） | 蓝 2 + 红 2 + 黄 1 | 吸血萨满攻击 |
| Lv.35 | **`Ritual Site Teleport`**（5v5 石板解锁） | 绿 2 + 红 2 + 紫 1 | 立刻传送至西北 **RUINS** 5v5 暗影地牢入口 |

## 四、驯服（Taming）二阶段加成、上下链与常用合约速查

- **Taming 二阶段装备门槛与免费 PvE 属性红利（1.20.1 起生效）**：
  - 高阶装备现设有穿戴所需的 Taming 等级（从 Genesis Rare 装 Lv.15 到顶级套装 Lv.70；但**所有 Common 青铜/铁/钢装、戒指、项链、节日套、生活工具与无属性饰品均无 Taming 限制**，Zee 与进化也无限制；已穿在身上的高阶装只要不脱下可继续生效）。
  - 升级 Taming 会为全队在 **地牢 / Umbra / Hollow Trials / 打野** 提供永久免费 **`HP / DMG / DEF` 加成**（Lv.10/30/50/75/80/85/90/95 各 `+1%`，Lv.99 额外 `+2%`，最高合计 **`+10%`**；不适用于 PvP 与 Heist）。
  - **Spell Auto-Cast**：可在 Spell Book 中把常用伤害法术拖入自动施放槽，挂自动打本/打野时同步消耗灵魂并涨萨满 XP。
- **资产上下链（Mint / Deposit）与宝箱实用规则**：
  - 执行链下转链上（`Mint`）或链上存进游戏（`Deposit`）前，物品**必须先放入仓库（Stash）**；从仓库转出至自托管钱包需先取回背包 → 长按/右键 `Transfer` → 填自定义地址；移动端无 Web3 入口，灰显链上资产请切桌面 Web/Epic 端操作。
  - **地上宝箱 2 分钟保护期**：非自己打掉的随机宝箱 2 分钟内不可拾取；**`Sunken Treasure Chest`（沉没宝箱）**需放进背包后**长按**唤出 `Open`；**藏宝图**单次最多持有 **1 张**（随打随挖）。

### 核心链上资产与代币合约速查

| 资产 / 代币 | 所在网络与标准 | 官方合约地址 |
| --- | --- | --- |
| **`$VEE`（Ronin）** | Ronin ERC-20 | `0x3536ed2548a5e2fc66a8448cc62394ff6d60159e` |
| **`$VEE`（Arbitrum）** | Arbitrum ERC-20 | `0x0caadd427a6feb5b5fc1137eb05aa7ddd9c08ce9` |
| **`$VEE`（Ethereum）** | Ethereum ERC-20 | `0x7616113782AaDAB041d7B10d474F8A0c04EFf258` |
| **`$FOREST`**（总量 10 亿） | BNB Chain | `0x11cf6bf6d87cb0eb9c294fd6cbfec91ee3a1a7d0` |
| **Genesis Mask**（3,333 个） | Ethereum ERC-721 | `0xD2dF37a48162eeb6520e0bE975d7693fd72d5316` |
| **Zeeverse Land**（3,333 块） | Ethereum ERC-721 | `0xBe3A930e8c9dEeA1daE40a192fD221cc65Aed4E6` |
| **Soul Shard** | Arbitrum ERC-721 | `0xae74336394AfC7280192771BE284024Bd39c3744` |
| **Cosmetic Items / 装备** | Arbitrum ERC-1155 | `0x58318BCeAa0D249B62fAD57d134Da7475e551B47` |

---

**参考与致谢**：本文规则由本站综合 [Zeeverse 官网 Market](https://zeeverse.com/app/account?tab=market)、[官方 Farming / Herbalism 文档](https://gamedocs.zeeverse.com/gameplay/skills/farming) 与 [1.20.1 / 1.21.2 更新公告](https://zeeverse.com/news/1-21-2-release-notes) 独立重写；萨满法术表、合约与钱包操作要点参考致谢 [關關 Notion 指南](https://guanguangjo.notion.site/Zeeverse-94424c0cd9c24a6d9c23f0afba1bb48b)。

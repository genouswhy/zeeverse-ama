---
slug: economy
title: 经济系统、货币互转与交易市场百科
subtitle: $VEE / Gold / Spirit 精确 1:1 互转矩阵、三大交易渠道、上下链规则与官方合约速查
category: 经济与市场
icon: 💰
order: 4
verified_patch: 1.21.2
verified_date: 2026-12-30
confidence: official
summary: 一图看懂三大货币单双向互转规则、The Hoarder/GEX/Marketplace/OpenSea 分工、上下链操作与官方链上合约速查。
---

> - 想直接查询“手里资产 A 怎么换成 B、收多少手续费、能不能提现”？直接使用 [代币与经济专区 · 互转速查器](economy:#currency-helper)。
> - 想查 **钓鱼 / 伐木 / 采矿 / 农耕 / 炼药 / 制作** 等 8 大生活技能等级与配方？已独立至 [🎣 生活技能全指南](guide:life-skills)。
> - 想查 **萨满法术、制魂灵泉、Auto-Cast 与 Taming 二阶段**？已独立至 [🔮 萨满技能、制魂与驯服指南](guide:shaman-skills)。

## 一、三大货币身份与精确互转矩阵

1.9.0 更名后，老攻略常把 `Coins` / `Gold` / `$VEE` 混为一谈，请一律以最新规则为准：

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
4. **用生活技能与萨满法术稳定变现**：
   - **萨满 Lv.30 `Lesser Transmutation`**：消耗灵魂球直接把多余背包物品点化为 `Spirit`（详见 [萨满技能指南](guide:shaman-skills)）；
   - **`Clay Masks`（黏土面具）**：采黏土在主城制陶轮加水批量制作，卖给商店赚 `Spirit`；
   - **采集加工卖 `GEX`**：钢锭（`Steel Bar`）、高阶鱼与药水（含 1.21.2 三种采集 `+30%` 经验药）、`Elder` 原木与草药市场需求稳定（完整配方与随从搭配见 [生活技能全指南](guide:life-skills)）。

## 三、资产上下链（Mint / Deposit）与宝箱实用规则

- **上下链铁律**：执行链下转链上（`Mint`）或链上存进游戏（`Deposit`）前，物品**必须先放入仓库（Stash）**；从仓库转出至自托管钱包需先取回背包 → 长按/右键 `Transfer` → 填自定义地址；移动端无 Web3 入口，灰显链上资产请切桌面 Web / Epic 端操作。
- **地上宝箱 2 分钟保护期**：非自己打掉的随机宝箱 2 分钟内不可拾取；**`Sunken Treasure Chest`（沉没宝箱）**需放进背包后**长按**唤出 `Open`；**藏宝图**单次最多持有 **1 张**（随打随挖）。
- **熟鱼不再换能量药**：自 `v1.16.0` 起，烤鱼与 `$HRT` 均不可兑换能量药，切勿按早期旧视频屯鱼换体。

## 四、核心链上资产与代币合约速查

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

**参考与致谢**：本文规则由本站综合 [Zeeverse 官网 Market](https://zeeverse.com/app/account?tab=market) 与 [官方更新公告](https://zeeverse.com/news/) 独立核验；合约与钱包流转要点参考致谢 [關關 Notion 指南](https://guanguangjo.notion.site/Zeeverse-94424c0cd9c24a6d9c23f0afba1bb48b)。

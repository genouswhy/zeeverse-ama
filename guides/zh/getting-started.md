---
slug: getting-started
title: 新手入坑、避坑清单与任务速查
subtitle: 账号钱包分工、体力机制、平民起手推荐及主线战役与支线任务指南
category: 新手与任务
icon: 🧭
order: 1
verified_patch: 1.21.2
verified_date: 2026-12-30
confidence: official
summary: 从注册绑钱包、能量恢复到平民起手阵容、10 大避坑红线与主线战役及全部支线任务卡关解法。
---

## 一、账号注册、钱包边界与跨端注意

- **推荐注册顺序**：先在官网（[zeeverse.com](https://zeeverse.com/)）用邮箱注册账号，再到 `Account > Connected Wallets` 绑定自己的自托管钱包（如 MetaMask / OKX Wallet），不建议在手机端裸注册。
- **游戏内托管钱包 vs 自托管钱包**：账号会自动创建一个游戏内 **Zeeverse Wallet**（用于便捷链上交互，但私钥托管在平台）；贵重 NFT（如 Genesis Mask、Land）建议留在自托管钱包。无论装备、Zee、面具或土地放在链下账号、托管钱包还是绑定后的自托管钱包中，都可直接在游戏内生效。
- **移动端（Android / iOS）限制**：移动版客户端**不提供 Web3 钱包连接与链上交易入口**。若在仓库（`Stash`）中看到灰显的链上资产，需切换至**桌面浏览器 Web 端或 Epic Games 端**，选择正确网络后执行 `Deposit` / `Transfer`。
- **资产上下链前提**：执行链下转链上（`Mint`）或链上存入游戏（`Deposit`）前，物品必须先放进 **Stash 仓库**（不能留在随身背包），并确认对应链上有少量 Gas（如 Ronin 需少量 `RON`，否则部署钱包会报 Gas 不足）。

## 二、能量（Energy）与新手开荒铁律

- **体力恢复**：每 **1 小时**自然恢复 **1 点能量**，自然上限 **10 点**；每喝 1 罐 `Energy Potion` 回复 1 点能量，主要用于挑战经典地下城、主线地牢（`The Well` / `The Ship` / `The Wicker`）与 5v5 暗影副本等。前期依靠自然回体（24 点/天）已足够开荒，不必急着花 `Gold` 买高价能量药或 `Potion of Power`。
- **平民起手与稀有度真相**：
  - 在 [全 Zee 交互图鉴](db:zees) 中按获取方式分为 **`常规蛋池`** / **`主线赠送`** / **`活动限定`** / **`早期蛋 / 存量稀少`**——**稀缺创世宠绝不等于新人靠刷本「等一等就能凑齐」**。
  - 火系 `Matoka` 与 `Niska`、`Shukti` 属早期 0.1 ETH 铸造蛋、市面存量极少；火狐 `Fipsa` 出自限量绝版 `Mr. Block` 盲盒（总量 666）。没有二级市场预算的新人，**不要为了干等它们而搁置开荒**。
  - **平民核心推荐**：常规链下蛋池中，优先培养 **Zoomba**（5v5 副本最核心的群体回血与驱散辅助，进化后附带灼烧和致盲；注：单宠自动世界 Boss 战表现一般，详见 [Mulcher 指南](guide:mulcher)）、**Chomp**（水系主力，弹射眩晕+潜影增伤）、**Taka**（草系清增益高伤输出）以及 **Drax**（厚盾嘲讽新手坦克）。**火系进化优先升 Zoomba，不要优先拉 Chaka**（Chaka 仅用于任务和过渡）。
  - **野外打怪掉蛋目标**：2026-11-05 与 11-19 AMA 透露，官方希望玩家每打约 **20–30 只野外 Zee** 有不错概率获得对应物种蛋（[2026-11-19 AMA](ama:2026-11-19)，无固定单局百分比或保底阈值，且不含 Lapsa）。
- **平民起步装备路线**：零氪前期直接穿任务、副本掉落或锻造出的基础白蓝装/青铜铁钢装过渡即可；稍有积累后优先考虑性价比高的 **Bird Person（鸟人套）**（三系不重复阵容触发全队 `+10% DMG`）；完整平民与高配组队配装见 [常用 Build 推荐](builds:)。

## 三、新手高频避坑 10 条

1. **烤鱼不能换能量药**：自 `1.16.0` 起，熟鱼与 `$HRT` 均已取消兑换能量药功能；烤鱼目前仅用于提升烹饪等级和放入 Travel Bag 在战斗中回血。
2. **`Wood Rod` 不是鱼竿**：名字带 `Wood Rod` 的物品（如 `Spirit Wood Rod`）全部是工具合成组件，真正能钓鱼的是 `Fishing Stick` 与 `Bamboo / Bronze / Iron / Steel / Enchanted Fishing Pole`，详见 [408 官方物品库](db:items)。
3. **升级会清空溢出经验**：Zee 达到升级经验线后请**立刻升级**，千万不要攒几万经验再连升——每次升级都会把超出的溢出经验直接归零！详见 [快速升级与经验表](guide:leveling)。
4. **`Spirit` 只进不出**：`$VEE` 可以 1:1 充值成 `Spirit`，但 **`Spirit` 无法提现成 `$VEE` 或换回 `Gold`**，充值前务必看清选的是 `Gold` 还是 `Spirit`。详见 [代币与经济专区](economy:)。
5. **`Just One More Thing` 任务已禁用**：该支线自 `1.21.0` 起已暂停（保留旧进度），别再按旧视频满世界找 NPC。
6. **`Soulchain` 已改名为 `Soul Searching`**：对话、目标与奖励均已重做（保留原进度），Ashurak 新增地/火/水护盾，需用对应属性萨满法术（`Spear` 单体 / `Roar` 全体）破盾。参见 [2026-12-17 AMA 原声（05:21）](transcript:2026-12-17#t-321)。
7. **任务钓错鱼用完鱼饵不会卡死**：回到发放任务鱼饵的 NPC 处继续对话即可补领。
8. **别按 2025 旧地图攻略跑图**：`1.21.0` 已彻底手工重做大世界，绝大部分设施与矿点已迁址，请配合游戏内地图左侧 Legend 搜索框或查阅 [1.21 大世界地图指南](guide:world-map)。
9. **沉没宝箱打不开？长按！**：`Sunken Treasure Chest` 需放入随身背包后**长按**唤出 `Open` 按钮；大世界地上他人掉落的随机宝箱有 **2 分钟保护期**。
10. **旧版 Heist Token 不可用**：若仓库有票却提示 `not enough heist tokens`，需确认是否为新版票券（`1.21.2` 已修钱包加载问题）。

## 四、首周开荒行动路线图（Day 1 → 中期成型）

不必翻遍零散帖子，直接按这 4 个阶段推进就能少走 90% 弯路：

1. **Day 1（落地 30 分钟内）**：
   - 通关 [Rocky Landing](quests:rocky-landing) 跳崖出村 → 顺手一起接完主城两个零门槛任务 [Crooked, But Standing](quests:crooked-but-standing)（免费拿斧/锤/鱼竿/鱼饵 + 500 Spirit）和 [Root of the Problem](quests:root-of-the-problem)（领 `Sunflare` 种地并找孵化场旁 **Kleg** 免费拿任务版空瓶与 `Stray Teeth`，赚 1,250 Spirit）。
   - 去庇护所编满当前可用出战位（新手前期 3 格，第 4–5 格需 Soul Shard 解锁；平时想调队序或切换第 1 格绿色 **`Follower`** 随从无需回庇护所，任意位置点右下角粉红色 **Zoomba 图标**打开 `TEAM` 面板按 6 点手柄上下拖拽即可，单击只看属性与升级）、把烤鱼放进 Travel Bag 战斗回血，开始推进 [主线战役 Part 1](quests:main-campaign#part-1)。
2. **Days 2–4（解锁核心机制与交通网）**：
   - 顺着自然回体（24 点/天）推进 [主线 Part 2（The Well）](quests:main-campaign#part-2)，同步将伐木练到 Lv.10 完成 [Mask of Roots](quests:mask-of-roots)（戴面具打任意野生 Zee 必掉 `Empty Soul`！）。
   - 用常规蛋池把 **Zoomba / Chomp / Taka / Drax** 拉起来，每级达线立刻点升级；穿无 Taming 门槛的青铜/铁/钢 Common 装或逐步凑一套 **Bird Person（鸟人套）**。
3. **Week 1（解锁刷级终局与萨满法术）**：
   - 推完 [主线 Part 3](quests:main-campaign#part-3) 解锁 **`The Ship`（12F）** 与 **`The Wicker`（14F，0 阶基础 590 XP/场，随收藏家段位最高至 1,180）**，打通三图腾快传网。
   - 伐木 Lv.20 后完成 [Soul Searching](quests:soul-searching) 解锁制魂与萨满法术，并在 Spell Book 拖入 **Spell Auto-Cast** 槽位边刷本边涨萨满经验。
4. **中后期解锁**：
   - 达标生活等级后完成 [The Oath](quests:the-oath)（解锁 12h 一次的 Hollow Trials 与 25k Spirit 文物）和 [A Cut Made](quests:a-cut-made)（解锁 5v5 Stronghold of Umbra），并按 [Mulcher 世界 Boss 指南](guide:mulcher) 参与 30 分钟一轮的开放世界 Boss 战。

## 五、站内独立专区直达

| 进阶方向 | 推荐下一步直达板块 |
| --- | --- |
| **主线三章 + 全部 10 条任务完整独立图文流程** | [📜 任务攻略专区（每条均含独立分步攻略与防卡关指南）](quests:) |
| **每日登录签到（Day 2–6 实测）、Sirel 5 档礼物与每日任务** | [🎁 每日奖励与日常任务全指南](guide:daily-rewards) |
| **战斗专题：普通地牢、5v5 暗影与 0 体力 Hollow Trials 无尽叠盾冲层** | [🏰 普通地牢](guide:dungeons) · [🌑 暗影 5v5](guide:umbra) · [♾️ 无尽试炼](guide:hollow-trials) |
| **抄作业：地牢 / 世界 Boss / Heist 进攻与防守阵容配装** | [⚔️ 常用 Build 推荐（平民 & 高配双版本）](builds:) |
| **查全部 27 种 Zee 原画、Lv.1–99 滑块面板与 7 属性克制盘** | [🐉 Zee 全图鉴 & 属性克制](db:zees) |
| **查 9 大套装、核心武器面具盾牌、408 物品与 `$VEE / Gold / Spirit` 互转** | [🛡️ 装备与物品库](db:items) · [💰 代币与经济专区](economy:) |
| **查 8 大生活技能（钓鱼/伐木/采矿/农耕/炼药）与萨满法术/制魂/驯服** | [🎣 生活技能全指南](guide:life-skills) · [🔮 萨满技能与驯服指南](guide:shaman-skills) |
| **算 Lv.1→50 / Lv.51→99 刷本场次与体力天数** | [⚡ 升级经验与体力计算器](tool:xp-calculator) · [⚡ 快速升级攻略](guide:leveling) |

---

**参考与致谢**：本文为本站综合 [Zeeverse 官方游戏文档](https://gamedocs.zeeverse.com/gameplay/quests) 与 [1.20.1 / 1.21.2 更新公告](https://zeeverse.com/news/) 独立编写的完整开荒指南；账号钱包与社区实战经验参考致谢 [關關 Notion 指南](https://guanguangjo.notion.site/Zeeverse-94424c0cd9c24a6d9c23f0afba1bb48b) 与 [@jaydenyapTV](https://www.youtube.com/@jaydenyapTV)。

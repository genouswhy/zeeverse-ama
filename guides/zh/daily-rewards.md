---
slug: daily-rewards
title: 每日奖励与日常任务全指南
subtitle: 7 日登录签到（Daily Gifts）、Sirel 每日在线倒计时礼物与每日任务（Daily Quests）一览
category: 新手与任务
icon: 🎁
order: 2
verified_patch: 1.21.2
verified_date: 2027-01-02
confidence: verified
summary: 汇总三套独立日常系统（7 日登录签到完整 7 天实测、Sirel 右上角贝壳 5 档倒计时礼物实拍与每日任务重置机制/样例），含实机截图。
---

> 本页全部规则、数值与实机截图均于 **`v1.21.2`（2027-01-02）** 对照官方公告、账号日志与实机录屏核验确认。

## 一、三套日常系统总览

游戏内与日常领取直接相关的系统共有 **3 套**，**彼此独立结算**、均**不消耗体力（Energy）**；全部入口就在**右上角常驻工具栏**，不用跑回找 NPC：

![右上角 HUD：贝壳 READY 2/5 与右侧带星循环箭头的 Daily 入口](../../media/guides/daily-rewards/hud-ready.webp)

| 系统名称 | 游戏内入口 | 刷新与倒计时规则 | 已知奖励 |
| --- | --- | --- | --- |
| **7 日登录签到（`DAILY GIFTS`）** | 右上角 **`↻★` 图标** → 面板左侧 | 每日重置（实测 **`00:00 UTC` = 北京时间 `08:00`**），7 天循环 | 共 **`Spirit ×4,500` + `Energy Potion ×15` + `Sunken Chest ×4`** |
| **Sirel 每日礼物（`Sirel's Gifts`）** | 右上角 **贝壳图标**（发光显示 `READY x/5`） | 当日 5 档倒计时（`5m / 10m / 30m / 1h / 2h`），**领完才开始下一档**，离线继续计时 | `Spirit`、鱼类、药水、鱼饵、堆肥、种子 |
| **每日任务（`DAILY QUESTS`）** | 与 `DAILY GIFTS` 同屏右侧 | 每日 **`00:00 UTC`（北京时间 `08:00`）** 刷新 **4 项**独立进度条任务 | **`Spirit` + 对应技能 XP** |

> **操作小贴士**：`DAILY GIFTS` 与 `DAILY QUESTS` 显示在同一面板的左右两侧；**签到不会推进每日任务进度条**，需要分别完成并手动领取。

## 二、7 日登录签到奖励表（完整 7 天实测）

以下全部 7 天均已通过 `2027-01-02` 实机面板与账号 `[daily-rewards]` 日志双重核验：

![DAILY GIFTS 与 DAILY QUESTS 实机面板（含重置倒计时 14h 11m 37s）](../../media/guides/daily-rewards/daily-panel.webp)

| 天数 | 实测奖励 | 备注 |
| --- | --- | --- |
| **Day 1** | **`Spirit ×500`** | 蓝色火焰图标 `500` |
| **Day 2** | **`Sunken Chest ×1`** | 放入随身背包后**长按**选择 `Open` 开启（见 [物品库](db:items)） |
| **Day 3** | **`Energy Potion ×5`** | 每瓶立刻恢复 1 点能量 |
| **Day 4** | **`Spirit ×1,000`** | 链下绑定币，不可提现 |
| **Day 5** | **`Spirit ×3,000`** | 链下绑定币，不可提现 |
| **Day 6** | **`Energy Potion ×10`** | 每瓶立刻恢复 1 点能量 |
| **Day 7** | **`Sunken Chest ×3`** | 悬停说明：`Contains a treasure of the deep` |

![Day 7 奖励 Sunken Chest ×3 悬停说明](../../media/guides/daily-rewards/day7-tooltip.webp)

- **一轮 7 天合计**：`Spirit ×4,500` + `Energy Potion ×15` + `Sunken Chest ×4`。

## 三、Sirel 每日倒计时礼物（v1.20.0+）

自 `2026-12-01`（Patch `1.20.0`）起，不用再专门跑回找 **Sirel**——直接点右上角发光的 **贝壳按钮（`READY x/5`）** 即可弹出领取界面：

![Sirel 每日礼物 Gift 2/5 实拍：开出 Potion of Guarding ×1](../../media/guides/daily-rewards/sirel-claim.webp)

点击绿色 **`CLAIM`** 领取后，右上角贝壳立刻切换为下一档倒计时（下图为领完 `2/5` 后进入 `3/5` 的 **`30:00`** 倒计时）：

![领完 Gift 2/5 后右上角立刻切为 30:00 3/5 倒计时](../../media/guides/daily-rewards/hud-timer.webp)

| 档位 | 等待时长 | 机制说明 |
| --- | --- | --- |
| **Gift 1** | `5 分钟` | 登录后第 1 份礼物 |
| **Gift 2** | `10 分钟` | 领完 Gift 1 后倒计时；**2027-01-02 实拍开出 `Potion of Guarding ×1`** |
| **Gift 3** | `30 分钟` | 领完 Gift 2 后倒计时（见上图 `30:00 3/5`） |
| **Gift 4** | `1 小时` | 领完 Gift 3 后倒计时 |
| **Gift 5** | `2 小时` | 领完 Gift 4 后倒计时 |
| **Bonus Gifts** | 随机间隔 | 领完第 5 份后持续触发至每日重置 |

- **倒计时规则**：必须**手动领取当前档位**才会开启下一档倒计时，开启后**离线也会继续计时**。
- **官方公告确认奖池范围**（`2026-12-01` `#announcements`）：
  - **`Spirit`**（货币）
  - **`Fishing Bait`（鱼饵）** — 也可从地牢/暗影副本掉落或 `GEX` 获取
  - **`Compost`（堆肥）** — 也可在农场堆肥箱制作或商店购买
  - **`Seeds`（种子）** — 如 `Sunflare Seed` / `Moonbloom Seed` / `Crimsoncap Spore` 等（具体单品概率待玩家样本积累）
  - **`Fish`（鱼类）** — 具体鱼种与数量待玩家样本积累
  - **`Potions`（药水）** — 已实拍确认 **`Potion of Guarding ×1`**（Gift 2/5）；其余药水是否入池待后续样本确认

## 四、每日任务（`DAILY QUESTS`）

- 自 `1.16.0` 起常驻提供 **4 项每日任务**，各自带独立进度条，完成后回到同一面板手动领取。
- **重置时间**：实拍面板显示 `Daily reset in: 14h 11m 37s`（拍摄时刻 `2027-01-02 17:48:23 CST`），对应每日 **`00:00 UTC`（北京时间 `08:00`）** 刷新。
- **实拍 4 项任务样例（2027-01-02）**——全部 4 项合计 **`Spirit ×1,250` + 对应 XP**：

| 任务目标 | 进度 | Spirit 奖励 | 额外 XP 奖励 |
| --- | :---: | :---: | :---: |
| **`Mine 5 Copper`**（挖 5 个铜矿） | `0/5` | **`250`** | Mining **`+50 XP`** |
| **`Craft 1 Bucket`**（制作 1 个水桶） | `0/1` | **`250`** | Crafting **`+40 XP`** |
| **`Defeat 10 wild Gongo`**（击败 10 只野生 Gongo） | `0/10` | **`500`** | 紫色徽章 **`+100 XP`** |
| **`Visit the Sanctuary`**（访问庇护所） | `0/1` | **`250`** | 紫色徽章 **`+10 XP`** |

> 每日任务池会轮换（如采集、制作、打指定野生 Zee、访问设施等），上表为当日实拍样例，不代表唯一固定任务。

## 五、顺手别漏的其他周期奖励

| 周期玩法 | 冷却 / 上限 | 核心产出 | 专题入口 |
| --- | --- | --- | --- |
| **Hollow Trials（无尽试炼）** | **0 体力** · 每 12 小时 1 次 | 古董遗物（换 Spirit）、三大灵魂（实测 ×5–50） | [♾️ 无尽试炼攻略](guide:hollow-trials) |
| **Heist Vault（金库收益）** | 按小时产出 · **最多积攒 72 小时** | `$HRT`（需配守库 Zee 与有效 Soul Shard） | [🏴 Heist 掠夺攻略](guide:heist) |
| **Mulcher（世界 Boss）** | 每 30 分钟刷新 · 日上限 100 次 | 种子、炼药副料、`Mulch Pile`、`Moku Egg`（1%） | [🌿 世界 Boss Mulcher](guide:mulcher) |

## 六、相关直达

- **新手开荒总览与 10 大避坑**：[🧭 新手入坑攻略](guide:getting-started)
- **查所有道具获取来源与配方**：[🛡️ 装备与物品库](db:items)
- **钓鱼、堆肥、种植与炼药全表**：[🎣 生活技能全指南](guide:life-skills)
- **`$VEE` / `Gold` / `Spirit` 与 `GEX` 交易所**：[💰 代币与经济专区](economy:)

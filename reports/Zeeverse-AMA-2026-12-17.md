# Zeeverse AMA 深度总结

2026 年 12 月 17 日｜年末双周 Community Call｜主要发言 Jackal（Euler 身在日本缺席），另有玩家在聊天区提问｜录音约 41 分 17 秒

这期最值得问的是，**在 2026 年交出 41 次更新、刚把重做世界地图与首个开放世界 Boss Mulcher 推上线后，Zeeverse 明年打算如何改变“95% 副本靠自动战斗”的现状，并把新机制 Zee、世界 Boss 与部族领地战拼成更有策略深度的长期循环？**

这是 2026 年最后一场 Community Call，Euler 身在日本未出席，由 Jackal 独自回顾全年数据并勾勒 2027 年的设计方向。会前刚落地的 1.20.1 与 1.21.0 把 Taming 二期、重做后的世界地图、城镇 NPC、11 件装备平衡和首个世界 Boss **Mulcher** 推入实盘。开场谈到 Mulcher 遭高强度蹲守时，Jackal 宣布团队会把其刷新时间从 60 分钟缩短至 **30 分钟**，使理论刷新机会翻倍，但也明确不会为这只 Boss 加入全员参与保底。面对全年 150 万次副本里有 95% 靠自动战斗打完的现状，Jackal 把明年的尝试落在了三条并行的线上：引入类团本结构（先通首座副本、中途解谜再战 Boss）的主线第四段与 **Soul Searching** 任务重做、围绕 **天气系统** 与 **决斗者（Duelists）** 展开的新机制 Zee，以及已经设计了数月的 **Lands、部族设施与部族战**——同时他把 **EVO3 在 2027 年落地的概率明确定为 0%**，并重申 EVO2 的 99 级上限不会调整。

## 一、2026 年终数据复盘：41 次更新、95% 自动刷本，以及应对自动战斗的下一站

[00:00](#t=0)

**会前两版更新已把上一期预告的主力内容实装上线。** 12 月 7 日的 **1.20.1** 上线了 Taming 二期（高阶装备新增 15–70 级 Taming 穿戴门槛，Taming 最高在 99 级为 PvE 提供 +10% 生命／伤害／防御，已穿戴装备不强行卸下）与自动战斗法术自动施放。12 月 14 日的 **1.21.0** 正式发布手工重做的新世界地图（涵盖 Meadow、Woods、Ruins、Jungle、Wilds、Grove 与 Peak 七个区域，Ruins 与 Wilds 各新增 Stash、Hoarder 与 Sanctuary，且 GEX、Marketplace 和 Sanctuary 均配齐 NPC）、首个世界 Boss **Mulcher** 与新草系坦克 **Moku**（进化为 **Molko**）、11 件装备与套装的平衡改动、Heist 引导教程以及圣诞节装饰。 [1.20.1 更新日志](https://zeeverse.com/news/1-20-1-release-notes) · [1.21.0 更新日志](https://zeeverse.com/news/1-21-0-release-notes)

**Jackal 公布了一组 2026 全年运行数据，并提到 Cherry 正在准备更完整的年终盘点文章或公告。** 全年共发布 **41 次更新**（不含体量更小的补丁），高于去年的 **30 次**，平均约每 **9 天** 一更；玩家共击败 **120 万只野生 Zee**、完成 **150 万次副本**、钓起 **100 万条鱼**（他凭印象提到一位名为 `nobody` 的玩家钓鱼量极高），并烹饪了 **62 万份食物**。聊天区有人追问目前有多少玩家拿到传奇宝图戒指 **Ring of Luck**，Jackal 直言自己非常确定目前仍是 **0 人**。（[01:56–04:34](#t=116)、[05:49–05:53](#t=349)、[08:11–09:42](#t=491)）

**这组数据里最让团队警觉的，是 150 万次副本中有 95% 都在自动战斗下完成。** Jackal 回顾今年年初的旧副本几乎只是改了数值的复制粘贴，如今主线副本已经拥有各自独特的 Boss 与机制；明年除计划上线 **Prestige 模式**（强化现有副本、加入新掉落并拉高挑战）外，团队正着力用主线第四段减少对纯自动战斗的依赖。按他描述，第四段主线将引入一套“类团本”结构：玩家先打完第一座副本，中途完成解谜，随后进入需要人工操作介入的 Boss 战，其中 Boss 机制源自老任务 **Soulchain**。同时，团队也在重做 **Soulchain** 并更名为 **Soul Searching**，专门细化并打磨“用法术破除护盾”的机制，让即便是终局玩家也无法单靠自动战斗轻松过关。（[02:27–03:10](#t=147)、[04:34–05:49](#t=274)） [任务游戏文档](https://gamedocs.zeeverse.com/gameplay/quests)

公布 150 万次副本数据后，Jackal 直接点出自动战斗占比过高的问题，并交代主线第四段 Boss 机制源自 Soulchain，以及团队正借 Soul Searching 重做来强化法术破盾。

> **Jackal · [04:34–05:49](#t=274)**
>
> “I think, you know, 1.5 million dungeons completed, 95 percent of them being on autoplay kind of illustrates, I think, a big problem, which is, you know, autoplay. And that's something we're—I already did tease that we will be addressing with the next main quest part four. \[…\] And the boss will contain a mechanic that actually comes from Soulchain. This quest is also getting a rework. It will be called Soul Searching, and basically we're like fine-tuning the quest to introduce the mechanic, to basically flesh out the mechanic of spells removing shields. So you should not be able to as easily complete these dungeons on autoplay, even if you were an endgame player, because it will require of you to have, you know, human input.”
>
> “我觉得，全年 150 万次副本完成里 95% 都是自动战斗，这挺能说明一个大问题，就是自动战斗本身。这件事之前我也预告过，会在接下来的主线第四段里着手解决。\[…\] Boss 会带有一项源自 Soulchain 的机制。这个任务也在重做，将改名为 Soul Searching，我们本质上是在打磨任务来把法术破盾机制讲透。这样一来，哪怕你是终局玩家，也没法那么轻松地靠自动战斗过这些副本，因为它需要你亲自操作。”

对玩家而言，这意味着今年以补基础设施与重做世界地图为主的密集迭代告一段落后，2027 年的高阶 PvE 将更强调临场判断、破盾时机与解谜，而不只是数值达标后的挂机循环。

## 二、世界 Boss Mulcher 上线初体验：刷新缩至 30 分钟、零掉蛋讨论与后续 Boss 规划

[01:19](#t=79)

**Mulcher 已随 1.21.0 上线并立刻引发高强度蹲守。** 官方日志写明，Mulcher 是 70 级草系世界 Boss，拥有 **120,000 生命值**、最多支持 **30 名 Shaman** 同场作战，此前设定为被击败后 **60 分钟** 重生并全服广播；机制包含全体攻击 *Fall Season* 与提前一回合以红圈预警的高额单体 *Flatten*（走出战区可躲避），**最高伤害者拿走战利品**（含几率掉落 **Moku Egg**，Moku 进化后为 **Molko**），所有参战 Zee 都能获得经验。 [1.21.0 更新日志](https://zeeverse.com/news/1-21-0-release-notes)

**开场聊到 Mulcher 被高频蹲守时，Jackal 主动宣布将刷新计时从 1 小时缩短至 30 分钟；随后聊天区接连反馈“0 颗蛋、掉率极低、60 分钟刷新每天只有 24 次机会”。** Jackal 表示按后台统计推算，当时游戏里本应已出现约 1–2 颗 Moku 蛋，不过团队本来也希望这类可获取的稀有 Zee 由最强玩家先拿到、缓慢流入游戏。回应掉率偏低时，他把调整分成两步：现阶段先以刷新时间减半作为起点，使**理论刷新与掉落机会约翻倍**（后文聊天区公布的 **Moku Egg 单次掉率为 1%**，调整后的实际总产出仍有待实盘验证），后续再看运行情况决定是否进一步提高掉率。（[01:19–01:56](#t=79)、[03:11–03:50](#t=191)、[08:49–09:14](#t=529)、[10:35–10:42](#t=635)）

回应开场关于“怎么拿到新蛋”的提问时，Jackal 肯定了玩家对 Mulcher 的热情，并顺带宣布缩短刷新时间。

> **Jackal · [01:33–01:55](#t=93)**
>
> “Now, as I'm seeing it, it is getting camped pretty, pretty hard, which is cool. We love to see the interest in it, and we will be, by the way, shortening the respawn timer to 30 minutes instead of an hour. So, double the trouble, huh?”
>
> “目前据我观察，这只 Boss 被蹲得非常狠，这挺酷的。我们很乐意看到大家对它有热情，顺带一提，我们会把重生计时从一小时缩短到 30 分钟。算是一份双倍刺激吧？”

**是否给所有参战者发小奖励（如蛋碎片）？Jackal 明确表示 Mulcher 不会改，但分享了可制作召唤物的未来构想。** 他解释，首个世界 Boss 刻意走“极简”路线——一只 Boss、几档掉落（包含好池子与普通／杂物池）、最高伤害者拿走战利品；**Mulcher 不会新增全员参与保底**，这类机制只会留待未来其他 Boss 再评估。不过他同时分享了自己构想的另一种解法：允许玩家制作 **Boss 召唤道具**（随口举例“比如凑齐 10 个就能召唤一次”），而且可以选在**不同地点召唤**，让原本蹲点的老玩家不得不临时跑图赶过去，从而给召唤者自己争取打最高伤害拿奖励的窗口。（[13:00–14:21](#t=780)、[15:49–16:17](#t=949)）

**战斗透明度方面，Jackal 赞同伤害排行榜与出蛋播报的建议，并在聊天区公布了 Mulcher 完整掉落表。** 有玩家追问 Mulcher 的完整奖励表，以及为什么结算不显示每人伤害和谁拿了什么奖励。Jackal 表示**认可加入伤害排行榜**，并认为**有人掉出蛋时应该播报**（未确定播报范围与交付排期）；至于掉落表，目前客户端里还没有合适界面承载，团队计划明年把 **Zeedex 搬进游戏内**，届时把世界 Boss 与对应掉落表一并展示在游戏里。随后他在 Discord 聊天区直接贴出了 Mulcher 的 12 项掉落概率清单（合计 **100%**，录音中未逐项口述，以下依据会中聊天区原表补录）。（[34:26–35:42](#t=2066)、[37:44–38:17](#t=2264)）

| 掉落物品 | 概率 |
| --- | --- |
| Sunflare Seed ×3–5 | 17.98% |
| Moonbloom Seed ×3–5 | 17.97% |
| Vial of Water ×1–2 | 11.2% |
| Stray Teeth | 11.2% |
| Frozen Scales | 11.2% |
| Strange Cake | 11.2% |
| Tickly Feather | 8.75% |
| Crimsoncap Spore | 6.12% |
| Vulcan's Coal | 1.75% |
| **Moku Egg** | **1%** |
| Tentaflora Seed | 0.88% |
| Mulch Pile | 0.75% |

**2027 年的另外两只世界 Boss 方向也已勾勒清楚。** 其一是源自社区提案的 **Emberwing** 任务及可重复挑战的世界 Boss：它会掉落羽毛，既能打造一套暂名“火焰版 Emberwing”的新装备，也能用来**升级现有的 Bird Person（鸟人）套装**，增强属性并赋予额外效果。其二是 Jackal 一直热衷推进的 **钓鱼 Boss**：设想在一处配套营火与银行动线的新钓点，玩家日常钓鱼烤鱼时有小概率钓出 Boss，周围人一起参战；他明确看好的奖励之一是**预计可装 20 条生鱼（probably 20）的鱼篮**（把每次回仓库前的钓鱼上限大约翻倍），此外还可能搭配钓鱼外观／套装。两项内容均未给出具体上线日期。（[10:42–12:12](#t=642)、[14:22–15:49](#t=862)） [Emberwing 早期官方公告](https://zeeverse.medium.com/zeeverse-harvester-awakens-d4fdb01db757) · [钓鱼游戏文档](https://gamedocs.zeeverse.com/gameplay/skills/fishing)

## 三、2027 战斗机制大扩容：天气三人组与非传统坦克“决斗者”

[16:30](#t=990)

**明年团队将显著加快新 Zee 的推出节奏，并用新机制改写战斗结构。** Jackal 透露已经提交了一批新 Zee 概念进入开发管线，部分已在制作中，会在明年陆续放出。这批设计的核心目标不是堆数值，而是跳出“普通嘲讽＋肉盾”的单一坦克模板，给阵容搭配引入更多策略博弈。他强调会上讲的所有概念都还处于设计稿阶段，落地前需要经过大量战斗模拟与数值校准。（[00:43–01:18](#t=43)、[16:30–17:51](#t=990)、[20:07–20:48](#t=1207)）

**第一组概念是参考宝可梦思路的“天气三人组”，关键规则是天气同时作用于敌我双方。** 首批覆盖水、草、火三种基础属性，分别由三只对应属性的辅助 Zee 召唤：

- **水系天气辅助（音近 Manatu，正式拼写待官方公布）**：一技能是纯粹的普通治疗，定位为“全游戏治疗量最高”，但不附带泡泡护盾等额外特效（未限定作用目标数）；进化技能可召唤持续 **3 回合** 的雨天，**双方所有水系 Zee** 在回合开始时自动回血，且在雨天期间**免疫灼烧**。Jackal 明确指出，这正是为了正面应对 **Zoomba** 及多件自带灼烧效果的传说装备。 [Zeedex（Zoomba 条目）](https://gamedocs.zeeverse.com/gameplay/zee/zeedex#zoomba)
- **草系天气**：为双方草系 Zee 提供减伤护盾（降低所受伤害），并强化治疗效果。
- **火系天气**：提高双方火系 Zee 的伤害，并延长灼烧持续时间。（[17:51–20:48](#t=1071)）

介绍水系天气辅助时，Jackal 重点解释了为什么“敌我双向生效”是这套机制最有意思的地方，并直接点名要应对当前环境里的灼烧体系。

> **Jackal · [18:50–19:33](#t=1130)**
>
> “And its evolution ability will summon rain for three rounds, and water Zees on both sides under this weather effect—so the weather effects will affect both sides, and I think that's the neat part of it. And water Zees of both sides will heal at start of their turns, and these Zees will not be able to receive burns during the weather effect. I think you can already figure out that, you know, we are kind of battling Zoomba here, and \[…\] many legendaries that \[…\] comes with their own types of burn.”
>
> “它的进化技能会召唤持续三回合的雨天，而且天气下双方所有水系 Zee——天气效果会同时影响敌我两边，我觉得这正是巧妙之处。双方的水系 Zee 都会在回合开始时回血，并且在天气持续期间不会吃到灼烧。你们应该已经看出来了，我们某种程度上就是在针对 Zoomba，以及 \[…\] 那些自带各类灼烧的传说装备。”

**第二组概念是三只“决斗者（Duelists）”非传统坦克，用控制、复活与伤害分摊替代常规群嘲。** Jackal 逐一拆解了三只决斗者的技能构思（[20:55–25:54](#t=1255)；注：录音中他在讲完水系章鱼后，于 `[22:44]` 介绍第二只时再次口头称其为 “water duelist”，第二只的最终属性有待官方资料确认）：

| 决斗者原型 | 一技能机制构想 | 二技能／被动机制构想 |
| --- | --- | --- |
| **水系章鱼** | 抓取一名敌人造成伤害，并**同时眩晕该敌人与自己**。 | **可在自身被眩晕状态下施放**：清除自身全部负面效果（含眩晕），并**致盲上一回合以它为目标的所有敌人**。 |
| **第二只决斗者**（录音中仍口头称 “water duelist”，最终属性待确认） | 点名一名敌人，强制其 **2 回合内只能攻击自己**（单体嘲讽）。 | **被动复活（Jackal 笑称“程序同事肯定会很头疼”）**：阵亡后以**大幅削弱的一阶（EVO1）形态重生**，仅保留该 2 回合单体嘲讽技能。 |
| **火系麝牛（Musk Ox）** | 灵感来自麝牛遇险抱团成半圆：1 回合内像“沙漏／伤害过滤器”一样，**将敌方打向任意队友的伤害先经由自身防御结算，再分摊给全队**。 | 点名一名敌人，使其 **2 回合内只能以麝牛为目标**，且场上其他单位均无法选中麝牛或该敌人（类似“领域展开”），同时窃取目标部分属性（未提及是否限制麝牛自身攻击目标）。 |

讲完水系章鱼的技能联动后，Jackal 总结了自己设计这批决斗者的出发点。

> **Jackal · [22:14–22:44](#t=1334)**
>
> “Instead of, you know, just having the same simple taunt, I'm really trying to like explore how can we make tanks without taunts, or, you know, just meat shields, play—like have more strategic play for these things, and offer them kits that kind of play into it.”
>
> “我不想一直只做同样的简单嘲讽，而是真的在探索：怎么让没有传统嘲讽、或者原本只是肉盾的坦克，也能打出更有策略性的玩法，并给它们配上能服务这种打法的技能组。”

这类设计若经模拟调平后顺利实装，将直接改变 PvP（如 Heist）与高阶 PvE 的配队逻辑：天气会逼玩家权衡镜像对局的副作用，决斗者则会把坦克从“开局挂嘲讽扛伤”推向反手解控、残血复活换节奏与定点隔离核心目标。

## 四、Lands、部族战与 2027 边界：EVO3 为 0%、99 级上限不动，Heist 仍等社区提案

[25:06](#t=1506)

**中断一分钟处理猫咪打翻饮料的小插曲后，Jackal 给出了 2027 年几项核心诉求的明确边界。** 玩家 Konrad 提问 Lands 和 **EVO3（Evolution 3）** 明年上线的概率有多大。Jackal 毫不拐弯地回答：**EVO3 在 2027 年的概率是 0%**——目前还远远太早，虽然他私下空闲时会构思相关技能，但明确不在 2027 年开发范围内。同样明确维持不变的还有等级上限：有玩家问为什么不放开 EVO2 超过 99 级，Jackal 回应团队在这件事上态度非常坚决，**99 级上限不会调整**。（[25:06–27:49](#t=1506)、[30:01–30:19](#t=1801)）

**相比之下，Lands、部族（Tribes）与部族战（Tribe Wars）已经在紧锣密鼓设计中。** Jackal 表示 Lands 的具体发布节奏应由 Euler 深入说明，他自己也不能给出一个百分比概率；但从游戏设计侧，团队**已经持续打磨了几个月的部族领地与部族战系统**，目标就是推动其进入开发。他勾勒了当前的三层框架：

- **部族经济层**：在部族主领地（Main Tribe Land）上建立总部与中心建筑，成员汇集资源建造各类设施——包括**仓库（storage）、农田（farm plots）、厨房（kitchen）、伐木／锯木厂（logging / sawmill）**等，一部分可产出被动资源，另一部分则能省去玩家频繁往返锯木厂等地的跑腿。
- **Blessings（祝福）微调**：系统会做轻度重做，核心逻辑基本不变，仍是选择神龛来强化特定方向（例如进攻属性或采集／技能加成）。 [Land 概览](https://gamedocs.zeeverse.com/lands/overview) · [Land Blessings 文档](https://gamedocs.zeeverse.com/lands/blessings)
- **部族战（Tribe Warfare）**：设计文档体量极大，35 分钟根本讲不完；Jackal 希望明年初能先备好流程图（diagram）而非纯表格，再向社区拆解整体流程（未作正式发布承诺）。 （[27:49–29:55](#t=1669)、[30:48–33:06](#t=1848)）

回应 Konrad 关于 Lands 与 EVO3 在 2027 年上线概率的追问时，Jackal 先把 EVO3 直接排除，再交代了部族领地与部族战的实际设计进度。

> **Jackal · [27:16–28:35](#t=1636)**
>
> “So Konrad asked about lands and Evolution 3, whether they will come in 2027 and what probability is there. So, 0 percent for Evolution 3. Like, this is way too early \[…\] For the lands, this is obviously something for Euler to comment more in depth on. \[…\] On my side, what I can say is we're actually actively designing \[…\] the land tribe system, and the tribe wars. So, this already being done for a couple of months from the game design side of things, and you know we are doing this because we want to start building this out.”
>
> “Konrad 问 Lands 和三阶进化（EVO3）会不会在 2027 年上线、概率有多大。EVO3 的概率是 0%，这还远远太早 \[…\] 至于 Lands，这显然要由 Euler 来做更深入的说明。\[…\] 我这边能说的是，我们确实正在积极设计 \[…\] 领地部族系统和部族战，设计侧已经推进了几个月，做这些就是为了准备着手把它们开发出来。”

**其他多项社区常见追问也在本场给出了简短现状（含两处未获直接解答的留言）**：
- **Heist 与 $HRT 用途**：1.20.0 已上线 **$HRT 在 GEX 兑换 Gold**；Jackal 口头确认目前这就是唯一计划中的用途。他重申，之前下线 Heist 是因为大家都在抱怨，后来应玩家要求先按简单版本带回、把方向盘交给社区，但截至目前团队**还没看到多少具体的社区提案**，他呼吁玩家主动提出想要的新方向（例如 $HRT 的替代用途）。（[06:10–07:39](#t=370)） [1.20.0 更新日志](https://zeeverse.com/news/1-20-0-release-notes)
- **服务器分线与买量现状**：玩家感觉在线人数偏少，询问是否分了新手服或地区服。Jackal 澄清目前**没有地区服务器或特殊分流**，所有玩家都在同一套房间体系里；他同时补充说，据其了解团队**当前没有正在跑的用户获取（UA）买量投放**（原话带 “I think”）。（[12:25–13:00](#t=745)）
- **成就系统（Achievements）与 2027 路线图**：成就系统已明确“正在做”；关于明年是否公布公开路线图，Jackal 预计团队会列出几项 2027 年的大型目标，但未给出公布日期。（[09:43–10:18](#t=583)、[30:19–30:27](#t=1819)）
- **两处未获明确解答的聊天区提问**：（1）有玩家以略带反讽的口吻发问 Boss 与游戏时长奖励“是不是太丰厚了、能否简化一点”，Jackal 表示没听懂对方想表达什么，随后请其直接把真实想法说出来，后续未展开作答（[05:53–06:10](#t=353)、[07:47–08:09](#t=467)）；（2）另有玩家询问何时设计一套“鱼、木材等物品该怎么使用”的系统，Jackal 反问对方是否指教程并表示没跟上问题，随后回到部族系统介绍，未给出明确答复（[30:28–30:48](#t=1828)）。

## 五、地图后续扩建与年末收尾：Great Tree、The Forge、内置 Zeedex 与抽奖

[35:07](#t=2107)

**内置 Zeedex 将成为明年承接 Boss 资料与掉落信息的入口。** 除了前文提到的 Mulcher 掉落表展示痛点，Jackal 确认团队明年计划把 **Zeedex 直接整合进游戏客户端**，让玩家无需再切出游戏去翻外部文档或等人工贴图，就能直接查阅世界 Boss 与掉落表。（[35:07–35:42](#t=2107)） [Zeedex 游戏文档](https://gamedocs.zeeverse.com/gameplay/zee/zeedex)

**虽然 1.21.0 刚把重做后的地图推上线，团队已经勾勒了下一阶段地图扩建的推进方向。** 有玩家问在下次大型发布前什么时候能看到新的地图大区扩建。Jackal 表示，目前这张地图本身已经趋于饱和，团队预计会从 **Inaji 降落处（where Inaji landed）** 附近往外开拓新区域；工作安排上，团队在制作主线第四段的间隙已经重启了 **Great Tree** 的开发，目前先回到主线收尾，之后他相当确定会切回推进两块扩建内容（未公布严格先后发布排期或日期）：
- **Great Tree**：用于正式打开 **Grove** 区域；
- **The Forge**：将带玩家进入一片**腐化生物群系（corrupted biome）**，相关玩法将发生在该区域内。

这两块推出后，团队才会进一步向外扩张地图版图以容纳更多新内容。（[36:12–37:31](#t=2172)） [The Forge 游戏文档](https://gamedocs.zeeverse.com/gameplay/pve/the-forge-locked) · [Zeedex（Inaji 条目）](https://gamedocs.zeeverse.com/gameplay/zee/zeedex#inaji)

谈到重做地图之后如何继续向外扩容时，Jackal 说明了主线第四段与 Great Tree、The Forge 之间的开发衔接计划。

> **Jackal · [36:21–37:21](#t=2181)**
>
> “This map is already like getting filled, and we will be looking, you know, I think where Inaji landed, that's where we will be actually opening the map up to go further. But Great Tree will open the Grove section, and The Forge will actually allow you to move to a corrupted biome—it will take place there. \[…\] We did pick up work on the Great Tree in between the work on the next main campaign part, and yeah, currently we're back to that, and then we will be, I'm quite certain, moving back to the Great Tree, The Forge, and putting those things out.”
>
> “这张地图其实已经快填满了，我们接下来打算从 Inaji 降落的区域往外继续打开地图。具体来说，Great Tree 会开启 Grove 区域，而 The Forge 会让你进入腐化生物群系并在那里展开。\[…\] 在做下一段主线战役的间隙，我们其实已经把 Great Tree 的工作捡起来了；现在先回到主线上，接下来我相当确定会切回 Great Tree 和 The Forge 并把它们放出来。”

**片尾按惯例完成掉落表分享与年末抽奖。** Jackal 在聊天区贴出 Mulcher 掉落表后，照例先把团队成员 Cherry 从转盘名单里移除，随后抽出 **3 份 1 个月 Premium Pass**（首位中奖者再次连续中奖，Jackal 开玩笑吐槽他怎么每周都能抽中），并提醒中奖玩家提交工单领奖。收尾时他感慨 2026 是工作量极重的一年，预计明年会更忙，向社区道别并祝节日快乐，表示大概率**明年再见**。（[37:44–41:12](#t=2264)）

## 六、把这期路线图放回玩家手里

| 进度 | 玩家能做什么，接下来等什么 |
| --- | --- |
| **会前已上线（1.20.1 / 1.21.0）** | 可体验 Taming 二期穿戴门槛与 PvE 加成、自动战斗施法、手工重做的新世界地图（含三座仓库与城镇 NPC）、11 件装备平衡改动、Heist 引导，以及首个世界 Boss Mulcher 与新 Zee Moku／Molko。 |
| **近期即将调整或推进** | Mulcher 重生计时将从 60 分钟缩短至 **30 分钟**；Cherry 正在准备含更多全年数据的年终盘点；Heist 与 $HRT 方向仍开放等待社区提交具体提案。 |
| **正在开发或设计** | 主线第四段（类团本结构＋中途解谜）与 **Soulchain → Soul Searching** 破盾教学重做；成就系统；**Lands / 部族总部设施 / Blessings 微调 / 部族战**设计文档持续打磨；Great Tree（Grove）与 The Forge（腐化生物群系）计划在主线之后推进；部分 2027 新机制 Zee 已进入开发。 |
| **明确暂不推进与边界** | **EVO3 在 2027 年概率为 0%**；**EVO2 的 99 级上限不动**；**Mulcher 不加全员参与保底**；当前无地区分服，且据 Jackal 了解**暂无 UA 买量投放**；$HRT 暂只换 Gold。 |
| **2027 规划与后续设想** | **Prestige 副本模式**；**游戏内 Zeedex**（含世界 Boss 掉落表），以及 Jackal 认可的伤害榜／出蛋播报建议；**天气三人组**与**决斗者三人组**新机制 Zee；**Emberwing** 世界 Boss（掉落羽毛升级鸟人套）与 **钓鱼 Boss**（预计 20 格鱼篮）；可制作异地 Boss 召唤道具；公开 2027 年大型目标路线图。 |

## 七、我的整体评价

这场年终场虽然只有 Jackal 一人主持，但把 Zeeverse 当前最真实的两个卡点摆到了台面上：**一是 150 万次副本 95% 自动战斗暴露出的重复挂机化，二是首个开放世界 Boss 上线后“强竞争高稀有度”与“普通玩家获得感”的拉扯**。团队没有急着给 Mulcher 加碎片保底，而是先用刷新时间减半（60 分 → 30 分）放大理论刷新机会、同时把异地召唤物和未来 Boss 差异化留作长期选项；这个克制态度至少避免了第一周就把世界 Boss 经济改碎。

在 2027 年的新机制里，我最看好的是 **双向生效的天气系统** 与 **非传统决斗者坦克**，以及把 **EVO3 直接定为 0%** 的诚实表态。与其在基础战斗模板还停留在“嘲讽＋自动”时盲目拉高三阶数值上限，不如先靠雨天反制灼烧、章鱼解控致盲、麝牛分摊伤害和单挑隔离把战斗纵深做出来——前提是团队提到的“重度模拟与数值校准”真的能跟上，否则这类复杂机制在 Heist 里极易从“有策略”变成“一套无解”。同样值得留意的是，结合上一期 Euler 提到“等新版地图完成后推进北欧常态投放”的背景，本场 Jackal 表示据其了解目前尚未开启 UA 买量，意味着 1.21.0 重做地图上线后的获客节奏还需等待团队后续同步。

接下来我会重点观察三个信号。第一，Mulcher 刷新时间缩短至 30 分钟后，Moku 蛋能否真正开始流通、伤害榜与出蛋播报建议能否尽快落地，避免蹲点玩家长期处于“打完看不见差距和掉落”的黑箱状态。第二，主线第四段与 Soul Searching 上线后，破盾与解谜能否做到“有意思且不繁琐”，真正把终局玩家从 95% 自动刷本里拉回手动操作。第三，明年初 Jackal 希望带流程图拆解的部族战，以及后续团队对 Lands 排期和北欧投放节点的补充，将决定老玩家的 Land 与 Mask 资产在 2027 年能否接上清晰的玩法闭环。

---

本篇依据 2026 年 12 月 17 日录音及其逐句转录。录音基本完整覆盖开场至道别，文中时间均从录音文件开头计；录音中段 `[26:10–27:11]` 为主持人处理猫咪打翻饮料的静音离席，后段三处约 18–28 秒停顿经音频电平核验为翻找掉落表、整理抽奖名单及转盘间隙，无漏转讲话。可查阅[逐句原始转录](transcription/2026-12-17.md)。主持人身份由开场交代 Euler 身在日本缺席（`[00:03]`）及聊天区玩家直呼 Jackal（`[05:53]`）交叉辨识，玩家问题均由主持人朗读聊天区留言。公开资料核对截至 2026 年 12 月 19 日，官网可见的最近一份更新日志为 1.21.0（12 月 14 日）；文中 Mulcher 的 12 项完整掉率表依据 Jackal 于本场 AMA 期间（`[37:44–38:17]`）在 Discord 聊天区公布的原始清单补录；水系天气辅助 **Manatu** 的正式拼写、第二只决斗者的实际属性、30 分钟刷新的实际生效时间，以及 Emberwing／钓鱼 Boss／天气／决斗者／部族战的最终数值与上线排期仍待官方公告确认。本场录音没有可确认的 FOREST 项目更新。 [Zeeverse 官网公告](https://zeeverse.com/news) · [App Store 版本历史](https://apps.apple.com/lv/app/zeeverse/id6755680403)

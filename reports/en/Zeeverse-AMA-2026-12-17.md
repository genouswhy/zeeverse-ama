# Zeeverse AMA In-Depth Recap

December 17, 2026 | Year-End Biweekly Community Call | Main speaker: Jackal (Euler absent in Japan), with questions from players in chat | Recording: approximately 41 minutes and 17 seconds

The central question of this call was **how Zeeverse—after shipping 41 updates in 2026 and launching both the reworked world map and its first open-world boss, Mulcher—plans to change the habit of “95% autoplay dungeons” and connect new mechanic-driven Zees, world bosses, and Tribe Wars into a deeper long-term loop in 2027**.

For the final Community Call of 2026, Euler was away in Japan, leaving Jackal to host solo, review the year’s numbers, and sketch out 2027 design directions. Versions 1.20.1 and 1.21.0 had just shipped Taming Phase 2, the hand-rebuilt world map, town NPCs, an 11-item gear balance pass, and the first world boss, **Mulcher**. Opening on how heavily Mulcher was being camped, Jackal announced the team will shorten its respawn timer from 60 minutes to **30 minutes**, doubling theoretical spawn opportunities, while making clear that this boss will not get participation rewards for everyone. Looking at 1.5 million completed dungeons where 95% were run on autoplay, Jackal outlined three parallel bets for 2027: a raid-like Main Quest Part 4 (finishing a first dungeon, solving a puzzle in between, and then fighting a manual-input boss) paired with a **Soul Searching** quest rework, new combat mechanics built around **Weather effects** and non-traditional **Duelist** tanks, and a **Lands, Tribe amenities, and Tribe Wars** system that has already been in active design for months. At the same time, he drew firm boundaries: **0% chance of EVO3 in 2027**, and the level 99 cap on EVO2 Zees is not moving.

## 1. 2026 year-in-review: 41 updates, 95% autoplay dungeons, and how 2027 addresses autoplay

[00:00](#t=0)

**Two pre-call releases delivered the core features previewed in the previous call.** Version **1.20.1** (December 7) introduced Taming Phase 2—requiring Taming levels 15 through 70 to equip higher-tier gear while granting up to +10% PvE HP, DMG, and DEF at level 99 (without unequipping gear players already wore)—alongside Spell Auto-Cast during autoplay. Version **1.21.0** (December 14) launched the hand-rebuilt world map across seven distinct regions (Meadow, Woods, Ruins, Jungle, Wilds, Grove, and Peak), added a Stash, Hoarder, and Sanctuary to both Ruins and Wilds, staffed the Game Exchange, Marketplace, and Sanctuaries with NPCs, and shipped the first world boss **Mulcher**, the new Grass Tank **Moku** (evolving into **Molko**), balance changes to 11 items and sets, a Heist tutorial, and Christmas decorations. [1.20.1 release notes](https://zeeverse.com/news/1-20-1-release-notes) · [1.21.0 release notes](https://zeeverse.com/news/1-21-0-release-notes)

**Jackal shared a snapshot of 2026 player activity, noting that Cherry is preparing a larger year-end article or update with more stats.** The team shipped **41 updates** in 2026 (excluding smaller patches), up from **30** the previous year—roughly one every **9 days**. Across the year, players defeated **1.2 million wild Zees**, completed **1.5 million dungeons**, caught **1 million fish** (Jackal recalled off the top of his head that a player named `nobody` accounted for an “insane” share), and cooked **620,000 meals**. When chat asked how many players had received the legendary treasure ring **Ring of Luck**, Jackal said he was “so certain, none.” ([01:56–04:34](#t=116), [05:49–05:53](#t=349), [08:11–09:42](#t=491))

**The metric that stood out most to the team was that 95% of those 1.5 million dungeons were completed on autoplay.** Jackal noted that at the start of 2026, older dungeons were largely copy-paste encounters with tweaked numbers, whereas the newer campaign dungeons feature unique bosses and mechanics. Next year, in addition to introducing **Prestige mode** (buffed dungeons, new drops, and stronger challenges), the team is using Main Quest Part 4 to reduce reliance on pure autoplay. As Jackal described it, Part 4 introduces a raid-like structure: players clear the first dungeon, solve a puzzle in between, and then face a boss requiring human input, using a mechanic drawn from the existing **Soulchain** quest. In parallel, the team is reworking **Soulchain** and renaming it **Soul Searching** to flesh out the mechanic of using spells to remove shields—so even endgame players will not be able to breeze through the upcoming dungeons on autoplay. ([02:27–03:10](#t=147), [04:34–05:49](#t=274)) [Quest game documentation](https://gamedocs.zeeverse.com/gameplay/quests)

After sharing the 1.5 million dungeon figure, Jackal called out the reliance on autoplay and explained how the Main Quest Part 4 boss draws from Soulchain alongside the Soul Searching quest rework.

> **Jackal · [04:34–05:49](#t=274)**
>
> “I think, you know, 1.5 million dungeons completed, 95 percent of them being on autoplay kind of illustrates, I think, a big problem, which is, you know, autoplay. And that's something we're—I already did tease that we will be addressing with the next main quest part four. \[…\] And the boss will contain a mechanic that actually comes from Soulchain. This quest is also getting a rework. It will be called Soul Searching, and basically we're like fine-tuning the quest to introduce the mechanic, to basically flesh out the mechanic of spells removing shields. So you should not be able to as easily complete these dungeons on autoplay, even if you were an endgame player, because it will require of you to have, you know, human input.”

For players, this marks a shift from a year spent rebuilding core systems and map infrastructure toward 2027 endgame PvE that hinges on shield-breaking timing, puzzles, and active decisions rather than stat-checked auto-farming.

## 2. World boss Mulcher’s launch: respawn cut to 30 minutes, drop debates, and upcoming bosses

[01:19](#t=79)

**Mulcher went live with 1.21.0 and immediately drew heavy camping.** Per the official release notes, Mulcher is a Level 70 Grass world boss with **120,000 HP** that up to **30 Shamans** can fight simultaneously, originally respawning **60 minutes** after each defeat with a server-wide broadcast. Its kit includes the AoE move *Fall Season* and the heavy single-target *Flatten* (telegraphed by a red circle a round early and dodged by stepping out of the fight area). The **top damage dealer secures the loot**—which includes a chance at a **Moku Egg** (evolving into **Molko**)—while every participating Zee earns XP. [1.21.0 release notes](https://zeeverse.com/news/1-21-0-release-notes)

**Opening on Mulcher’s heavy camping, Jackal announced the respawn timer will drop from 60 minutes to 30 minutes; chat subsequently raised zero egg drops, extremely low odds, and the 24-chances-per-day cap under an hourly timer.** Jackal noted that based on internal stats, he had expected roughly one to two Moku Eggs to be in the game already, while adding that the team intentionally wants acquirable rare Zees to enter slowly, earned first by the strongest players. Addressing the low drop rate, he framed the adjustment in two stages: starting by cutting the respawn timer in half to **roughly double theoretical spawn and drop opportunities** (with **Moku Egg listed at a 1% per-kill drop rate** in the table he later shared in chat, while actual live output after the timer change remains to be seen), while leaving open future drop-rate buffs depending on how it plays out. ([01:19–01:56](#t=79), [03:11–03:50](#t=191), [08:49–09:14](#t=529), [10:35–10:42](#t=635))

Answering an early question on how to obtain the new egg, Jackal welcomed the enthusiasm around Mulcher and announced the faster respawn schedule.

> **Jackal · [01:33–01:55](#t=93)**
>
> “Now, as I'm seeing it, it is getting camped pretty, pretty hard, which is cool. We love to see the interest in it, and we will be, by the way, shortening the respawn timer to 30 minutes instead of an hour. So, double the trouble, huh?”

**Asked whether all participants could receive a small reward such as egg fragments, Jackal said no for Mulcher, while sharing a concept for craftable summon items in the future.** He explained that the first world boss is intentionally “dead simple”—one boss, a mix of strong and junk loot rolls, and top damage takes the drop—so **Mulcher will not get a participation-reward mechanic**, though the team may consider that for different future bosses. Instead, he shared a personal concept: letting players craft **summon items** (for example, crafting 10 to summon a boss) and potentially summoning it in a **different location**, forcing regular campers to run over and giving the summoning player a fairer shot at top damage. ([13:00–14:21](#t=780), [15:49–16:17](#t=949))

**On reward transparency, Jackal endorsed suggestions for a damage leaderboard and egg-drop announcements, and shared Mulcher’s full drop table in chat.** A player asked for Mulcher’s complete reward list and why the game does not display individual damage dealt or who received what loot. Jackal **liked the damage leaderboard suggestion** and agreed **egg drops should be announced** (without committing to broadcast scope or a delivery date). For full drop tables, there is currently no clean place to display them in-client; moving **Zeedex into the game** next year will let the team show world bosses and their drop tables properly. Later in the call, he pasted Mulcher’s 12-item drop table directly into Discord chat (summing to **100%**; not read aloud in the recording, reproduced below from his chat post). ([34:26–35:42](#t=2066), [37:44–38:17](#t=2264))

| Drop item | Rate |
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

**Two more world bosses are taking shape for 2027.** First is **Emberwing**—originally a community suggestion, planned as both a quest and a repeatable world boss. It will drop feathers used to craft a fiery Emberwing set (placeholder name) and to **upgrade existing Bird Person sets**, making them stronger and imbuing them with additional effects. Second is the **Fishing Boss** Jackal remains eager to ship: a dedicated fishing spot with a campfire and bank loop where players occasionally hook a boss that everyone nearby fights together. A key planned reward is a **fish basket projected to hold around 20 raw fish (“probably 20”)**—roughly doubling fishing capacity between bank trips—potentially alongside a fishing outfit. Neither boss has a release date yet. ([10:42–12:12](#t=642), [14:22–15:49](#t=862)) [Early official announcement featuring Emberwing](https://zeeverse.medium.com/zeeverse-harvester-awakens-d4fdb01db757) · [Fishing game documentation](https://gamedocs.zeeverse.com/gameplay/skills/fishing)

## 3. 2027 combat mechanics: Weather trio and non-traditional “Duelist” tanks

[16:30](#t=990)

**Zee releases will ramp up substantially in 2027 alongside new combat mechanics.** Jackal said he has already submitted a batch of new Zee concepts for development—with several already in progress—to populate Zeeverse and evolve battles beyond basic taunts and meat shields. He stressed that everything shared on the call is still at the design-sketch stage and will go through heavy simulations and balancing before launch. ([00:43–01:18](#t=43), [16:30–17:51](#t=990), [20:07–20:48](#t=1207))

**The first mechanic group is a Pokémon-inspired “Weather trio,” whose defining twist is affecting both sides of the fight.** It starts with three Support Zees covering Water, Grass, and Fire:

- **Water Weather Support (name sounds like Manatu; official spelling TBD):** Its first ability is a plain heal—intended as the “biggest heal in the game,” with no bubble shield or extras (target count was not specified). Its evolution ability summons **Rain for 3 rounds**: **Water Zees on both sides** heal at the start of their turns and **cannot receive Burn** while the weather is active. Jackal explicitly tied this to countering **Zoomba** and legendary items that apply burn effects. [Zeedex (Zoomba entry)](https://gamedocs.zeeverse.com/gameplay/zee/zeedex#zoomba)
- **Grass Weather:** Shields Grass Zees on both sides from incoming damage (damage reduction) and buffs healing.
- **Fire Weather:** Boosts damage for Fire Zees on both sides and makes burns last longer. ([17:51–20:48](#t=1071))

While explaining the Water weather support, Jackal highlighted why symmetrical weather effects are interesting and pointed directly at burn-heavy builds.

> **Jackal · [18:50–19:33](#t=1130)**
>
> “And its evolution ability will summon rain for three rounds, and water Zees on both sides under this weather effect—so the weather effects will affect both sides, and I think that's the neat part of it. And water Zees of both sides will heal at start of their turns, and these Zees will not be able to receive burns during the weather effect. I think you can already figure out that, you know, we are kind of battling Zoomba here, and \[…\] many legendaries that \[…\] comes with their own types of burn.”

**The second group is a trio of “Duelist” tanks built around stuns, revives, and damage routing rather than standard all-enemy taunts.** Jackal walked through all three concepts ([20:55–25:54](#t=1255); note: after presenting the Water octopus, he again verbally referred to the second duelist as “water duelist” at `[22:44]`, so the second duelist’s final element awaits official confirmation):

| Duelist archetype | First ability concept | Second / passive ability concept |
| --- | --- | --- |
| **Water Octopus** | Grabs one enemy, deals damage, and **stuns both the enemy and itself**. | **Usable while stunned:** clears all debuffs on itself (including stuns) and **blinds every enemy that targeted it on the previous turn**. |
| **Second Duelist** (verbally called “water duelist” on the call; final element TBD) | Selects one enemy that can **only target this duelist for 2 turns** (single-target taunt). | **Passive revive (“devs will really hate this”):** upon death, **respawns as a considerably weaker EVO1 version**, retaining only that 2-turn single-target taunt. |
| **Fire Musk Ox** | Modeled on musk oxen clumping into a semicircle against danger: for 1 round, acts as an “hourglass / damage filter,” **routing all damage aimed at any ally through the tank’s Defense and distributing it across the team**. | Selects one enemy that can **only target the ox for 2 turns**, while nobody else can target either the ox or that enemy (described as a “domain expansion”), and steals some enemy stats (no restriction on the ox’s own target was specified). |

After detailing the octopus kit, Jackal summed up why he is pushing tanks in this direction.

> **Jackal · [22:14–22:44](#t=1334)**
>
> “Instead of, you know, just having the same simple taunt, I'm really trying to like explore how can we make tanks without taunts, or, you know, just meat shields, play—like have more strategic play for these things, and offer them kits that kind of play into it.”

If balanced cleanly through simulation, these kits would reshape both PvP (such as Heist) and high-end PvE: weather forces teams to weigh mirror-match downsides, while Duelists turn tanks from passive taunt sponges into active tools for cleanse-blinds, tempo revives, and isolating priority targets.

## 4. Lands, Tribe Wars, and 2027 boundaries: 0% EVO3, Lv.99 cap stays, and Heist awaits proposals

[25:06](#t=1506)

**After a one-minute pause to clean up a drink spilled by his cat, Jackal drew clear lines on several recurring 2027 questions.** Player Konrad asked what probability there is of **Lands** and **Evolution 3 (EVO3)** arriving in 2027. Jackal gave an unambiguous answer on EVO3: **0% for 2027**—it is far too early, and although he brainstorms abilities in his spare time, EVO3 is not in scope for next year. He was equally firm when asked why EVO2 Zees cannot be leveled past 99: the team is **adamant on keeping the level 99 cap** and it will not move. ([25:06–27:49](#t=1506), [30:01–30:19](#t=1801))

**By contrast, Lands, Tribes, and Tribe Wars are actively in design.** Jackal noted that Euler is the right person to speak in depth on Lands release timing and declined to attach a numeric probability, but confirmed that from the game-design side, the team has **been actively working on the Land Tribe system and Tribe Wars for a couple of months** with the intent of moving it into development. He gave a high-level sketch of three layers:

- **Tribe economic layer:** Central headquarters buildings on the main tribe land where members pool resources to construct **amenities**—such as **storage, farm plots, a kitchen, and logging/sawmill facilities**—that either generate passive resources or streamline everyday routines without repeated travel to places like the Sawmill.
- **Blessings rework:** Undergoing a slight rework while keeping the same core loop of selecting shrines to boost specific offensive or skill/harvesting stats. [Lands overview](https://gamedocs.zeeverse.com/lands/overview) · [Land Blessings documentation](https://gamedocs.zeeverse.com/lands/blessings)
- **Tribe Warfare:** The design document is too large to walk through in 35 minutes; Jackal hopes to prepare diagrams (rather than heavy spreadsheets) and start sharing the flow early next year (no formal commitment or release date). ([27:49–29:55](#t=1669), [30:48–33:06](#t=1848))

Answering Konrad’s question on 2027 odds for Lands and EVO3, Jackal ruled out EVO3 outright before explaining where Tribe and Land design stands.

> **Jackal · [27:16–28:35](#t=1636)**
>
> “So Konrad asked about lands and Evolution 3, whether they will come in 2027 and what probability is there. So, 0 percent for Evolution 3. Like, this is way too early \[…\] For the lands, this is obviously something for Euler to comment more in depth on. \[…\] On my side, what I can say is we're actually actively designing \[…\] the land tribe system, and the tribe wars. So, this already being done for a couple of months from the game design side of things, and you know we are doing this because we want to start building this out.”

**Several shorter community Q&As clarified current status across other systems (including two unanswered chat questions):**
- **Heist and $HRT utility:** Version 1.20.0 added **$HRT swaps for Gold on GEX**, and Jackal confirmed verbally that swapping for Gold is currently all that is planned. He reiterated that Heist was brought back simple to hand the wheel to players after earlier complaints, noted he has yet to see many concrete suggestions, and encouraged the community to propose alternate HRT uses or new directions. ([06:10–07:39](#t=370)) [1.20.0 release notes](https://zeeverse.com/news/1-20-0-release-notes)
- **Lobbies and user acquisition:** Asked why few players seemed visible and whether newcomers are routed to separate regional servers, Jackal confirmed there are **no regional servers or special routing**—everyone shares the same room system—and added that to his knowledge (“I think”) the team **currently has no active user acquisition campaigns running**. ([12:25–13:00](#t=745))
- **Achievements and 2027 roadmap:** Jackal confirmed the team is **working on Achievements**, and expects the team to publish broad 2027 goals, without giving a publication date. ([09:43–10:18](#t=583), [30:19–30:27](#t=1819))
- **Two unanswered chat questions:** (1) A player asked—in a tone Jackal found theatrical—whether boss and time-spent rewards could be simplified because they had become “so significant”; Jackal said he did not understand the point and invited the player to ask directly, without a follow-up answer ([05:53–06:10](#t=353), [07:47–08:09](#t=467)). (2) Another player asked when a system for how to use items like fish and wood would be devised; Jackal asked whether they meant a tutorial, said he did not follow the question, and returned to the Tribe overview without answering it ([30:28–30:48](#t=1828)).

## 5. Next map expansions and year-end wrap-up: Great Tree, The Forge, in-game Zeedex, and raffle

[35:07](#t=2107)

**An in-game Zeedex is planned for 2027 to house world boss info and drop tables.** Tied directly to the Mulcher reward-visibility question, Jackal said the team is working on moving **Zeedex into the game** next year so world bosses and their drop tables can be viewed meaningfully inside the client. ([35:07–35:42](#t=2107)) [Zeedex game documentation](https://gamedocs.zeeverse.com/gameplay/zee/zeedex)

**Even right after the 1.21.0 world rework, Jackal outlined the planned direction for the next map expansions.** Responding to a question on when to expect a major map expansion, he noted that the current map is already filling up and expects the team to open it further around **where Inaji landed**. Work on **Great Tree** had already been picked up between Main Quest Part 4 tasks; the team is currently back on Part 4, and Jackal said he is quite certain it will return to two planned expansions afterward (without confirming a strict release order or dates):
- **Great Tree:** Opens the **Grove** section of the map;
- **The Forge:** Lets players move into a **corrupted biome**, where The Forge will take place.

Once those two ship, the team plans to expand the map further to create room for additional content. ([36:12–37:31](#t=2172)) [The Forge game documentation](https://gamedocs.zeeverse.com/gameplay/pve/the-forge-locked) · [Zeedex (Inaji entry)](https://gamedocs.zeeverse.com/gameplay/zee/zeedex#inaji)

Discussing how the team will open up space beyond the newly rebuilt world, Jackal described how Main Quest Part 4 connects to Great Tree and The Forge.

> **Jackal · [36:21–37:21](#t=2181)**
>
> “This map is already like getting filled, and we will be looking, you know, I think where Inaji landed, that's where we will be actually opening the map up to go further. But Great Tree will open the Grove section, and The Forge will actually allow you to move to a corrupted biome—it will take place there. \[…\] We did pick up work on the Great Tree in between the work on the next main campaign part, and yeah, currently we're back to that, and then we will be, I'm quite certain, moving back to the Great Tree, The Forge, and putting those things out.”

**The call wrapped up with Mulcher’s drop table and a year-end giveaway.** After pasting Mulcher’s drop table in chat, Jackal removed Cherry from the wheel “as per tradition” and raffled **three one-month Premium Passes**—joking when the first winner won yet again about how they managed to win every week—and reminded winners to submit a ticket to claim. Closing out, he called 2026 a work-heavy year that will likely be topped by an even busier 2027, wished everyone happy holidays, and said they will most likely talk again **next year**. ([37:44–41:12](#t=2264))

## 6. What the roadmap means for players

| Stage | What players can do and what they are waiting for |
| --- | --- |
| **Live before the call (1.20.1 / 1.21.0)** | Taming Phase 2 gear thresholds and PvE stat boosts, Spell Auto-Cast, the hand-rebuilt world map (with three Stashes and town NPCs), 11 gear/set balance adjustments, the Heist tutorial, and the first world boss Mulcher with Moku/Molko. |
| **Near-term adjustments and follow-ups** | Mulcher’s respawn timer is being cut from 60 minutes to **30 minutes**; Cherry is preparing a broader 2026 stats wrap-up; Heist and $HRT remain open for concrete community proposals. |
| **In development or active design** | Main Quest Part 4 (raid-like structure with puzzle) and the **Soulchain → Soul Searching** shield-breaking rework; Achievements; active design on **Lands, Tribe headquarters/amenities, Blessings rework, and Tribe Wars**; Great Tree (Grove) and The Forge (corrupted biome) planned after Part 4; initial 2027 mechanic-driven Zees entering development. |
| **Explicit boundaries and non-goals** | **0% chance of EVO3 in 2027**; **EVO2 level 99 cap will not move**; **no participation-reward mechanic for Mulcher**; no regional servers and, to Jackal’s knowledge, **no active UA campaigns currently running**; $HRT stays Gold-only for now. |
| **2027 roadmap concepts** | **Prestige mode** for dungeons; **in-game Zeedex** (including world boss drop tables), plus endorsed suggestions for a damage leaderboard and egg-drop announcements; **Weather trio** and **Duelist trio** Zees; **Emberwing** world boss (feathers to upgrade Bird Person sets) and **Fishing Boss** (projected 20-fish basket); craftable off-site boss summon items; published 2027 high-level goals. |

## 7. My overall take

Even as a solo year-end session, this call laid out two real tensions Zeeverse carries into 2027: **repetitive auto-farming exposed by 95% autoplay across 1.5 million dungeons, and the friction between scarce winner-take-all world boss loot and broader player motivation**. Choosing to halve Mulcher’s respawn timer (from 60 minutes to 30) rather than immediately bolting on participation fragments shows restraint—it roughly doubles theoretical spawn opportunities without breaking the first week’s scarcity experiment, while keeping off-site summon items and varied boss rules open for later releases.

Among the 2027 previews, the strongest signals are **symmetrical Weather effects**, **non-traditional Duelist tanks**, and the blunt **0% EVO3** answer. Rather than inflating power caps while combat still leans on simple taunt-and-autoplay templates, building tactical depth through rain-vs.-burn counters, stunned cleanses, damage-filtering ox tanks, and 1v1 isolation gives both PvP and PvE more room to breathe—provided the heavy simulation pass Jackal promised keeps these kits from turning Heist into a solved cheese meta. Equally notable, given Euler’s comments in the previous call about starting ongoing Nordic acquisition once the map rework shipped, Jackal noted that to his knowledge no UA campaigns are running yet—leaving acquisition timing for a future update.

I will be watching three things early next year. First, whether shortening Mulcher’s respawn timer to 30 minutes gets Moku Eggs circulating and whether the endorsed damage leaderboard and egg-announcement ideas ship soon so participants are no longer fighting in an opaque black box. Second, whether Main Quest Part 4 and Soul Searching make shield-breaking and puzzle rooms engaging enough to pull veterans off autoplay without turning repeat runs into chores. Third, whether Jackal’s hoped-for Tribe Wars diagrams—alongside future updates on Lands timing and Nordic acquisition—give Land and Mask holders a clear gameplay loop in 2027.

---

This recap is based on the December 17, 2026 recording and its line-by-line transcript. The recording covers the call from opening remarks through sign-off, and all timestamps are measured from the start of the file. A mid-call pause (`[26:10–27:11]`) reflects silence while Jackal cleaned up a drink spilled by his cat, and three late pauses of 18–28 seconds were verified by audio-level inspection as non-speech intervals while pulling the drop table, gathering raffle names, and spinning the wheel. For line-by-line reference, see the [original transcript](../transcription/2026-12-17.md). Speaker identity was confirmed from the opening note that Euler was absent in Japan (`[00:03]`) and a chat question addressing Jackal by name (`[05:53]`); player questions were read aloud from chat. Public materials were checked through December 19, 2026; the latest release notes visible on the official site were for 1.21.0 (December 14). Mulcher’s 12-item drop table is reproduced from the list Jackal posted in Discord chat during the call (`[37:44–38:17]`). The official spelling of the Water weather support **Manatu**, the second duelist’s final element, the exact rollout time of the 30-minute respawn change, and final numbers or release dates for Emberwing, the Fishing Boss, Weather, Duelists, and Tribe Wars remain subject to formal announcements. The recording contains no confirmed FOREST project update. [Zeeverse official news](https://zeeverse.com/news) · [App Store version history](https://apps.apple.com/lv/app/zeeverse/id6755680403)

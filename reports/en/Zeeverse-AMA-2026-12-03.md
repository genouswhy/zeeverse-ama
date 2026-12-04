# Zeeverse AMA In-Depth Recap

December 3, 2026 | Biweekly Community Call | Main speakers: Euler and Jackal, with player questions from chat | Recording: approximately 56 minutes and 44 seconds

The central question of this call was **how Zeeverse can move from players grinding solo dungeons on auto-battle to a true MMORPG with exploration, social hubs, and open-world competition—while managing the tension between veteran progression and fairness for newer players**.

Several major tracks converged on this call. Before the call, the team shipped 1.19.0 (November 23) and 1.20.0 (December 1), bringing Heist back into the game and handing its next iteration to community feedback alongside an item balance preview grounded in roughly 2 million simulated battles. Euler walked live through the redesigned world map—adding NPCs to buildings, three distinct road tiers, Resource Hubs, and three Stashes instead of one—targeting completion of most layout work by the end of next week ahead of an art pass and Nordic acquisition campaigns. On the combat side, the first non-instanced World Boss (**Mulcher**) and Main Campaign Part 4’s dual-dungeon mini-raid push players beyond auto-battle, while single-winner world boss loot sparked a candid debate over Play-to-Win versus Pay-to-Win. Near the close, Jackal previewed three features for the next update: Taming Phase 2 (up to +10% PvE damage at level 99, excluded from Heist), spell auto-cast in auto-battle, and GEX search and sort.

## 1. Brief FOREST market check-in, Heist returns for community iteration, and an item balance preview

[00:00](#t=0)

**The call opened with brief small talk on the FOREST market.** The recording picks up mid-conversation as Euler remarked that despite a weak broader crypto market—where many tokens were dropping 10%–15% a day and most FOREST liquidity sits in BNB—FOREST had seen steady activity and upward movement. He verbally estimated daily volume at “a few hundred K up to a million” on a normal day (without stating a currency unit), adding “not financial advice.” These trading figures were verbal host remarks and were not independently verified with on-chain or exchange data on the call. ([00:00–01:15](#t=0))

**Heist returned before the call in 1.20.0, with iteration now open to community input.** Version 1.19.0 (November 23) delivered the wild Zee aggression, waypoint Auto Travel, and Fishing/Woodcutting/Mining rework previewed on the prior AMA. Version 1.20.0 (December 1) brought **Heist** back with reset League Points, matchmaking that checks Vaults near a player’s League Points first, Heist Tokens spent only once a Vault is found, refreshed lobby/Vault/leaderboard visuals, and **$HRT** listed on the Game Exchange (GEX) to trade for Gold—alongside Sirel’s Gifts, mobile two-finger pinch-to-zoom, faster mounts, and a limit of holding one Treasure Map at a time (with unlimited Treasure Chests). [1.19.0 release notes](https://zeeverse.com/news/1-19-0-release-notes) · [1.20.0 release notes](https://zeeverse.com/news/1-20-0-release-notes) · [Heist game documentation](https://whitepaper.zee-verse.com/gameplay/pvp/heist-under-construction)

Jackal noted that the team opened a dedicated Heist chat channel where players can both vent and pitch concrete improvements. Earlier that day, player Casey proposed Mystery Boxes as weekly and monthly rewards; Jackal said he was not opposed and welcomed new items entering the game. Euler said he would hold back his own opinions for now because players previously had strong views on fixing Heist, framing this phase as a community-led effort where the team implements the strongest ideas. ([01:30–03:26](#t=90), [05:04–05:39](#t=304))

After introducing the new Heist feedback channel, Jackal reminded players of the terms under which Heist was brought back.

> **Jackal · [02:15–02:26](#t=135)**
>
> “A reminder, uh, the deal was that we bring back Heist, uh, pretty much as broken as it was, and allow you guys to take the wheel, and provide suggestions in how to improve.”

**Alongside Heist, Jackal shared a preview of an upcoming item balance patch.** The adjustments drew on roughly **2 million simulated battles** (verbal estimate) used to map where equipment currently sits. Per official documentation, **The Shield of Souls** and **The Mace of Souls** are Genesis Legendary items—with The Mace of Souls currently combining two effects (+40% damage to enemies below 50% HP and -50% healing on the enemy team)—while **Nina Wach’a** drops from The Forge and **Judicator’s Staff** belongs to the Simulacrum Umbra collection. Jackal said simulations showed Nina Wach’a and Judicator’s Staff overtaking Shield of Souls, meaning Shield of Souls needs a buff. The team also wants to compress bloated double abilities on gear: for example, Mace of Souls will lose its healing reduction in exchange for a stronger damage ramp. Full numbers and the release patch remain to be announced. ([03:27–05:04](#t=207)) [Genesis legendary items documentation](https://whitepaper.zee-verse.com/economy/nft-assets/items-erc-1155/collection-genesis/legendary-items) · [The Forge documentation (Nina Wach’a)](https://whitepaper.zee-verse.com/gameplay/pve/the-forge-locked) · [Simulacrum Umbra gear documentation](https://whitepaper.zee-verse.com/economy/nft-assets/items-erc-1155/collection-simulacrum-umbra)

Using findings from the roughly 2 million simulated battles, Jackal gave two examples of how the balance pass will both buff lagging gear and trim overlapping effects.

> **Jackal · [04:16–04:46](#t=256)**
>
> “You know, uh, Shield of Souls needed a buff, because Nina Wach’a and Judicator’s Staff actually overtook it. And uh yeah, uh with this also, uh we aim to uh compress, cause we have like these double abilities uh for these items, and it's bloated, and uh yeah, for example, Mace of Souls will lose the healing reduction. However, its, like, damage ramp will be a bit bigger, so it's like a rework.”

For players, Heist rules and reward cadence remain fluid while feedback comes in through the Heist chat channel, and high-end loadouts may shift once bloated dual-ability gear is simplified.

## 2. Live world map walkthrough: NPC-run buildings, three Stashes, and regional hubs

[05:39](#t=339)

**Euler shared his screen for a behind-the-scenes tour of the redesigned world map, with two caveats.** Because he was streaming from his laptop, the build lagged slightly behind the latest changes, and what players saw was a rough technical layout prior to the art team’s “beauty pass.” His goal was to visualize how the design ideas discussed on the previous AMA reshape everyday play. ([05:39–08:03](#t=339), [10:00–10:27](#t=600))

**Village buildings are getting makeovers and dedicated NPCs.** The team identified that clicking bare buildings felt strange to new players in an MMORPG. The village will become more spacious, early buildings will be redesigned, and NPCs will staff them: players will be able to walk inside the **Sanctuary** to meet a caretaker for their Zees, the **Stash** will look like a proper stash rather than a market stand, and **GEX** will sit in the middle of the village at a much lower profile so it no longer clips through the screen. ([08:03–10:00](#t=483))

Showing screenshots of the redesigned buildings, Euler explained why staffing them with NPCs matters as much as the visual update.

> **Euler · [08:47–09:21](#t=527)**
>
> “At the end of the day, we are a MMORPG, and RPG stands for role playing game. So, um, we will be adding essentially a bunch of new characters and NPCs that will be taking care of these buildings. \[…\] And we identified this as a bit of a problem because for new players, it feels very weird to interact with the buildings themselves, rather than with the NPCs representing them.”

![Redesigned village buildings shared by Euler on the call, including the enterable Sanctuary, reworked Stash, and lower-profile market stalls](../images/2026-12-03/village-buildings.webp) ![New NPC and character models shared on the call to staff the redesigned village and hub buildings](../images/2026-12-03/village-npcs.webp)

*Work-in-progress screenshots shared by the hosts on the call showing the redesigned village buildings (left) and the new NPCs staffing them (right).*

**Three road tiers, clearer borders, and distinct biomes aim to stop players from getting lost.** Euler noted that the old map felt like an afterthought where players could not tell main roads from side paths and lost their drive to explore. The rework introduces **main roads, side roads, and wild roads**—with secrets tucked along barely visible side paths—plus more fences, region-specific color palettes, trees, and props across areas such as the Woods (reshaped into tunnels and pockets), a Sakura forest, and a mountain top, while stripping out older random clutter. ([10:27–11:55](#t=627), [13:12–14:00](#t=792), [18:00–19:16](#t=1080), [20:20–21:00](#t=1220), [25:56–26:38](#t=1556))

**Resources move into hubs, and total Stashes expand from one to three.** Instead of scattering scarce nodes that pit players against each other, mines and logging zones are grouped into **Resource Hubs**, with aggressive wild Zees guarding certain higher-tier spots to add danger for low-level players. Crucially, the map adds **two new small-town hubs**—one in the redesigned Wilds beside a new mine, and another in Ruins (replacing the old single mining node)—each offering a **Stash, Hoarder (trader), and Zee Sanctuary**. That brings players from one Stash to **three Stashes**. Smelting runs to the smelting forge (furnace) no longer require teleporting to Umbra, running over, and teleporting all the way back to the main village, though the Umbra region and smelting route become high-danger zones with aggressive wild Zees. Asked by Jackal about the **Sawmill**, Euler said a second sawmill could eventually be added and that the new hub makes Stash access from the existing sawmill much easier; new teleports may also follow in small steps. ([11:55–13:12](#t=715), [14:15–17:55](#t=855), [23:13–24:38](#t=1393))

Walking up to a mine cluster, Euler explained why grouping resources into hubs changes how players view each other while skilling.

> **Euler · [12:11–12:39](#t=731)**
>
> “Cause um until now, most of the resources they were very scarce. And whenever there were people like competing for the same resource, you basically started to treat them as your opponents rather than using this as an opportunity to socialize and meet these new people. So, what we wanted to do is instead of like scattering all the resources around the world, we really wanted to make them into the hubs.”

**Wild Zees are being reassigned by region, built with a real-time map tool ahead of Nordic campaigns.** Rather than scattering Zees randomly across the island, specific Zees will belong to specific regions, creating natural progression as players defeat stronger regional Zees and collect their species-specific eggs. Euler also demonstrated the internal map tool that edits terrain elevation and assets in real time—making new regions faster and cheaper to build—and noted the team “may or may not at some point” open something similar to players for **Lands**. With most art assets expected by the end of the current week or early next week, the team hopes to **finish most of the map layout work by the end of next week** (with the release patch not yet specified), then push **Nordic market player acquisition campaigns** once the map goes live. Euler added that earlier test data was already roughly on par with expectations even while the old map worked against them, making the fixed map an important test. ([14:00–14:15](#t=840), [19:16–20:17](#t=1156), [20:57–22:47](#t=1257), [24:49–25:56](#t=1489))

Closing his map tour, Euler tied the map release directly to starting acquisition campaigns in the Nordics.

> **Euler · [24:49–25:41](#t=1489)**
>
> “And this will also uh give us a chance to uh start testing in Nordic markets. So, once the map is out, we gonna push some player acquisition campaigns. We really wanna get the real data from the new players. \[…\] If we got decent results with the shitty working map, and a game that essentially was working against us, then the question is what happens when we actually fix it?”

For active players, three Stashes and grouped hubs directly reshape gathering and smelting routes; for the team, the map is the key prerequisite before scaling paid acquisition in the Nordics.

## 3. First open-world boss Mulcher and Main Campaign Part 4’s dual-dungeon mini-raid

[27:55](#t=1675)

**Jackal separated two upcoming bosses to clear up chat confusion.** Addressing a player screenshot, he clarified that it showed the **Great Tree final boss**, which will be **instanced** inside the heart of the Great Tree. By contrast, the first open-world boss **Mulcher** (official spelling still to be confirmed) is **not coming in the next update, but most likely the update after next**. It will arrive alongside a new Zee, and Jackal showed visuals noting that **Mulcher is the EVO3 form of that Zee**, giving players an early look at its evolved form. ([27:55–29:03](#t=1675))

![Evolution line of the upcoming Grass-type Zee shared by Jackal on the call, ending in its EVO3 form Mulcher on the right](../images/2026-12-03/mulcher-evo-line.webp)

*Visual shared by Jackal on the call showing the new Zee’s evolution line, with the EVO3 form on the right serving as the first open-world boss, Mulcher.*

**Mulcher runs in the open world and requires active player reaction.** Rather than acting as a punching bag, Mulcher has two attacks: one that hits everyone and a heavy single-target strike capable of one-shotting a Zee unless the targeted player reacts (echoing the previous AMA’s aggro-range dodge). Jackal said the game already has plenty of wild Zees and dungeons suited for auto-battle, so new encounters need to demand player input. Euler added that **Mulcher will not be instanced**; everyone in the same world sees and shares the encounter in real time, while the world itself acts as an instance—spinning up a new shard as soon as one fills up so the game can scale from hundreds to tens of thousands of players. Mulcher serves as a proof of concept before the team adds more world bosses. Later in the call, Jackal added that Mulcher will spawn **once per hour**, and the team is considering a **summon item**—both as a drop and potentially craftable over time—so groups can trigger the boss while it is on cooldown. ([29:03–30:22](#t=1743), [34:46–36:27](#t=2086), [41:39–42:15](#t=2499))

Explaining Mulcher’s two attacks, Jackal framed the boss as a shift in how the team designs endgame encounters.

> **Jackal · [29:40–30:21](#t=1780)**
>
> “Going forward, it will introduce small um mechanic that will require you to act upon being targeted by Mulcher to avoid this damage that can potentially one shot your Zee. \[…\] We have tons of wild Zees, and we have tons of dungeons. You are also keen, and we do, to just press retry, play again and auto play it. So, we do also look to introduce content that grows past this and actually requires yours as player input.”

Answering a question about whether world bosses would be instanced, Euler explained how shared worlds still scale horizontally.

> **Euler · [34:52–35:22](#t=2092)**
>
> “I think the beauty of this is that the Mulcher boss won't be instanced. So this is going to be something that's accessible, and seen, and shared by everybody in the real time, and at the end of the day, the world itself is an instance. So, the moment the world fills up, we just spin up a new world. So, this is kind of the way how we are able to scale and kind of go from few hundred players to a few tens of thousands of players and more.”

**Main Campaign Part 4 adopts a dual-dungeon “mini-raid” with Shaman spell mechanics.** Actively in development, Part 4 will wrap up the Grassland storyline (with more beyond to come later). Instead of two separate standard dungeons for totem pieces, players must first clear the reworked **Dungeon of Eternal Slumber**—the last un-reworked legacy dungeon, now shorter but featuring a punishing new debuff that the quest teaches players to handle—to unlock the reworked **Pyramid**. Both hosts joked that the current Pyramid takes up massive map space with little to do beyond “feeding a potato to the llama,” despite its place in Zeeverse history. Every rerun of the reworked Pyramid will require clearing a **puzzle room** to reach the boss, and the boss cannot be damaged without active **Shaman spell input**. This expands the **Soulchain** mechanic—where players remove an elemental shield using an Earth spell—by adding new elemental shields cleared by matching spells, giving the Shaman a direct combat role beyond hitting autoplay or feeding fish. To wrap up the first island, the remaining pieces mentioned were the Great Tree quest and the final main campaign segment, with The Forge theoretically sited in a corrupted biome that players will find a way to reach. ([14:41–14:51](#t=881), [30:22–34:35](#t=1822)) [Quests documentation (Soulchain / A Cut Made)](https://whitepaper.zee-verse.com/gameplay/quests) · [Shamanism spell documentation](https://whitepaper.zee-verse.com/gameplay/skills/shamanism)

Detailing the Pyramid rework, Jackal described how puzzle rooms and elemental shields bring the Shaman directly into the fight.

> **Jackal · [33:09–33:56](#t=1989)**
>
> “The Pyramid's getting a rework, and there you will have to do a puzzle room every time you rerun it to access the boss fight, and the boss fight will also have some mechanics that will require your Shaman input. Else, you won't be able to damage it. \[…\] Soulchain teaches you to remove this elemental shield with an Earth spell. We will be introducing new elemental shields that will be removed with their corresponding spell.”

Taken together, Mulcher’s dodge check and the Pyramid’s puzzle room and spell shields point in one direction: endgame PvE is moving away from pure stat-check auto-battle toward active player input.

## 4. Single-winner world boss loot sparks a “Play-to-Win vs. Pay-to-Win” debate, alongside a P2P trade window

[36:27](#t=2187)

**Only one player receives loot per Mulcher kill, with drops announced publicly in chat.** Euler said soloing Mulcher will not be realistic in practice; the boss is meant for groups of friends and occasional competition between rival parties. Crucially, **only one player gets the loot on each kill**—Euler flatly rejected giving everyone a small participation drop. The winning player and item will be displayed in chat so parties can decide how to sell or split rewards as a social meta-layer, with roles like tanking and dealing damage emerging naturally. During this exchange, Jackal confirmed with Euler that a **direct player-to-player trading window** is also planned, removing the need to drop items on the ground to hand them over. ([36:27–39:33](#t=2187))

Euler explained why the team is keeping drops single-winner and leaving loot-splitting to player trust and social dynamics.

> **Euler · [37:00–37:27](#t=2220)**
>
> “And there is also going to be a bit of like meta game, uh, like this meta layer, uh, for you agreeing how you're splitting the loot. Because only one player gets the loot after boss is killed. So, if you are friends, if you trust your friends which are within your party, it will be kind of up to you to decide how you end up splitting the rewards.”

**The single-winner rule immediately triggered pushback in chat over Pay-to-Win and top players camping the boss.** Player Tyler and others argued that aiming for a million players clashes with 15 Legendary-geared veterans monopolizing drops; with Euler confirming there will be no cap on participation or kills ([45:07](#t=2707)), Tyler warned that launching without limits makes changes hard to undo later. Euler and Jackal responded candidly across several points ([39:36–48:06](#t=2376), [51:10–52:43](#t=3070)):

- **Progression versus equal payouts**: Euler asked whether it would be fair for a brand-new player to take the same share as someone who spent years training Zees, joking that he does not want to build a “Wokeverse” where everyone gets identical rewards. While Jackal candidly acknowledged that MMORPGs are inherently somewhat pay-to-win, Euler preferred framing it as **Play-to-Win**—playing time should translate into progress. Jackal also pushed back directly on the gear claim, stressing that **Epics can compete** against Legendaries.
- **Ship simple first, then expand boss count**: Both hosts cited four mitigating factors: even without a kill limit, top players still have to sleep; combat RNG (“RNGverse”) means misses and lucky hit streaks can let smaller players out-damage veterans on a kill; Mulcher is only the **first** world boss, and once there are 2 or 10 world bosses (alongside instanced encounters like the Great Tree splitting player attention), top squads cannot camp every spawn at once; and shipping a simple first version gets content into players’ hands faster than trying to pre-engineer loot-sharing systems before observing live behavior.
- **Past hype cycles and an endless Forge ahead**: Jackal pointed to **Coral Rocks**—where early complaints were heated enough that someone called for him to be fired, yet the rocks now sit empty once launch hype faded. Recalling the original 40-level speedrun version of **The Forge** (which he loved because lucky crits gave him a shot at first place), he also let slip that **the next Forge will drop the fixed 40-level cap and become an endless “how far can you go” mode similar to Hollow Trials**. Responding to a chat joke that a million players are “all in underground areas,” Jackal agreed that keeping players from sitting endlessly inside dungeons is another issue the team plans to address. [The Forge documentation](https://whitepaper.zee-verse.com/gameplay/pve/the-forge-locked) · [Hollow Trials documentation](https://whitepaper.zee-verse.com/gameplay/pve/hollow-trials)

Jumping into the Pay-to-Win discussion from chat, Euler challenged the idea that every participant should receive an equal share.

> **Euler · [39:51–40:31](#t=2391)**
>
> “This is kind of this forever going discussion, pay to win versus what's fair. I mean the question is, if you have spent years training your Zees, and now you go to the world boss, and the guy who just joined also gets a bit of share of the loot, is that fair? \[…\] What's the point of kind of getting strong if we live in this weird idea that everybody should get rewarded exactly the same?”

After Jackal remarked that MMORPGs are inherently pay-to-win, Euler reframed progression as Play-to-Win and later underscored the team’s preference for shipping a simple version first.

> **Euler · [44:27–44:45](#t=2667)**
>
> “I would actually like to frame it as play to win, because yeah, playing time essentially translates into the progress. And if we remove that element, then what's the point for a grind? What's the point for you progressing and working towards some goals?”

> **Euler · [45:38–45:54](#t=2738)**
>
> “Yeah, we wanted first ship something, and then try to fix it before trying to predict every possible scenario. So, and that also means we can give you access to this content much much sooner than later.”

The exchange highlights a real launch-window risk: while Mulcher is the sole world boss, concentrated farming by top squads could feel sharper than Coral Rocks if a second world boss takes too long to arrive. The team’s stance is explicit—launch simple, watch real player behavior, and save complex loot-sharing systems for deeper raids later if needed.

## 5. Next-update “cherry on top”: Taming Phase 2, spell auto-cast, and GEX search and sort

[48:19](#t=2899)

**Euler signed off for another meeting at [49:33](#t=2973), leaving Jackal to wrap up three practical additions slated for the next update** ([48:19–53:22](#t=2899)):

- **Taming Phase 2**: Official docs note that Taming Phase 1 carried no restrictions as a grace period for players to level the skill. Jackal said Taming is finally getting its complete set with two parts: light **general item gating**—unlikely to bother active veterans on the call, but preventing brand-new accounts from immediately equipping high-tier items without progression—and a combat bonus granting a small damage buff roughly every 10 levels up to **+10% PvE damage at level 99**. Jackal explicitly confirmed **the bonus will not apply in Heist**, keeping PvP clean. [Taming Phase 1 documentation](https://whitepaper.zee-verse.com/gameplay/skills/taming-phase-1)
- **Spell auto-cast in auto-battle**: A long-teased quality-of-life feature finally arriving in the next update.
- **GEX search and sort**: The Game Exchange is adding search and sorting to make browsing listings easier. [Game Exchange (GEX) documentation](https://whitepaper.zee-verse.com/economy/game-exchange-gex)

After Euler signed off, Jackal finished laying out Taming Phase 2’s PvE damage curve and its exclusion from Heist.

> **Jackal · [50:26–51:08](#t=3026)**
>
> “There's the gating, uh, but uh you're also getting up to 10 percent PvE bonus. \[…\] Basically every ten or so levels you will get a small buff to your damage, and at level 99 you get a plus 10 percent PvE damage. Obviously, this won't go into Heist, as we wanted to, you know, keep this quite clean for the PvP.”

**Giveaway and closing reminder.** To wrap up, Jackal raffled **three one-month Premium Passes** (audible winner callouts included Dark/Tag and Chef, with exact usernames to be confirmed via Discord support tickets; muting to collect names left a roughly 40-second pause at [53:38–54:18](#t=3218)). Before ending the call, he urged players to stay active in the Heist chat channel. ([53:22–56:41](#t=3202))

> **Jackal · [56:18–56:39](#t=3378)**
>
> “Go to Heist chat, offer feedback, offer suggestions, talk, communicate, or you know, complain. That also kinda helps, cause you know, obviously, I will be thinking of propositions to give you guys as well. But yeah, if you don't talk, Heist is not gonna change. We're giving this to you, so.”

## 6. What the roadmap means for players

| Stage | What players can do and what they are waiting for |
| --- | --- |
| **Live before the call (1.19.0 / 1.20.0)** | Version 1.19.0 shipped wild Zee aggression, waypoint Auto Travel, and the gathering rework. Version 1.20.0 (December 1) brought back Heist (reset League Points, tighter matchmaking, `$HRT` on GEX), Sirel’s Gifts, mobile pinch-to-zoom, faster mounts, and a one-map carrying cap. |
| **Slated for the next update** | Taming Phase 2 (light item gating plus up to +10% PvE damage at level 99, excluded from Heist), spell auto-cast in auto-battle, and GEX search and sort. |
| **Update after next & in development** | Redesigned world map (layout work targeting completion by the end of next week ahead of the art beauty pass; release patch TBD); first open-world boss **Mulcher** (likely the update after next, paired with a new Zee whose EVO3 is Mulcher, hourly spawns); item balance patch from ~2M battle simulations (buffing Shield of Souls, reworking Mace of Souls); P2P trading window; Main Campaign Part 4 dual-dungeon (reworked Dungeon of Eternal Slumber + reworked Pyramid with puzzle rooms and elemental shields); and the instanced Great Tree final boss. |
| **Design principles & rollout sequence** | Heist iteration driven by feedback in the Heist chat channel; single-winner open-world boss loot announced in chat with simple-first rollout; Nordic acquisition campaigns launching once the new map ships. |
| **Future concepts & longer-term plans** | Next Forge shifting to an endless mode like Hollow Trials; world boss summon item (drop plus potential crafting); additional world bosses; new teleports and a possible second Sawmill; evaluating whether the internal map editor could ever be shared for Lands. |

## 7. My overall take

The most consequential move on this call is **turning the world map from a passive backdrop into the backbone of gameplay**. Recent releases focused on onboarding, quests, and skill formulas, yet stepping into the open world still meant getting lost, fighting over scattered nodes, and trekking back to a single Stash. Combining three Stashes, three road tiers, NPC-staffed village buildings, and grouped Resource Hubs removes everyday friction and gives Nordic acquisition campaigns a much stronger foundation—provided the “end of next week” map push and art pass do not slip far, and aggressive wild Zees around Umbra and new hubs do not punish new players unfairly.

Just as clear is the team’s **deliberate embrace of classic, high-friction MMORPG progression over equalized payouts**. Whether forcing players out of auto-battle on Mulcher and the Pyramid or defending single-winner world boss loot, Euler and Jackal drew a consistent line: keep Taming’s +10% bonus out of Heist to protect PvP balance, while letting years of progression pay off in open-world PvE. With only one world boss at launch, that choice carries a real risk of top-squad monopolization feeling harsher than Coral Rocks; how well it lands will hinge on how quickly a second world boss and the P2P trading window follow.

I will be watching three concrete signals next. First, once the redesigned map launches, whether gathering and smelting routes from the Wilds and Ruins hubs feel noticeably smoother—and whether Nordic acquisition produces clearer retention gains. Second, after the next update, whether Taming Phase 2’s item gating avoids tripping up mid-progression players while GEX search/sort and spell auto-cast cut routine menu friction. Third, during Mulcher’s opening week, whether hourly spawns, combat RNG, and player-led loot splits spark genuine open-world teamwork—or trigger a backlash over a handful of top squads locking down the lone boss.

---

This recap is based on the December 3, 2026 recording and its line-by-line transcript. The recording begins mid-discussion on the FOREST market; all timestamps are measured from the start of the audio file. For line-by-line reference, see the [original transcript](../transcription/2026-12-03.md). Main speakers Euler and Jackal were identified from how they addressed each other, voice recognition, and context, with unclear ASR terms verified directly against audio clips. Public materials were checked through December 4, 2026. The latest official release notes visible on the site were 1.19.0 (November 23) and 1.20.0 (December 1), matching the App Store release date for 1.20.0. Exact version numbers for the next two updates, the full item balance sheet, Mulcher’s official spelling and drop table, and the host-estimated FOREST daily volume range remain to be confirmed through official announcements or independent data. [Zeeverse official news](https://zeeverse.com/news) · [App Store version history](https://apps.apple.com/lv/app/zeeverse/id6755680403)

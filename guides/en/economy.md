---
slug: economy
title: Economy, Currencies & Life Skills
subtitle: Exact 1:1 $VEE / Gold / Spirit matrix, trading venues, and v1.21.2 verified Farming, Herbalism & Shamanism tables
category: Economy & Skills
icon: 💰
order: 4
verified_patch: 1.21.2
verified_date: 2026-12-27
confidence: official
summary: Authoritative currency conversion matrix (watch the one-way Spirit rule!), where to sell every asset type, and live-verified life skill recipes.
---

> Need a quick answer for "How do I turn Asset A into B and what are the fees?" Use the [Token Economy · Currency Pathfinder](economy:#currency-helper).

## 1. The Three Currencies & Exact Conversion Matrix

Since the `v1.9.0` rename, older guides mix up `Coins`, `Gold`, and `$VEE`. Here is the exact live breakdown:

- **`Spirit` (formerly `Coins`)**: Off-chain progression resource for leveling Zees, rolling traits, hatching eggs, and opening chests.
- **`Gold` (formerly off-chain `$VEE`)**: In-game trading balance used inside **GEX** and **Marketplace**.
- **`$VEE` (on-chain token)**: Exists on Arbitrum, Ronin, and Ethereum, and is the unit shown on the web **Market**.

| Conversion | Allowed? | Ratio | Venue & Key Caveat |
| --- | --- | :---: | --- |
| **`$VEE → Gold`** | ✅ Yes | **`1 : 1`** | Website `VEE → Deposit` → **`Gold`** (requires network Gas) |
| **`Gold → $VEE`** | ✅ Yes | **`1 : 1`** | Website `VEE → Withdraw` (**whole units only**, to linked wallet) |
| **`$VEE → Spirit`** | ✅ Yes | **`1 : 1`** | Website `VEE → Deposit` → **`Spirit`** (⚠️ **One-way! Cannot withdraw!**) |
| **`Gold → Spirit`** | ⚠️ 2-Step | **`1 : 1`** | No direct button: `Withdraw` Gold → `$VEE`, then `Deposit` `$VEE` → Spirit (2× Gas) |
| **`Spirit → $VEE`** | ❌ **No** | — | No `Spirit` option on Withdraw; strictly one-way |
| **`Spirit → Gold`** | ❌ **No** | — | Spend Spirit to power up Zees, then farm tradable drops for GEX/Marketplace |

## 2. Three Selling Channels & Earning Paths

1. **In-Game `The Hoarder` (pays `Spirit`)**: Available in `WAKATLAN`, `RUINS`, and `WILDS`. Buys off-chain drops, life-skill outputs, and Relics (move from Stash to Backpack first). Even at **0% Collector Rank (F2P)**, selling Relics here is your main steady `Spirit` engine; Masks/Lands simply add an optional bonus up to `+100%` at Obsidian.
2. **In-Game `GEX` & `Marketplace` / Web Market (pays `Gold` / `$VEE`)**:
   - Located in `WAKATLAN` and synced 1:1 with the web [Market tab](https://zeeverse.com/app/account?tab=market) (displayed as `Gold` in-client, `$VEE` on web).
   - **`GEX`**: Liquidity pool for stackable materials & consumables (ores, wood, fish, bait, potions, seeds) with a **5% fee**.
   - **`Marketplace`**: Fixed-price listings for non-stackable Equipment & Zees (excludes Genesis Masks and Lands).
3. **OpenSea (on-chain NFTs)**: For minted NFTs (`zeeverse-items`, `zeeverse-masks`, `zeeverse-lands`, `curve-4th-dimension`). **Genesis Masks & Lands trade on-chain only.**
4. **Life-Skill Monetization**: Shaman Lv.30 `Lesser Transmutation` turns spare items into `Spirit`; `The Mudman` quest unlocks `Clay Masks` for steady `Spirit`; Steel Bars, Energy Potions, herbs, and high-tier ores stay liquid on GEX.

## 3. Core Life Skills Quick Reference

### Fishing & Cooking
- Use real fishing rods (`Fishing Stick`, `Bamboo/Bronze/Iron/Steel/Enchanted Fishing Pole`) + `Fishing Bait`—never buy `Wood Rods` for fishing.
- Cook raw fish at campfires (`WAKATLAN` or `WILDS`) for Cooking XP and in-battle healing (1 per turn via Travel Bag). **Since v1.16.0, cooked fish cannot make Energy Potions.**

### Farming & Compost
- **Tools**: `Garden Rake` (weeds), `Bucket of Water` (fill at water), `Garden Scissors` (+10% bonus harvest chance, or clear diseased plots).
- **Disease & Compost**: Crops have a **10%** sickness chance (heal with `Cure Sickness Potion` or cut with scissors). Make Compost from 10 seeds or 5 crops and apply **after planting, before watering** for multi-harvest odds (up to 5% quadruple harvest at +15 levels above unlock).

| Seed | Unlock Lv | Growth (4 Stages) | Harvest XP |
| --- | ---: | --- | ---: |
| `Sunflare Seed` | Lv.1 | `15m × 4` (1 hr) | `30 XP` |
| `Moonbloom Seed` | Lv.10 | `30m × 4` (2 hr) | `75 XP` |
| `Crimsoncap Spore` | Lv.25 | `1h × 4` (4 hr) | `180 XP` |
| `Tentaflora Seed` | Lv.50 | `2h × 4` (8 hr) | `600 XP` |

### Herbalism & Potions
- Drag an `Empty Vial` (GEX or wild high-level Lapsa/Fipsa drops) onto **any water** to fill `Vial of Water` → combine with a crop into Potion Mix → add secondary ingredient (boss dungeon floors, Mulcher, or GEX).
- **New in v1.21.2**: Three gathering XP potions granting **+30% Fishing / Woodcutting / Mining XP for 30 minutes**, crafted from rare gathering Spirit drops; **all three can be active at once**.
- **Verified In-Game Recipes**: `Cure Sickness Potion` (Lv.1: `Sunflare Mix` + `Stray Teeth`), `Unfinished Pink Dye` (Lv.1: `Sunflare Mix` + `Glooper`), `Potion of Guarding` (Lv.4: `Sunflare Mix` + `Frozen Scales`), `Potion of Fortuity` (Lv.8: `Moonbloom Mix` + `Strange Cake`), `Potion of Swiftness` (Lv.20: `Crimsoncap Mix` + `Tickly Feather`), `Potion of Truth` (Lv.25 quest: `Vial of Water` + Tuno's purple powder), `Potion of Power` (Lv.36). Standard stat potions give **12%** per the current catalog (legacy docs listed outdated numbers). **Budget tip**: `Potion of Power` is pricey for routine runs—use **`Potion of Fortuity`** (CRT) and **`Potion of Guarding`** (DEF) for everyday farming and solo Mulcher!

### Woodworker Rework (1.21.2) & Complete Shamanism Spells (Lv.1–35)
- **Instant Woodworker**: Pay an additional coin fee to craft rods, planks, and trunks **instantly** straight into your Backpack—no animation or waiting.
- **Shamanism**: Unlocked via [Soul Searching](quests:soul-searching). Since `v1.21.2`, all 6 damage spells are named **`Spear`** (breaks a single enemy's matching-element shield) and **`Roar`** (breaks all enemies' matching shields); high-tier scrolls (`Bloodthirst`, `Ritual Site Teleport`) drop from 5v5 Umbra bosses.

| Level | Spell (Legacy Name) | Soul Cost | Effect |
| ---: | --- | --- | --- |
| Lv.1 | **Grass Single `Spear`** (ex-`Stone Lance`) | 1 Dark + 1 Green | 30 Grass DMG; breaks single Earth/Grass shield |
| Lv.6 | **Fire Single `Spear`** (ex-`Magma Strike`) | 1 Dark + 1 Red | 30 Fire DMG; breaks single Fire shield |
| Lv.10 | **Water Single `Spear`** (ex-`Aqua Bolt`) | 1 Dark + 1 Blue | 30 Water DMG; breaks single Water shield |
| Lv.13 | **Grass AoE `Roar`** (ex-`Quake Wave`) | 1 Dark + 2 Green | 10 AoE Grass DMG; breaks all Earth/Grass shields |
| Lv.17 | **Fire AoE `Roar`** (ex-`Inferno Burst`) | 1 Dark + 2 Red | 10 AoE Fire DMG; breaks all Fire shields |
| Lv.21 | **Water AoE `Roar`** (ex-`Tidal Surge`) | 1 Dark + 2 Blue | 10 AoE Water DMG; breaks all Water shields |
| Lv.25 | **`Village Teleport`** | 2 Green + 2 Blue + 1 Purple | Instant teleport back to **WAKATLAN** Stash |
| Lv.30 | **`Lesser Transmutation`** | 2 Green + 2 Red + 1 Yellow | Converts spare gear/items in bag into **Spirit** |
| Lv.31 | **`Bloodthirst`** (5v5 scroll) | 2 Blue + 2 Red + 1 Yellow | Lifesteal Shaman attack |
| Lv.35 | **`Ritual Site Teleport`** (5v5 tablet) | 2 Green + 2 Red + 1 Purple | Instant teleport to northwest **RUINS** Umbra entrance |

## 4. Taming Phase 2 Bonuses, Mint/Deposit Rules & Official Contracts

- **Taming Phase 2 Gear Tiers & Free PvE Bonus (since v1.20.1)**:
  - Higher-tier gear requires a Taming level to equip (Genesis Rare from Lv.15 up to top sets at Lv.70; **Common Bronze/Iron/Steel gear, rings, necklaces, holiday sets, tools, stat-less cosmetics, and Zees/evolutions have NO Taming requirement**; already-worn gear stays active unless unequipped).
  - Raising Taming permanently grants your squad **`+1% HP / DMG / DEF`** at Lv.10, 30, 50, 75, 80, 85, 90, 95 and **`+2%`** at Lv.99 (up to **`+10%`** total in Dungeons, Umbra, Hollow Trials & Wild battles; excluded from PvP & Heist).
  - **Spell Auto-Cast**: Drag combat spells into Spell Book Auto-Cast slots to cast automatically during dungeon/wild Auto-Play while earning Shamanism XP.
- **Asset Mint / Deposit & Loot Rules**:
  - Items must be placed in your **Stash** before executing **Mint** (off-chain → on-chain) or **Deposit** (on-chain → in-game). To transfer on-chain items out to a self-custody wallet, move to Backpack → long-click/right-click `Transfer`. Mobile clients omit Web3 portals; use Desktop Web or Epic Games for greyed-out on-chain items.
  - **Loot & Treasure Caps**: Ground loot boxes dropped by others have a **2-minute protection timer**; open **`Sunken Treasure Chest`** by moving it to your Backpack and **long-clicking**; hold max **1 Treasure Map** at a time (dig immediately so new maps can drop).

### Official Token & NFT Contracts Quick Reference

| Asset / Token | Network & Standard | Official Contract Address |
| --- | --- | --- |
| **`$VEE` (Ronin)** | Ronin ERC-20 | `0x3536ed2548a5e2fc66a8448cc62394ff6d60159e` |
| **`$VEE` (Arbitrum)** | Arbitrum ERC-20 | `0x0caadd427a6feb5b5fc1137eb05aa7ddd9c08ce9` |
| **`$VEE` (Ethereum)** | Ethereum ERC-20 | `0x7616113782AaDAB041d7B10d474F8A0c04EFf258` |
| **`$FOREST`** (1B supply) | BNB Chain | `0x11cf6bf6d87cb0eb9c294fd6cbfec91ee3a1a7d0` |
| **Genesis Mask** (3,333) | Ethereum ERC-721 | `0xD2dF37a48162eeb6520e0bE975d7693fd72d5316` |
| **Zeeverse Land** (3,333) | Ethereum ERC-721 | `0xBe3A930e8c9dEeA1daE40a192fD221cc65Aed4E6` |
| **Soul Shard** | Arbitrum ERC-721 | `0xae74336394AfC7280192771BE284024Bd39c3744` |
| **Cosmetic Items / Gear** | Arbitrum ERC-1155 | `0x58318BCeAa0D249B62fAD57d134Da7475e551B47` |

---

**References & Credits**: Standalone guide verified against [Official Market](https://zeeverse.com/app/account?tab=market), [Farming & Herbalism Docs](https://gamedocs.zeeverse.com/gameplay/skills/farming), and [v1.20.1 / v1.21.2 Patch Notes](https://zeeverse.com/news/1-21-2-release-notes); spell tables, contract addresses & wallet workflows credited to [GuanGuan's Notion Guide](https://guanguangjo.notion.site/Zeeverse-94424c0cd9c24a6d9c23f0afba1bb48b).

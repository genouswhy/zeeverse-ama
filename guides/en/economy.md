---
slug: economy
title: Token Economy, Currencies & Markets
subtitle: Exact 1:1 $VEE / Gold / Spirit matrix, selling venues, Mint/Deposit rules & official contracts
category: Economy & Markets
icon: 💰
order: 4
verified_patch: 1.21.2
verified_date: 2026-12-30
confidence: official
summary: Authoritative currency conversion matrix (watch the one-way Spirit rule!), where to sell every asset type, Mint/Deposit steps, and official contract addresses.
---

> - Need a quick answer for "How do I turn Asset A into B and what are the fees?" Use the [Token Economy · Currency Pathfinder](economy:#currency-helper).
> - Looking for **Fishing, Woodcutting, Mining, Farming, Cooking, Firemaking, Crafting & Herbalism**? Now dedicated in our [🎣 Complete Life Skills Guide](guide:life-skills).
> - Looking for **Shamanism Spells, Soulcrafting, Auto-Cast & Taming Phase 2**? Now dedicated in our [🔮 Shamanism, Soulcrafting & Taming Guide](guide:shaman-skills).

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

## 2. Three Selling Channels & Life-Skill Monetization

1. **In-Game `The Hoarder` (pays `Spirit`)**: Available in `WAKATLAN`, `RUINS`, and `WILDS`. Buys off-chain drops, life-skill outputs, and Relics (move from Stash to Backpack first). Even at **0% Collector Rank (F2P)**, selling Relics here is your main steady `Spirit` engine; Masks/Lands simply add an optional bonus up to `+100%` at Obsidian.
2. **In-Game `GEX` & `Marketplace` / Web Market (pays `Gold` / `$VEE`)**:
   - Located in `WAKATLAN` and synced 1:1 with the web [Market tab](https://zeeverse.com/app/account?tab=market) (displayed as `Gold` in-client, `$VEE` on web).
   - **`GEX`**: Liquidity pool for stackable materials & consumables (ores, wood, fish, bait, potions, seeds) with a **5% fee**.
   - **`Marketplace`**: Fixed-price listings for non-stackable Equipment & Zees (excludes Genesis Masks and Lands).
3. **OpenSea (on-chain NFTs)**: For minted NFTs (`zeeverse-items`, `zeeverse-masks`, `zeeverse-lands`, `curve-4th-dimension`). **Genesis Masks & Lands trade on-chain only.**
4. **Life-Skill & Shamanism Income Paths**:
   - **Shaman Lv.30 `Lesser Transmutation`**: Converts spare bag gear/items directly into `Spirit` (see [Shamanism Guide](guide:shaman-skills));
   - **`Clay Masks`**: Gather clay and craft masks at Wakatlan's Throwing Wheel to sell for `Spirit`;
   - **Liquid `GEX` Staples**: `Steel Bars`, high-tier fish, potions (including `v1.21.2` +30% Gathering XP potions), `Elder` logs, and herbs stay in steady demand (full recipes & follower pairings in [Life Skills Guide](guide:life-skills)).

## 3. Asset Mint / Deposit & Loot Rules

- **On-Chain Flow Prerequisite**: Items must be placed in your **Stash** before executing **Mint** (off-chain → on-chain) or **Deposit** (on-chain → in-game). To transfer on-chain items out to a self-custody wallet, move to Backpack → long-click/right-click `Transfer`. Mobile clients omit Web3 portals; use Desktop Web or Epic Games for greyed-out on-chain items.
- **Loot & Treasure Caps**: Ground loot boxes dropped by others have a **2-minute protection timer**; open **`Sunken Treasure Chest`** by moving it to your Backpack and **long-clicking**; hold max **1 Treasure Map** at a time (dig immediately so new maps can drop).
- **No Cooked-Fish Energy Exchange**: Removed in `v1.16.0` (along with `$HRT` exchange)—do not follow pre-1.16 fish-trading videos.

## 4. Official Token & NFT Contracts Quick Reference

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

**References & Credits**: Verified against [Official Market](https://zeeverse.com/app/account?tab=market) and [Official News](https://zeeverse.com/news/); contract addresses & wallet workflows credited to [GuanGuan's Notion Guide](https://guanguangjo.notion.site/Zeeverse-94424c0cd9c24a6d9c23f0afba1bb48b).

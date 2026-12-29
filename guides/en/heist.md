---
slug: heist
title: Heist Raid Guide: Vaults, $HRT Income & Defense Laws
subtitle: Soul Shard requirement, 72h $HRT cap & 5,000+ Spirit staking, +20% defender boost, 3h shield & token troubleshooting
category: Combat & Dungeons
icon: 🗝️
order: 4
verified_patch: 1.21.2
verified_date: 2026-12-29
confidence: official
summary: Complete guide to off-chain Heist (v1.20+): Soul Shard & Heist Token rules, 72h Vault cap & Spirit staking, 20% raid steal / 10% burn / 3h shield, Taming exclusion, token error fixes, and simulator-verified Builds.
---

## 1. Quick Start & Two Hard Prerequisites

Since its `v1.20.0` relaunch, **Heist runs fully off-chain**—no per-raid blockchain transactions needed. Update `v1.21.0` added a guided first-Heist tutorial with **Melon Tusk**, and you can open your Vault directly by **clicking the vault door**.

You need two prerequisites before participating:

| Prerequisite | How to Obtain | Rules & Watchouts |
| --- | --- | --- |
| **Active `Soul Shard`** | Hold & keep active on account | ⚠️ **If your `Soul Shard` expires, your Vault stops earning `$HRT`** and cannot be raided until renewed. |
| **`Heist Tokens`** | Dungeon drops or buy on **GEX** | Required for **both raiding and collecting** from your Vault. Higher leagues raise both Vault earnings and Heist Token costs. |

> **Legacy trap (removed in v1.16.0+)**: Neither `Heist Tokens`, `$HRT`, nor cooked fish can be used to craft Energy Potions anymore—ignore outdated guides suggesting otherwise.

## 2. Vault Setup, 72-Hour `$HRT` Cap & Spirit Staking

1. **Assigning Your 3v3 Defense Squad**:
   - Pick up to **3 Zees** to guard your Vault. **Defenders receive a `+20%` stat boost** and **benefit from your Shaman's equipped 7-slot gear**.
   - **No adventure lock**: Vault defenders can **still join your dungeons, Wild Zee hunts, and World Boss fights** normally.
   - ⚠️ **Don't leave your Vault empty or trade a defender**: Selling or trading a defender automatically removes it from your Vault. **Zero defenders = zero `$HRT` earnings** (and your Vault cannot be raided).
2. **Hourly `$HRT` Income & 72-Hour Cap**:
   - Your Vault generates **`$HRT` every hour for up to 72 hours** after each collection, then **stops completely** until you collect again.
   - **Practical habit**: Collect before hitting 72 hours to prevent idle cap waste and avoid exposing a full 3-day balance to a 20% raid hit.
3. **Boosting Earnings with `5,000+ Spirit` Staking**:
   - Staking **5,000 or more `Spirit`** in your Vault boosts hourly `$HRT` production.
   - **7-day auto-return rule**: Staked `Spirit` **returns automatically after 7 days** (there is no manual unstake button). ⚠️ **Adding more `Spirit` resets the 7-day timer**, so keep enough liquid Spirit aside for leveling and evolution.

## 3. Raiding Rules: Matchmaking, Steal Ratio, Burn & 3h Shield

Head out with **Melon Tusk** to raid other Shamans' 3v3 Vaults:

| Mechanic | Verified Rule (v1.20.0–1.21.2) | Practical Takeaway |
| --- | --- | --- |
| **Matchmaking & Token Spend** | Searches for Vaults near your **League Points** first, then widens; **Heist Tokens are only spent once a Vault is found** | You won't lose tokens if matchmaking hasn't found a target yet. |
| **Tribe Members** | Tribe mates can appear in matchmaking, **and you can skip them** | Hit Skip if you don't want friendly fire inside your Tribe. |
| **Win Payout & 10% Burn** | Winning steals **20% of the defender's Vault balance**; **10% of the stolen amount is burned**, and the remaining **90% (18% of their Vault)** goes to you | Weigh target Vault size against your league's Heist Token cost. |
| **3-Hour Protection Shield** | Losing a defense grants **3 hours of protection** against repeat raids | ⚠️ **Heading out on a raid immediately cancels your active 3-hour shield!** |

## 4. Core Combat Laws: Offense vs. Auto Defense

Heist is an **asymmetric 3v3 battle** (attacker can play manually; defender always runs on Auto with `+20%` stats). Keep two foundational laws in mind:

1. **`+20%` Defender Boost & Taming Exclusion**:
   - Vault defenders gain **`+20%` across core stats** on top of your equipped Shaman gear;
   - Per `v1.20.1`, **Taming's free up to `+10%` HP / DMG / DEF bonus applies only to PvE (Dungeons, Umbra, Hollow Trials, Wild Zees) and does NOT apply in Heist or PvP**.
2. **Offense vs. Defense Build Principles (Simulator-Verified)**:
   - **Heist Offense (Manual Control)**: Focus on **focus-fire burst, CC disruption, and elemental counters**. Pair **`The Mace of Souls`** (`+60% DMG` below 50% HP) with **`The Shield of Souls`** (eliminates natural basic-attack dodge + solid stats)—see [Recommended Builds · Heist Attack](builds:#heist_attack).
   - **Heist Defense (Auto AI + 20% Boost)**: Avoid passive turtle/tank stacks or `Judicator's Staff` HP equalization—manual attackers easily focus them down. Multi-run simulations show **fast, high-offense CC triads paired with `Nina Wach'a`** maximize the `+20%` stat boost under Auto AI and win far more defenses—see [Recommended Builds · Heist Defense](builds:#heist_defense).
   - **Test before deploying**: Open the [3v3 / 5v5 Battle Simulator](tool:battle-simulator), toggle **`Heist Defense (+20%)`**, and test your squad against Tactical Lookahead AI before committing gear or Trait upgrades.

## 5. Cashing Out `$HRT` & Fixing Token Errors

- **Trading `$HRT` on GEX**: Collected and raided **`$HRT`** trades directly on the in-game **Game Exchange (GEX)** for **`Gold`** (1:1 withdrawable as `$VEE`—see [Token Economy Pathfinder](economy:#currency-helper)). The official `$HRT` Buyback bot also went live on Dec 4, 2026 (injecting **1.5M Gold** into the pool over the month).
- **Fixing `not enough heist tokens, 1 required` when you already have tokens**:
  - **Legacy tokens don't work**: Pre-relaunch legacy Heist Tokens are rejected by the off-chain Heist system. Earn fresh `Heist Tokens` in dungeons or buy new ones on GEX.
  - **Wallet loading fix (`v1.21.2`)**: Update `1.21.2` fixed wallet Heist Tokens failing to load and incorrect `$HRT` icons—make sure your client is up to date and tokens are deposited into the game if held on-chain.

## 6. Direct Links to Builds & Tools

- **Heist Offense Builds (Entry → Mid → Endgame)**: [Open Heist Attack Builds](builds:#heist_attack)
- **Heist Defense Builds (+20% Auto Defense Leaders)**: [Open Heist Defense Builds](builds:#heist_defense)
- **Batch Matchup Testing & Turn Replay**: [Open 3v3 / 5v5 Battle Simulator](tool:battle-simulator)
- **`$HRT` → `Gold` → `$VEE` Conversion Rules**: [Open Token Economy Hub](economy:#currency-helper)
- **Gear Stats & Set Passives**: [Open Items & Gear DB](db:items)

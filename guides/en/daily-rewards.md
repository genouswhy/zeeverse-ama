---
slug: daily-rewards
title: Daily Rewards & Daily Quests Guide
subtitle: 7-Day Login Sequence (DAILY GIFTS), Sirel's Timed Daily Gifts, and Daily Quests
category: New Players & Quests
icon: 🎁
order: 2
verified_patch: 1.21.2
verified_date: 2027-01-02
confidence: verified
summary: Complete overview of Zeeverse's three daily reward systems (7-day login sequence, Sirel's 5-tier countdown gifts, and Daily Quests), verified drop records, and open slots pending confirmation.
---

> This page collects daily reward data verified from official announcements and live account claim logs as of `v1.21.2`. Unlogged slots (Day 1 / Day 7 and the exact Daily Quest pool) are explicitly marked *Pending verification*.

## 1. Three Daily Systems at a Glance

Zeeverse runs **three independent daily systems** that require **0 Energy**:

| System | Where to Claim | Reset / Timer Rule | Known Reward Types |
| --- | --- | --- | --- |
| **7-Day Login (`DAILY GIFTS`)** | Left tab of the Daily panel | 1 claim every 24 hours (7-day cycle) | `Sunken Treasure Chest`, `Energy Potion`, `Spirit`, etc. |
| **Sirel's Daily Gifts** | NPC **Sirel** | 5 timed tiers (`5m / 10m / 30m / 1h / 2h`), **next timer starts on claim** and runs offline | `Spirit`, fish, potions, Bait, Compost, Seeds |
| **Daily Quests (`DAILY QUESTS`)** | Right side of the same panel | **4** independent progress-bar quests per day | Exact task pool & rewards pending verification |

> **Tip**: `DAILY GIFTS` and `DAILY QUESTS` share the same screen side by side. Claiming a login gift does **not** progress any Daily Quest bar.

## 2. 7-Day Login Rewards (Verified Log Data)

Recorded from live `[daily-rewards]` claim logs:

| Day | Verified Reward | Notes |
| --- | --- | --- |
| **Day 1** | *Pending verification* | Not present in the current log window |
| **Day 2** | **`Sunken Treasure Chest ×1`** | Move to Backpack and **long-click** → `Open` (see [Items DB](db:items)) |
| **Day 3** | **`Energy Potion ×5`** | Restores +1 Energy per potion immediately |
| **Day 4** | **`Spirit ×1,000`** | Off-chain bound currency (cannot withdraw) |
| **Day 5** | **`Spirit ×3,000`** | Off-chain bound currency (cannot withdraw) |
| **Day 6** | **`Energy Potion ×10`** | Restores +1 Energy per potion immediately |
| **Day 7** | *Pending verification* | Not present in the current log window |

## 3. Sirel's Timed Daily Gifts (`v1.20.0+`)

Added in Patch `1.20.0` (`2026-12-01`), **Sirel** delivers timed gifts throughout the day:

| Tier | Countdown | Notes |
| --- | --- | --- |
| **Gift 1** | `5 min` | Ready 5 minutes after logging in |
| **Gift 2** | `10 min` | Timer starts after claiming Gift 1 |
| **Gift 3** | `30 min` | Timer starts after claiming Gift 2 |
| **Gift 4** | `1 hour` | Timer starts after claiming Gift 3 |
| **Gift 5** | `2 hours` | Timer starts after claiming Gift 4 |
| **Bonus Gifts** | Random intervals | Keep spawning after Gift 5 until daily reset |

- **Timer rule**: You must **claim each gift** to start the next countdown. Once started, countdowns continue **while offline**.
- **Streak pool**: Keep logging in to unlock a wider pool; longer waits yield better rewards.
- **Official announced pool categories** (`2026-12-01` `#announcements`):
  - **`Spirit`**
  - **`Fishing Bait`** — also drops in dungeons/Umbra or trades on `GEX`
  - **`Compost`** — also crafted in farm Compost Bins or bought from shops
  - **`Seeds`** — e.g., `Sunflare Seed` / `Moonbloom Seed` / `Crimsoncap Spore` (exact per-tier rates pending verification)
  - **`Fish`** — exact species & quantities pending verification
  - **`Potions`** — **`Potion of Guarding`** is confirmed obtainable from Daily Rewards; exact eligibility of other potions (`Cure Sickness`, `Fortuity`, `Swiftness`, `Power`) pending verification

## 4. Daily Quests (`DAILY QUESTS`)

- Since `v1.16.0`, players receive **4 Daily Quests** with independent progress bars, claimed manually inside the Daily panel.
- **Open gap**: Local logs do not store the full quest rotation, exact UTC reset hour, or per-quest reward table. This section will be filled in as live captures are verified.

## 5. Other Periodic Rewards Worth Claiming

| Activity | Cooldown / Cap | Key Outputs | Guide |
| --- | --- | --- | --- |
| **Hollow Trials** | **0 Energy** · 1 run / 12h | Hoarder relics, Souls (`×5–50` observed) | [♾️ Hollow Trials](guide:hollow-trials) |
| **Heist Vault** | Hourly yield · **72h cap** | `$HRT` (requires defender Zees & active Soul Shard) | [🏴 Heist Raids](guide:heist) |
| **Mulcher (World Boss)** | 30m respawn · 100/day cap | Seeds, brewing mats, `Mulch Pile`, `Moku Egg` (1%) | [🌿 World Boss Mulcher](guide:mulcher) |

## 6. Related Pages

- **Onboarding & 10 Traps**: [🧭 Getting Started](guide:getting-started)
- **Check item sources & recipes**: [🛡️ Items & Gear DB](db:items)
- **Fishing, Compost, Farming & Herbalism**: [🎣 Life Skills Guide](guide:life-skills)
- **`$VEE` / `Gold` / `Spirit` & `GEX`**: [💰 Economy Hub](economy:)

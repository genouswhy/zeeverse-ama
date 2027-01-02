#!/usr/bin/env python3
"""Export sanitized public JSON datasets for the Zeeverse Guide site.

Reads verified reference tables from a local `zeeverse` repository (optional;
defaults to sibling `../zeeverse`) and emits clean, player-facing JSON under
`data/`. Automatically fails if any internal automation, packet, or client
unpack identifier leaks into the exported public artifacts.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = PROJECT.parent / "zeeverse"
OUT_DIR = PROJECT / "data"

FORBIDDEN_LEAK_TERMS = (
    "duel-turns",
    "toggle_autoplay",
    "sharedassets1",
    "BattleDefinitions",
    "WorldBossRoundPlayback",
    "PUT /account/",
    "ADD_ENTITY",
    "UPDATE_TURN_QUEUE",
    "OpeningStatuses",
    "AbilityBatches",
    "DefeatsFighter",
    "ServerEffect",
    "collectorRank",
    "passive_skill.",
    "battle_dungeon_",
    "mega_dungeon_v2",
    "dungeonIndex",
    "rightHandItem",
    "leftHandItem",
    "BounceSpirit",
    "TREASURE_FRAGMENT_",
    "实盘补充",
    "服务端实测",
    "服务端日志",
    "服务端自动起身",
    "server-verified",
    "902 场",
    "902 runs",
    "红圈预警",
    "red telegraph",
    "cave 3",
    "cave 4",
    "cave 5",
    "cave_3",
    "cave_4",
    "cave_5",
    "Expectimax",
    "蒙特卡洛",
    "LeechOnHpLose",
    "ceil(",
    "Web Worker",
    "file://",
    "0.20s/手",
    "0.20s/move",
    "0.06–0.30",
)

ITEM_LINE = re.compile(
    r"^- \*\*(.+?)\*\* \(`(\d+)`\) \[([^\]]+)\]:\s*(.*)$"
)

CATEGORY_MAP = {
    "鱼竿": ("fishing_poles", "Fishing Poles", "鱼竿（钓鱼工具）"),
    "采集": ("tools", "Gathering & Life Tools", "采集与生活工具"),
    "木杆": ("wood_components", "Wood Components (Not Rods)", "木杆与合成组件（非鱼竿）"),
    "穿戴": ("equipment", "Equipment & Cosmetics", "穿戴装备与饰品"),
    "宠物蛋": ("eggs_relics", "Eggs & Awakening Relics", "宠物蛋与创世圣物"),
    "配方": ("recipes_keys", "Recipes, Tablets & Keys", "图纸、石板、钥匙与图腾"),
    "种子": ("farming_herbalism", "Seeds, Crops & Compost", "种子、农作物与堆肥"),
    "鱼类": ("fish_potions", "Fish, Food, Potions & Bait", "鱼类、食物、药水与鱼饵"),
    "矿石": ("materials", "Ores, Logs, Souls & Gems", "矿石、原木、灵魂与材料"),
    "表情": ("relics_misc", "Chests, Relics & Emotes", "宝箱、遗物、表情与其他"),
}

EVO2_MAP = {
    "Chaka": "Chakari",
    "Chomp": "Crunch",
    "Drax": "Draxotl",
    "Fipsa": "Fipsa",
    "Wapsa": "Wapsa",
    "Grapsa": "Grapsa",
    "Gaisma": "Gaisma",
    "Tumsa": "Tumsa",
    "Kosma": "Kosma",
    "Gongo": "Tango",
    "Hotpot": "Maocai",
    "Inti": "Inti",
    "Karu": "Karu",
    "Curve Llama": "Curve Llama",
    "Funky Curve Llama": "Funky Curve Llama",
    "Matoka": "Matoka",
    "Niska": "Niska",
    "Rako": "Rakoru",
    "Squill": "Squillani",
    "Taka": "Tonka",
    "Shukti": "Shukti",
    "Trumpy": "Gajara",
    "Yutu": "Yutu",
    "Zoomba": "Zuulu",
    "Inaji": "Inaji",
    "Sacred Inaji": "Sacred Inaji",
    "Moku": "Molko",
}

ACQUISITION_INFO = {
    "Inti": ("rare_nft", "Mythic · Ultra-Scarce NFT", "神话极稀缺（市场极难买到）",
             "2022 Genesis Mythic Radiant attacker (0.75 ETH mint, virtually unlisted on public markets). Explosive base stats with built-in attack/speed traits and buff-stealing AoE; not required for any recommended build.",
             "2022 年 0.75 ETH 创世神话光辉输出，全服极稀缺且公开市场基本买不到（三神集齐仅极少数 OG）；天生高面板与三攻一速词条，本站在推荐阵容中均不强求。"),
    "Yutu": ("rare_nft", "Mythic · Ultra-Scarce NFT", "神话极稀缺（市场极难买到）",
             "2022 Genesis Mythic Astral attacker (virtually unlisted on public markets) combining bouncing stun projectiles with team-wide DoT; not required for any recommended build.",
             "2022 年创世神话星界输出，全服极稀缺且公开市场基本买不到；多目标弹射眩晕与群伤灼烧，本站在推荐阵容中均不强求。"),
    "Karu": ("rare_nft", "Mythic · Ultra-Scarce NFT", "神话极稀缺（市场极难买到）",
             "2022 Genesis Mythic Dark Matter attacker (virtually unlisted on public markets) with 50% damage-to-heal sustain on both single-target and AoE hits; not required for any recommended build.",
             "2022 年创世神话暗物质输出，全服极稀缺且公开市场基本买不到；兼具单体与全体 50% 伤害吸血，本站在推荐阵容中均不强求。"),
    "Sacred Inaji": ("rare_nft", "Mythic · Ultra-Scarce NFT", "神话极稀缺（市场极难买到）",
                     "Ultra-scarce Ronin Mythic Radiant tank (rarely listed; use regular Inaji for practical builds). Taunts, halves/reflects damage, and builds Power Surge stacks for multi-target shield bursts.",
                     "Ronin 极稀缺神话光辉坦克，公开市场极难买到（实战高阶请直接用流通度高的普通 Inaji）；嘲讽半伤反弹并叠加充能，输出与身板顶尖。"),
    "Funky Curve Llama": ("event_nft", "Event / Secondary", "活动限定 / 二级市场",
                          "2023 Curve event limited mount with faster map movement and shorter Shapeshifter cooldown; PvP-oriented.",
                          "2023 Curve 联动活动限定，大世界移速快且变形冷却更短，偏 PvP。"),
    "Niska": ("rare_nft", "Genesis / Rare NFT", "早期蛋 / 存量稀少",
              "Early 0.1 ETH egg (scarce supply; not a routine starter target). Water DPS that shreds enemy DEF and DMG.",
              "2022 年 0.1 ETH 蛋、2025 年开放孵化，市面存量稀少，不作为新人常规推荐；水系降攻降防输出。"),
    "Matoka": ("rare_nft", "Genesis / Rare NFT", "早期蛋 / 存量稀少",
               "Early 0.1 ETH egg (very scarce supply; secondary-market asset). Top Fire DPS with all-offensive skills, stun, and AoE Burn.",
               "顶级火系持续输出与群灼烧，全技能攻击向无空转；但属早期 0.1 ETH 稀缺蛋、市面存量极少，仅适合高预算顶配参考。"),
    "Shukti": ("rare_nft", "Genesis / Rare NFT", "早期蛋 / 存量稀少",
               "Early 0.1 ETH egg (scarce supply; not a routine starter target). Grass DPS with multi-hit lifesteal and AoE DEF reduction.",
               "早期 0.1 ETH 蛋，具备多段吸血与全体降防，市面存量稀少，不作为新人常规推荐。"),
    "Inaji": ("event_nft", "Event / Secondary", "活动限定 / 二级市场",
              "Ronin event Neutral tank; taunts, reflects half of incoming damage, and unleashes high multi-target damage once Power Surge stacks up.",
              "Ronin 铸造坦克，嘲讽减伤反伤并借受击/治疗叠层，满层二技能爆发媲美输出。"),
    "Curve Llama": ("event_nft", "Event / Secondary", "活动限定 / 唯一坐骑",
                    "In-game mount that speeds up open-world travel and quests; Shapeshifter offers strong PvP utility.",
                    "游戏内坐骑，跑图做任务非常实用，且变形技能在 PvP 中很有策略空间。"),
    "Fipsa": ("limited_box", "Mr. Block Chest (666)", "限量盲盒（666）",
              "From the limited 666-supply Mr. Block chest (secondary-market Fire DPS, not a dungeon drop). Multi-hit charges empower Burn + Stun.",
              "出自限量绝版 Mr. Block 盲盒，火狐输出高且带强化眩晕；但非副本常规掉落，勿叫新人干等。"),
    "Wapsa": ("limited_box", "Mr. Block Chest (666)", "限量盲盒（666）",
              "From the limited 666-supply Mr. Block chest. Water striker with multi-hit charge buildup and bouncing Silence.",
              "出自限量绝版 Mr. Block 盲盒，水系弹射并可在充能后沉默。"),
    "Grapsa": ("limited_box", "Mr. Block Chest (666)", "限量盲盒（666）",
               "From the limited 666-supply Mr. Block chest. Grass AoE attacker whose empowered skill strips Stealth (counters Chomp's burrow).",
               "出自限量绝版 Mr. Block 盲盒，草系群攻，充能后可破除敌方隐身。"),
    "Gaisma": ("limited_box", "Mr. Block Chest (666)", "限量盲盒（666）",
               "From the limited 666-supply Mr. Block chest. Radiant striker with bouncing Blind for evasion-heavy fights.",
               "出自限量绝版 Mr. Block 盲盒，光辉弹射并在充能后附加致盲。"),
    "Tumsa": ("limited_box", "Mr. Block Chest (666)", "限量盲盒（666）",
              "From the limited 666-supply Mr. Block chest. Dark Matter AoE attacker that applies 2-turn Wounded when empowered.",
              "出自限量绝版 Mr. Block 盲盒，暗物质群攻并在充能后附加重伤效果。"),
    "Kosma": ("limited_box", "Mr. Block Chest (666)", "限量盲盒（666）",
              "From the limited 666-supply Mr. Block chest. Astral striker combining 2-turn Burn with Curse when empowered.",
              "出自限量绝版 Mr. Block 盲盒，星界单体灼烧并在充能后附加诅咒。"),
    "Chomp": ("standard", "Standard Egg Pool", "常规蛋池（推荐新人）",
              "Top budget Water DPS from the standard pool: bouncing stun, untargetable +50% DMG ambush, and 50% DEF shred.",
              "平民首选水系主 C：一技能弹射眩晕，二技能潜入水下免选并增伤 +50%，获取门槛低。"),
    "Gongo": ("standard", "Standard Egg Pool", "常规蛋池（强力辅助）",
              "High-utility Grass support: team heal/cleanse, enemy buff strip, ATK buff, and stun-counter shield upon evolution.",
              "极强草系辅助：全队驱散/回血/清敌方增益，二阶护盾反制眩晕，高阶本非常实用。"),
    "Taka": ("standard", "Standard Egg Pool", "常规蛋池（推荐新人）",
             "Strong budget Grass DPS: AoE buff strip, enemy damage reduction, and shield-sustained +50% self DMG buff (great in Hollow Trials).",
             "平民强力草系输出：群体清增益 + 护盾常驻 +50% 增伤，在无尽试炼表现极佳。"),
    "Zoomba": ("standard", "Standard Egg Pool", "常规蛋池（副本核心）",
               "Premier 5v5 dungeon healer & cleanser; evolved Zuulu adds 3-turn Burn + Blind. Note: underperforms in 1-Zee auto World Boss fights.",
               "5v5 副本最核心的群体治疗与驱散辅助，进化后附加 3 回合灼烧与致盲（注：单宠自动世界 Boss 战不强）；副本火系进化优先于 Chaka。"),
    "Drax": ("standard", "Standard Egg Pool", "常规蛋池（新手坦克）",
             "Beginner-friendly Grass tank with taunt bubble shield and exploding shield AoE damage.",
             "对新手最友好的草系坦克：嘲讽气泡盾 + 高额护盾引爆伤害，开荒极稳。"),
    "Trumpy": ("standard", "Standard Egg Pool", "常规蛋池（反伤坦克）",
               "Water reflect tank that returns incoming damage and converts stored reflect into burst damage or healing.",
               "水系反伤坦克：吸收并反弹敌方伤害，还能将储存反伤转化为治疗或打击，偏高阶本。"),
    "Squill": ("standard", "Standard Egg Pool", "常规蛋池（单体保人）",
               "Water protector offering decoy/real bubble shields, single-target heals, and heal-to-damage conversion upon evolution.",
               "水系保护型辅助：提供真假泡泡护盾与单奶，二阶可将敌方治疗转为伤害。"),
    "Hotpot": ("standard", "Standard Egg Pool", "常规蛋池（叠盾坦克）",
               "Fire shield-stacking tank that taunts, builds thick shields, and converts shield value into burst damage with lifesteal.",
               "火系叠盾坦克：嘲讽加自盾并可将护盾值转化为高额单体爆发与吸血。"),
    "Chaka": ("standard", "Standard Egg Pool", "常规蛋池（单刷火宠 / 过渡）",
              "Accessible Fire starter needed for The Oath quest. For 5v5 dungeons, prioritize evolving Zoomba / Chomp / Taka first; however, evolved Chakari is actually a great budget main DPS for uncontested solo Mulcher runs (high standard Fire DMG/CRIT, Burn, plus 30% DR/reflect/leech).",
              "The Oath 任务必备常规火宠。5v5 副本开荒建议优先进化 Zoomba / Chomp / Taka；但在无竞争单刷世界 Boss Mulcher 时，进化后的 Chakari 反而非常顺手（常规火宠最高攻暴底子 + 灼烧，二阶减伤/反伤/吸血拉满容错，配 Hotpot 轮换吃 Flatten 很稳）。"),
}

EXTRA_ZEES = [
    {
        "id": "rako",
        "name": "Rako",
        "evo2": "Rakoru",
        "role": "Damage",
        "element": "Dark Matter",
        "acquisition": "quest_trade",
        "acquisition_en": "Main Quest (1x) + Trade",
        "acquisition_zh": "主线赠送 1 只（进化需收 2 只）",
        "lv1": {"hp": 300, "dmg": None, "def": None, "crit": None, "spd": None},
        "lv51": {"hp": 1892, "dmg": None, "def": None, "crit": None, "spd": None},
        "note_en": "Dark Matter striker unlocked through storyline (1 per account; evolving requires 2 extra copies from players). Shadows into AoE burst. Base HP verified (Lv.1=300 / Lv.51=1,892); DMG/DEF/SPD pending.",
        "note_zh": "暗物质输出，主线每人赠送 1 只（进化同样需要凑齐 3 只，另 2 只须向玩家交易获取）。技能兼具单体致盲与潜影转全体爆发（HP 锚点已核实，攻防速待补全）。",
        "abilities": [
            "Hex Shot — Single-target strike that inflicts Blind.",
            "Fade Out — Slips into shadow so the next offensive ability hits all enemies."
        ],
    },
    {
        "id": "moku",
        "name": "Moku",
        "evo2": "Molko",
        "role": "Tank",
        "element": "Grass",
        "acquisition": "world_boss",
        "acquisition_en": "World Boss Mulcher (1.00% Egg)",
        "acquisition_zh": "世界 Boss Mulcher 掉落（1.00%）",
        "lv1": {"hp": 340, "dmg": 50, "def": 47, "crit": 0.15, "spd": 201},
        "lv51": {"hp": 1980, "dmg": 315, "def": 308, "crit": 0.15, "spd": 201},
        "note_en": "Introduced in v1.21.0 as Mulcher's signature drop (1% Egg). Naked Lv.1 (340 HP / 50 DMG / 47 DEF / 15% CRT / 201 SPD) and Lv.51 Molko (1,980 HP / 315 DMG / 308 DEF / 15% CRT / 201 SPD) stats verified in v1.21.2. Evolves into Molko at Coyote using Lv.50 Moku + any 2x Lv.50 Grass Zees (no duplicate Moku Eggs needed) + 150,000 Gold ($VEE). Follower perks: Farming (Moku) + Firemaking (Molko).",
        "note_zh": "1.21.0 随世界 Boss Mulcher 上线的草系坦克（蛋掉率 1.00%），v1.21.2 核实裸装 Lv.1（340 HP / 50 DMG / 47 DEF / 15% CRT / 201 SPD）与进化后 Lv.51 Molko（1,980 HP / 315 DMG / 308 DEF / 15% CRT / 201 SPD）面板。在 Coyote 处可用 Lv.50 Moku + 任意 2 只 Lv.50 草系 Zee（如 Drax / Gongo，无需 3 颗 Moku 蛋）+ 15 万 Gold（$VEE）进化为 Molko；二阶技能 Fall Back 化作落叶堆嘲讽并在下回合前免疫一切伤害，下回合起身攻击敌方全体（代替常规行动）。随从副职业被动为 Farming，进化 Molko 后解锁 Firemaking。",
        "abilities": [
            "Pile On — Taunts for 1 turn and takes 40% less damage.",
            "Fall Back (Molko) — Crumbles into its leaf pile and taunts. Takes no damage until its next turn. On that turn it rises and hits all enemies instead of acting."
        ],
    },
]

# Official 10 Follower Life-Skill Perks (Update 1.18.2 + v1.21.2 localization keys).
# Scaling: grows every 10 Zee levels; extra-yield perks reach 25% at Lv.99, saving perks reach 20% at Lv.99.
FOLLOWER_PERKS: list[dict] = [
    {"key": "Woodcutting", "zh": "伐木", "icon": "🪓", "kind": "yield", "max_pct": 25, "en": "Chance to get an extra log", "desc_zh": "砍树时有概率额外获得一根原木"},
    {"key": "Mining", "zh": "采矿", "icon": "⛏️", "kind": "yield", "max_pct": 25, "en": "Chance to get an extra ore", "desc_zh": "挖矿时有概率额外获得一块矿石"},
    {"key": "Fishing", "zh": "钓鱼", "icon": "🎣", "kind": "yield", "max_pct": 25, "en": "Chance to get an extra fish", "desc_zh": "钓鱼时有概率额外钓获一条鱼"},
    {"key": "Cooking", "zh": "烹饪", "icon": "🍳", "kind": "yield", "max_pct": 25, "en": "Chance to cook two fish at once", "desc_zh": "烹饪时有概率一次烤出两条鱼"},
    {"key": "Soulcrafting", "zh": "制魂", "icon": "🔮", "kind": "yield", "max_pct": 25, "en": "Chance for an Empty Soul to give double Souls", "desc_zh": "制魂时有概率让空虚的灵魂产出双倍灵魂"},
    {"key": "Farming", "zh": "农业", "icon": "🌱", "kind": "save", "max_pct": 20, "en": "Chance to keep your seed after harvesting", "desc_zh": "收获作物时有概率返还种子"},
    {"key": "Herbalism", "zh": "草药学", "icon": "🧪", "kind": "save", "max_pct": 20, "en": "Chance to keep the secondary ingredient when brewing", "desc_zh": "炼药时有概率保留副材料"},
    {"key": "Crafting", "zh": "制作", "icon": "🔨", "kind": "save", "max_pct": 20, "en": "Chance to keep secondary materials", "desc_zh": "制作时有概率保留辅助材料"},
    {"key": "Shamanism", "zh": "萨满教", "icon": "✨", "kind": "save", "max_pct": 20, "en": "Chance for a spell to cost no Souls", "desc_zh": "施放萨满法术时有概率不消耗灵魂"},
    {"key": "Firemaking", "zh": "生火", "icon": "🔥", "kind": "save", "max_pct": 20, "en": "Chance to save a log", "desc_zh": "生火时有概率不消耗原木"},
]

# Official per-Zee Follower Perks (Update 1.18.2 official breakdown + Update 1.21.0 Moku/Molko + Update 1.7.3 mounts).
# mode:
#   - "evo_split": Evo 1 provides evo1[0], Lv.51 Evo 2 unlocks evo2[0] (both active once evolved)
#   - "innate_dual": both perks active natively (evolved Foxes from Lapsa [Crafting], plus Genesis/Ronin non-mounts)
#   - "mount": rideable mount Zee (no life-skill perk; provides mount travel speed instead)
ZEE_FOLLOWER_PERKS: dict[str, dict] = {
    # 11 Standard Evo1 + Evo2 lines
    "taka": {"mode": "evo_split", "evo1": ["Woodcutting"], "evo2": ["Farming"]},
    "drax": {"mode": "evo_split", "evo1": ["Woodcutting"], "evo2": ["Firemaking"]},
    "trumpy": {"mode": "evo_split", "evo1": ["Fishing"], "evo2": ["Woodcutting"]},
    "chomp": {"mode": "evo_split", "evo1": ["Fishing"], "evo2": ["Cooking"]},
    "squill": {"mode": "evo_split", "evo1": ["Fishing"], "evo2": ["Herbalism"]},
    "gongo": {"mode": "evo_split", "evo1": ["Farming"], "evo2": ["Herbalism"]},
    "zoomba": {"mode": "evo_split", "evo1": ["Herbalism"], "evo2": ["Mining"]},
    "chaka": {"mode": "evo_split", "evo1": ["Firemaking"], "evo2": ["Cooking"]},
    "hotpot": {"mode": "evo_split", "evo1": ["Cooking"], "evo2": ["Mining"]},
    "rako": {"mode": "evo_split", "evo1": ["Soulcrafting"], "evo2": ["Shamanism"]},
    "moku": {"mode": "evo_split", "evo1": ["Farming"], "evo2": ["Firemaking"]},
    # 6 Evolved Foxes (unevolved Lapsa carries Crafting alone)
    "fipsa": {"mode": "innate_dual", "evo1": ["Crafting", "Cooking"], "evo2": [], "base_form": "Lapsa"},
    "wapsa": {"mode": "innate_dual", "evo1": ["Crafting", "Fishing"], "evo2": [], "base_form": "Lapsa"},
    "grapsa": {"mode": "innate_dual", "evo1": ["Crafting", "Farming"], "evo2": [], "base_form": "Lapsa"},
    "gaisma": {"mode": "innate_dual", "evo1": ["Crafting", "Herbalism"], "evo2": [], "base_form": "Lapsa"},
    "kosma": {"mode": "innate_dual", "evo1": ["Crafting", "Shamanism"], "evo2": [], "base_form": "Lapsa"},
    "tumsa": {"mode": "innate_dual", "evo1": ["Crafting", "Soulcrafting"], "evo2": [], "base_form": "Lapsa"},
    # 5 High-tier non-mount Zees
    "inaji": {"mode": "innate_dual", "evo1": ["Mining", "Woodcutting"], "evo2": []},
    "sacred-inaji": {"mode": "innate_dual", "evo1": ["Mining", "Woodcutting"], "evo2": []},
    "inti": {"mode": "innate_dual", "evo1": ["Shamanism", "Farming"], "evo2": []},
    "yutu": {"mode": "innate_dual", "evo1": ["Shamanism", "Crafting"], "evo2": []},
    "karu": {"mode": "innate_dual", "evo1": ["Soulcrafting", "Mining"], "evo2": []},
    # 5 Rideable Mount Zees (official 1.18.2 rule: mountable Zees get no life-skill perks)
    "curve-llama": {"mode": "mount", "evo1": [], "evo2": []},
    "funky-curve-llama": {"mode": "mount", "evo1": [], "evo2": []},
    "matoka": {"mode": "mount", "evo1": [], "evo2": []},
    "niska": {"mode": "mount", "evo1": [], "evo2": []},
    "shukti": {"mode": "mount", "evo1": [], "evo2": []},
}

_FOX_MULTI_ATTACK_ZH = (
    "多重灵弹（Multi-attack）— 发射灵弹，最多可连续命中 3 次。进化效果：每次命中叠加 1 层充能，"
    "叠满 3 层时进化技能获得「强化（Empowered）」状态。技能威力：60 · 命中次数概率：1 次 15%、2 次 70%、3 次 15%。"
)

_LLAMA_ABILITIES_ZH = [
    "幻形复制（Shapeshifter）— 变身为选定的敌方 Zee 并持续 1 回合，复制其技能与形态。技能威力：复制目标。",
    "三箱戏法（Monty's Box）— 藏入三个神秘箱子之一，迫使对手竞猜：猜中则自身受伤；猜错则反击伤害对手并缩短「幻形复制」冷却时间。技能威力：74。",
]

_INAJI_ABILITIES_ZH = [
    "超凡嘲讽（Transcendence）— 嘲讽全体敌人，使自身受到的伤害减半并将另一半反弹给攻击者，每次受击叠加 1 层能量涌动（Power Surge）。被动：每次受到治疗时同样获得 1 层能量涌动。",
    "天界回响（Empyrean Echo，CD 2）— 化作天界怒光在敌阵间瞬移打击，基础命中 1 名敌人且每层能量涌动额外多打击 1 个目标；每次命中为自身提供相当于所造成伤害 50% 的护盾。施放后消耗全部能量涌动层数。",
]

# Legacy Evolution 3 (Evo 3) ability drafts present in Zees Chart.xlsx (old whitepaper).
# Not live in-game; Dec 17, 2026 AMA explicitly stated 0% probability of EVO3 in 2027.
ZEE_EVO3_ABILITIES: dict[str, set[str]] = {
    "chomp": {"Chompion's Bite"},
    "gongo": {"Thorny Storm"},
    "taka": {"Baaad Mood"},
    "zoomba": {"Bee Sweet!"},
    "trumpy": {"Take Cover"},
    "squill": {"Rainmaker"},
    "hotpot": {"The Final Pot"},
    "chaka": {"Fly-Bye"},
}

# Full Chinese translations for every Zee's abilities (1:1 aligned with English abilities order and Battle Simulator names).
ZEE_ABILITIES_ZH: dict[str, list[str]] = {
    "chomp": [
        "跃鱼弹晕（Fishy Business）— 向目标发射可弹射的水弹造成伤害并眩晕首个命中目标，随后继续向其他敌人弹射（仅首目标被眩晕）。总弹射次数 = 敌方存活数 - 1。技能威力：95。",
        "潜影利齿（Tricky Tooth · Crunch）— 潜入水下 1 回合（无法被选为目标），并使自身伤害提高 50%，持续 1 回合。",
        "巨口啃咬（Chompion's Bite）— 强力撕咬单体目标造成伤害，并附加减益使其防御力降低 50%，持续 1 回合。",
    ],
    "gongo": [
        "复苏棘刺（Rejuvenating Spines）— 为一名友方 Zee 施加 2 回合持续治疗（HoT），并使其攻击力提高 50%，持续 1 回合。技能威力：0.094。",
        "荆棘风暴（Thorny Storm）— 对全体敌人造成伤害并尝试清除其增益效果；同时治疗全体队友并尝试清除其减益效果。",
        "荆棘反晕盾（Groove Vibe · Tango）— 为一名友方目标施加护盾；任何攻击并伤害该护盾的敌人将被眩晕 1 回合。技能威力：0.11。",
    ],
    "taka": [
        "毁灭之种（Seeds of Destruction）— 对敌方全体造成伤害，并尝试清除敌方增益效果。",
        "坏脾气连击（Baaad Mood）— 连续攻击目标 2 次造成伤害，每次成功命中使目标下次攻击伤害降低 25%。",
        "磐岩护盾（Rock Whisperer · Tonka）— 强化自身获得 +50% 伤害提升并生成吸收伤害的护盾；增伤效果持续至护盾被击破或增益被驱散。",
    ],
    "zoomba": [
        "蜂群疗愈（Bee Positive!）— 为全队回复相当于自身最大生命值 10.7% 的血量，并尝试清除队友身上的减益效果。技能威力：0.107。",
        "甜蜜蜂盾（Bee Sweet!）— 为全队施加吸收伤害的护盾并提供 1 回合防御力提升；若 3 回合内护盾未被击破，则发生爆炸将剩余护盾值转化为全体伤害打向敌方。",
        "蜂蜜盲烧（Bee Gone! · Zuulu）— 向敌方目标投掷蜂蜜使其致盲 3 回合；致盲期间目标每回合初受到灼烧伤害，且普攻与攻击技能有 30% 概率未命中。技能威力：123。",
    ],
    "drax": [
        "自然格挡（Nature's Calling）— 生成气泡格挡盾并嘲讽敌人；气泡被击破后立刻再生成相当于自身最大生命值 10% 的护盾。技能威力：0.1。",
        "硬蛇爆盾（Tough Snake · Draxotl）— 生成相当于自身最大生命值 40% 的护盾吸收来袭伤害；2 回合后护盾引爆，将剩余护盾值均摊造成伤害给敌方全体。",
    ],
    "trumpy": [
        "反噬嘲讽（Reverse Harm）— 嘲讽敌人强制集火自身，并获得 1 回合反伤效果：将所受伤害的 40% 反弹给攻击者，自身仅承受 60% 伤害。",
        "蓄伤反击（Trunk Smooch · Gajara）— 将所有累计反弹的伤害储存下来，可选择释放对单个敌人造成伤害，或治疗一名友方 Zee。技能威力：0.3。",
        "荆棘掩护（Take Cover）— 为全体友方 Zee 施加反伤尖刺增益；攻击带刺友军的敌人会受到 50% 伤害反弹，并附加持续 2 回合的每回合初持续伤害（DoT）。",
    ],
    "squill": [
        "唤雨伪盾（Rainmaker）— 为选定队友生成真气泡盾，同时为其他队友生成假气泡盾；敌方必须攻击真气泡盾才能打破全部护盾。若敌方误击假气泡盾，会对敌方全体造成范围伤害并降低攻击者 1 回合伤害。",
        "弹跳泡泡（Bouncing Bubble）— 为一名友方 Zee 施加气泡盾，抵挡一次攻击并回复相当于 Squill 最大生命值 10% 的血量。技能威力：0.1。",
        "剧毒诅咒（So Toxic! · Squillani）— 打击敌方单体造成伤害并施加 2 回合诅咒，期间目标受到的所有治疗都会转化为伤害。技能威力：115。",
    ],
    "hotpot": [
        "铁锅护嘲（Pot-ector）— 嘲讽敌人集火自身并生成护盾吸收伤害，护盾量为自身最大生命值的 26.5%。技能威力：0.265。",
        "沸锅转盾（Hot Plot · Maocai）— 对敌方全体造成伤害，并为自身生成相当于所造成总伤害一半（50%）的护盾。技能威力：50。",
        "终极一锅（The Final Pot）— 凝聚能量发动强力单体一击，将自身当前护盾值转化为对单个敌人的伤害，并回复所造成伤害的 50% 生命值。",
    ],
    "chaka": [
        "烈焰吐息（Flaming Breath）— 撕咬目标造成即时伤害并点燃目标，使其在接下来的 2 回合内每回合初持续受到灼烧伤害。技能威力：105。",
        "凌空火雨（Fly-Bye）— 跃向空中向敌方全体喷吐火焰造成伤害，并显形所有处于隐身（Stealth）状态的敌人。",
        "焰棘反噬（Burn-e-rang · Chakari）— 召唤烈焰尖刺，使自身受到的伤害降低 30% 并反弹 30% 所受伤害；同时强化下一次攻击，赋予 +50% 伤害与 +50% 吸血（Bloodthirst）。",
    ],
    "moku": [
        "落叶嘲讽（Pile On，CD 2）— 嘲讽敌方 1 回合，且自身受到来自普攻与技能的所有伤害降低 40%。",
        "落叶伏击（Fall Back · Molko，CD 3）— 化作落叶堆并嘲讽敌方，在自身下回合前免疫一切伤害与驱散；下回合自动起身对敌方全体造成固定 70 威力伤害（全游戏唯一可触发 2.0× 暴击的攻击技能，可正常触发吸血），并代替本回合常规行动。",
    ],
    "rako": [
        "咒影致盲（Hex Shot）— 单体暗影打击并使目标陷入致盲（Blind）状态。",
        "潜影群袭（Fade Out · Rakoru）— 潜入暗影之中，使下一次攻击技能变为命中敌方全体。",
    ],
    "fipsa": [
        _FOX_MULTI_ATTACK_ZH,
        "炙烤炎球（Roasted）— 向敌方 Zee 发射火球并施加 2 回合灼烧（Burn）。强化效果：伤害 +20% 且眩晕目标 1 回合。技能威力：89。",
    ],
    "wapsa": [
        _FOX_MULTI_ATTACK_ZH,
        "水弹沉寂（Bounce Back）— 发射可在敌方 Zee 之间随机弹射的水弹。强化效果：伤害 +20% 且沉默目标 1 回合。技能威力：55。",
    ],
    "grapsa": [
        _FOX_MULTI_ATTACK_ZH,
        "缠根显形（Roots Global）— 发射多道草系弹幕打击敌方全体。强化效果：伤害 +20% 并清除目标隐身（Stealth）。技能威力：62。",
    ],
    "gaisma": [
        _FOX_MULTI_ATTACK_ZH,
        "闪光弹射（Flash Bang）— 发射在敌人之间弹射的光球。强化效果：伤害 +20% 并施加致盲（Blind）。技能威力：45。",
    ],
    "tumsa": [
        _FOX_MULTI_ATTACK_ZH,
        "暗夜熄灯（Lights Out）— 发射多道暗影弹幕打击敌方全体。强化效果：伤害 +20% 并施加 2 回合重伤（Wounded）。技能威力：48。",
    ],
    "kosma": [
        _FOX_MULTI_ATTACK_ZH,
        "星陨诅咒（Comet）— 发射星界陨弹并施加 2 回合灼烧（Burn）。强化效果：伤害 +20% 并施加 2 回合诅咒（Curse）。技能威力：89。",
    ],
    "curve-llama": list(_LLAMA_ABILITIES_ZH),
    "funky-curve-llama": list(_LLAMA_ABILITIES_ZH),
    "inaji": list(_INAJI_ABILITIES_ZH),
    "sacred-inaji": list(_INAJI_ABILITIES_ZH),
    "niska": [
        "连蛋破防（Egg-cite）— 向单个敌方 Zee 连续滚出 1–3 颗蛋造成伤害，每次命中降低目标 20% 防御力；后续每次撞击伤害递减 15%。技能威力：67。",
        "怒潮削攻（Deluge-ional）— 召唤猛烈洪流打击敌方全体，并使敌方伤害降低 20%，持续 1 回合。技能威力：55。",
    ],
    "matoka": [
        "怒火冲撞（Seeing Red）— 暴怒冲向单个敌方 Zee 造成伤害并使其眩晕 1 回合。技能威力：110。",
        "烈焰流星（Rain Fire）— 召唤流星雨打击敌方全体，并施加 2 回合灼烧（Burn）。技能威力：58。",
    ],
    "shukti": [
        "林间连吮（Forest's Kiss）— 吐舌打击敌方造成伤害，并回复相当于所造成伤害 50% 的生命值；最多连续命中 3 次（命中 2 次概率 70%，1 次与 3 次各 15%）。技能威力：68。",
        "灵蛙群破（Amphibian Assault）— 召唤森林之灵攻击敌方全体，降低全体敌人 20% 防御力。技能威力：55。",
    ],
    "inti": [
        "光辉惩击（Smite）— 以光辉能量重击目标造成伤害并窃取其增益效果（无法窃取隐身）。技能威力：144。",
        "太初清场（The Beginning）— 将战场拉回太初状态，对敌方全体造成伤害并清除其全部增益效果。技能威力：69。",
    ],
    "yutu": [
        "北辰弹星（North Star）— 发射一颗在敌方之间随机弹射的星辰造成伤害，首个被击中的敌人会被眩晕。总弹射次数 = 敌方存活数 - 1，每次后续弹射伤害递减 15%。技能威力：65。",
        "星界风暴（Cosmic Tempest）— 将战场拖入星界平面，召唤风暴打击敌方全体并施加 2 回合持续伤害（DoT）。技能威力：52。",
    ],
    "karu": [
        "虚空吞噬（Devour）— 从异次元召唤传送门打击单个敌人，并回复相当于所造成伤害 50% 的生命值。技能威力：95。",
        "终焉吸魂（The End）— 将战场拖入终焉虚空，对敌方全体造成伤害，并回复相当于所造成总伤害 50% 的生命值。技能威力：43。",
    ],
}

# Exact Trait Power-Up scaling table (Lv.0..20) matching live Zeeverse attribute power-ups.
# HP/DMG/DEF: 0.5%/lv (1-8), +0.75%/lv (9-12), +1%/lv (13-16), +2%/lv (17-19), 20% at Lv.20
# CRIT (relative scale on base CRIT): round4(pct * 2.5) -> Lv.10=13.75%, Lv.20=50.0%
# SPD (flat): +1/lv (1-8), +2/lv (9-12), +2.5/lv rounded (13-16), +3/lv (17-20) -> Lv.20=+38
TRAIT_POWER_UP_CURVE = {
    "max_level": 20,
    "pct": [
        0.0, 0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.035, 0.04,
        0.0475, 0.055, 0.0625, 0.07,
        0.08, 0.09, 0.1, 0.11,
        0.13, 0.15, 0.17, 0.2,
    ],
    "crt": [
        0.0, 0.0125, 0.025, 0.0375, 0.05, 0.0625, 0.075, 0.0875, 0.1,
        0.1188, 0.1375, 0.1563, 0.175,
        0.2, 0.225, 0.25, 0.275,
        0.325, 0.375, 0.425, 0.5,
    ],
    "spd": [
        0, 1, 2, 3, 4, 5, 6, 7, 8,
        10, 12, 14, 16,
        18, 21, 24, 26,
        29, 32, 35, 38,
    ],
}


def _read_xlsx_rows(path: Path) -> list[list[str]]:
    with zipfile.ZipFile(path) as zf:
        shared: list[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in root:
                shared.append("".join(si.itertext()))
        sheet = ET.fromstring(zf.read("xl/worksheets/sheet1.xml"))
        ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
        rows: list[list[str]] = []
        for row in sheet.findall(".//m:sheetData/m:row", ns):
            vals: list[str] = []
            for cell in row.findall("m:c", ns):
                cell_type = cell.attrib.get("t")
                val_node = cell.find("m:v", ns)
                if val_node is None or val_node.text is None:
                    vals.append("")
                elif cell_type == "s":
                    idx = int(val_node.text)
                    vals.append(shared[idx] if 0 <= idx < len(shared) else "")
                else:
                    vals.append(val_node.text)
            if any(v.strip() for v in vals):
                rows.append(vals)
        return rows


def _num(val: str) -> float | None:
    try:
        v = float(val.strip())
        return int(v) if v.is_integer() else round(v, 3)
    except (ValueError, AttributeError):
        return None


def _norm_element(raw: str) -> str:
    clean = raw.strip().lower()
    mapping = {
        "radient": "Radiant",
        "radiant": "Radiant",
        "fire": "Fire",
        "water": "Water",
        "grass": "Grass",
        "dark matter": "Dark Matter",
        "dark_matter": "Dark Matter",
        "astral": "Astral",
        "neutral": "Neutral",
    }
    return mapping.get(clean, raw.strip())


def export_zees(source_root: Path) -> dict:
    xlsx = source_root / "data" / "reference" / "Zees Chart.xlsx"
    rows = _read_xlsx_rows(xlsx)
    zees: list[dict] = []
    current_tier = ""
    for row in rows[2:]:
        if row and row[0].strip().upper().startswith("T") and len(row[0].strip()) <= 3:
            current_tier = row[0].strip().upper()
            cells = row[1:]
        else:
            cells = row
        if len(cells) < 10:
            continue
        name = cells[0].strip()
        if not name or name.lower() in ("hp", "zee name"):
            continue
        role = cells[1].strip()
        elem = _norm_element(cells[2])
        lv1 = {
            "hp": _num(cells[3]),
            "dmg": _num(cells[4]),
            "def": _num(cells[5]),
            "crit": _num(cells[6]),
            "spd": _num(cells[7]),
        }
        lv51 = {
            "hp": _num(cells[8]),
            "dmg": _num(cells[9]),
            "def": _num(cells[10]) if len(cells) > 10 else None,
            "crit": _num(cells[11]) if len(cells) > 11 else None,
            "spd": _num(cells[12]) if len(cells) > 12 else None,
        }
        # Squill & Hotpot have HP1=300 and real battle-verified Lv.51=1892 (Zees Chart.xlsx had a digit-swap typo 1982).
        if name in ("Squill", "Hotpot") and lv51["hp"] == 1982:
            lv51["hp"] = 1892
        review_en = cells[14].strip().replace("\n", " ") if len(cells) > 14 else ""
        abilities = [
            re.sub(r"\s+", " ", c.replace("\u00a0", " ")).strip()
            for c in cells[15:18]
            if c.strip() and c.strip() != "-" and "to be finalised" not in c.lower()
        ]
        if name == "Drax":
            abilities = [
                a.replace(
                    "creates a shield for 50% of current health",
                    "creates a shield for 40% of max HP",
                )
                for a in abilities
            ]
        acq_code, acq_en, acq_zh, note_en_curated, note_zh = ACQUISITION_INFO.get(
            name, ("standard", "In-Game", "游戏内获取", review_en, review_en)
        )
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
        zees.append(
            {
                "id": slug,
                "name": name,
                "evo2": EVO2_MAP.get(name, name),
                "role": role,
                "element": elem,
                "acquisition": acq_code,
                "acquisition_en": acq_en,
                "acquisition_zh": acq_zh,
                "lv1": lv1,
                "lv51": lv51,
                "note_en": note_en_curated or acq_en,
                "note_zh": note_zh,
                "abilities": abilities,
            }
        )
    zees.extend(EXTRA_ZEES)
    for z in zees:
        z["follower_perks"] = dict(ZEE_FOLLOWER_PERKS[z["id"]])
        z["abilities_zh"] = list(ZEE_ABILITIES_ZH[z["id"]])
        if len(z["abilities_zh"]) != len(z["abilities"]):
            raise ValueError(f"abilities_zh length mismatch for {z['id']}: {len(z['abilities_zh'])} vs {len(z['abilities'])}")
        evo3_names = ZEE_EVO3_ABILITIES.get(z["id"], set())
        if evo3_names:
            evo3_indices = [
                idx for idx, raw in enumerate(z["abilities"])
                if re.split(r"\s+[-–—]\s+", raw, maxsplit=1)[0].strip() in evo3_names
            ]
            if len(evo3_indices) != len(evo3_names):
                raise ValueError(
                    f"evo3_ability_indices mismatch for {z['id']}: matched {evo3_indices} for {sorted(evo3_names)}"
                )
            z["evo3_ability_indices"] = evo3_indices
    # Accessible-first display order: Standard Egg Pool -> World Boss / Main Quest ->
    # Limited Foxes -> Event/Mount/Inaji -> Genesis/Mythic Rare NFTs (avoids putting
    # high-base Genesis NFTs like Inti/Sacred Inaji on the first screen at Lv.1).
    acq_rank = {
        "standard": 0,
        "world_boss": 1,
        "quest_trade": 2,
        "limited_box": 3,
        "event_nft": 4,
        "rare_nft": 5,
    }
    id_order = {
        "chomp": 0, "gongo": 1, "taka": 2, "zoomba": 3, "drax": 4,
        "trumpy": 5, "squill": 6, "hotpot": 7, "chaka": 8,
        "moku": 9, "rako": 10,
        "fipsa": 11, "wapsa": 12, "grapsa": 13, "gaisma": 14, "tumsa": 15, "kosma": 16,
        "curve-llama": 17, "funky-curve-llama": 18, "inaji": 19,
        "niska": 20, "matoka": 21, "shukti": 22, "sacred-inaji": 23, "inti": 24, "yutu": 25, "karu": 26,
    }
    zees.sort(key=lambda z: (acq_rank.get(z["acquisition"], 9), id_order.get(z["id"], 99), z["name"]))
    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-28",
        "count": len(zees),
        "stat_curve": {
            "brackets": [[20, 20], [40, 30], [60, 40], [80, 50], [99, 60]],
            "ref_hp1": 300,
            "dmg_def_ratio": 6,
            "evo2_level": 51,
            "evo2_mult": 1.1,
        },
        "trait_power_up": TRAIT_POWER_UP_CURVE,
        "follower_perks": FOLLOWER_PERKS,
        "follower_perk_rules": {
            "step_levels": 10,
            "yield_max_pct": 25,
            "save_max_pct": 20,
            "lapsa_base_perk": "Crafting",
            "source_patch": "1.18.2 / 1.21.0",
        },
        "localization_notes": [
            {
                "zee": "Squill (Bouncing Bubble)",
                "en": "Heals for 10% of max HP.",
                "zh": "治疗量为 10% 最大生命值。",
            },
            {
                "zee": "Squillani (So Toxic!)",
                "en": "Healing-to-damage debuff lasts 2 turns.",
                "zh": "治疗转伤害减益持续 2 回合。",
            },
            {
                "zee": "Draxotl (Tough Snake)",
                "en": "Shield value is 40% of max HP.",
                "zh": "护盾值为 40% 最大生命值。",
            },
        ],
        "species": zees,
    }


ITEM_DESC_OVERRIDES = {
    "100430000": "While equipped, defeating any Wild Zee of any level always drops 1 Empty Soul.",
    "103020000": "A soul with no attunement. Defeating any Wild Zee while wearing Mask of Roots always drops 1.",
    "101810005": "Very rare drop from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss). Frost Trees are not yet available to chop in the open world.",
    "101810006": "Very rare drop from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss). Coral Trees are not yet available to chop in the open world.",
    "135110008": "Only drops from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss).",
    "135110009": "Only drops from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss).",
    "135110010": "Only drops from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss).",
    "135200003": "Only drops from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss).",
    "135200004": "Only drops from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss).",
    "135200005": "Only drops from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss).",
}

# Rebalanced v1.21.0+ items whose descriptions in items.json are derived directly from
# export_gear() (single source of truth) so catalog search and NPC KB never serve stale pre-1.21.0 rules.
# True = keep original Stats: prefix (only Special changed); False = gear effect already includes full live stats.
_REBALANCED_KEY_ITEM_KEEP_STATS: dict[str, bool] = {
    "100220042": True,   # The Mace of Souls
    "100220041": False,  # The Shield of Souls (stats reworked)
    "100740004": False,  # Blossoming Wand of Huli Jing (Fox Staff)
    "100620000": False,  # Nina Wach'a (0 base stats)
    "100730004": True,   # Judicator's Staff
    "100220040": True,   # The Staff of Treasure
    "100420029": False,  # The Claw (stats reworked)
    "100220062": True,   # Sasquatch Mask
}

_REBALANCED_SET_KEEP_STATS: dict[str, bool] = {
    "Uwatsi Set": False,     # Piece stats reworked (+30% DEF, -10 SPD, ATK penalty removed)
    "Soulkeeper Set": True,  # Piece stats intact; lethal save & cooldown reset changed
    "Foxblossom Set": True,  # Piece stats intact; dodge set bonus reworked
    "Mainframe Set": True,   # Piece stats intact; Overload damage halved
}


_STAT_TOKEN_RE = re.compile(
    r"^(HP|ATK|DMG|DEF|SPD|Crit Chance)\s*([+-]\d+(?:\.\d+)?)(%?)$", re.I
)

_STAT_CANON_MAP = {
    "hp": "hp",
    "atk": "dmg",
    "dmg": "dmg",
    "def": "def",
    "spd": "spd",
    "crit chance": "crit",
}

_STAT_ORDER = {"hp": 0, "dmg": 1, "def": 2, "spd": 3, "crit": 4}

# Live rarity overrides where official metadata API still carries legacy placeholder tags.
_LIVE_ITEM_RARITY_OVERRIDES: dict[str, str] = {
    # Ring of Fortune: May 28 / Jul 16 / Sep 24 / Nov 5 / Nov 19, 2026 AMAs and Nov 6 official summary
    # all confirm it is the only Legendary ring.
    "103010008": "Legendary",
}

_LIVE_ITEM_TYPE_OVERRIDES: dict[str, str] = {
    "103010008": "Equipment",
}

_LIVE_ITEM_NAME_OVERRIDES: dict[str, str] = {
    "103070002": "Bronze Bottoms",
    "103070013": "Steel Mace",
}

# Equipment known to carry in-game combat stats not yet recorded in this repo (empty: all Bronze/Iron/Steel & Gold jewelry verified 2027-01-01).
_STATS_PENDING_IDS: frozenset[str] = frozenset()

# Structured AMA-disclosed item drop rates (single source of truth for item detail pages & audits).
# status: "active" (live drop table), "ama_target" (target odds cited in AMA), "ended_event" (historical limited-supply event).
def _mulcher_drop_row(rate_zh: str, rate_en: str, note_zh: str = "", note_en: str = "") -> list[dict]:
    return [
        {
            "source_zh": "世界 Boss Mulcher 掉落箱（伤害第一名独享）",
            "source_en": "World Boss Mulcher Loot Chest (Top Damage)",
            "rate_zh": rate_zh,
            "rate_en": rate_en,
            "status": "active",
            "ama_date": "2026-12-17",
            "ama_href": "../2026-12-17.html",
            **({"note_zh": note_zh, "note_en": note_en} if (note_zh or note_en) else {}),
        }
    ]


_AMA_ITEM_DROP_RATES: dict[str, list[dict]] = {
    "103010008": [
        {
            "source_zh": "藏宝图挖宝宝箱（主线首箱固定金戒，不含此戒）",
            "source_en": "Treasure Map Dig Chest (excl. fixed 1st story chest)",
            "rate_zh": "~1 / 5,000（0.02%）",
            "rate_en": "~1 in 5,000 (0.02%)",
            "status": "ama_target",
            "ama_date": "2026-09-24",
            "ama_href": "../2026-09-24.html",
            "note_zh": "2026-05-28、07-16、09-24 三期 AMA 均提及约 1/5,000 目标掉率（单局总概率还取决于藏宝图掉率，且 05-28 曾说明上线后仍可能微调）。截至 2026-12-18 社区暂未见实测掉落反馈。",
            "note_en": "Target odds cited across the May 28, Jul 16 & Sep 24, 2026 AMAs (actual per-run odds also depend on map drop rate; May 28 noted rates could change). No confirmed community drop as of Dec 18, 2026.",
        }
    ],
    # Full 12-item Mulcher drop table (sums to 100.00%, posted in Discord chat during 2026-12-17 AMA).
    "101710027": _mulcher_drop_row("17.98%（×3–5）", "17.98% (×3–5)"),
    "101710031": _mulcher_drop_row(
        "17.98%（×3–5）",
        "17.98% (×3–5)",
        "与 #101710027 为官方目录同名条目，Mulcher 掉落表合计 100%。",
        "Same official name as #101710027 in the item catalog; Mulcher table sums to 100%.",
    ),
    "101710028": _mulcher_drop_row("17.97%（×3–5）", "17.97% (×3–5)"),
    "101710002": _mulcher_drop_row("11.20%（×1–2）", "11.20% (×1–2)"),
    "101710007": _mulcher_drop_row("11.20%", "11.20%"),
    "101710033": _mulcher_drop_row(
        "11.20%",
        "11.20%",
        "与 #101710007 为官方目录同名条目，Mulcher 掉落表合计 100%。",
        "Same official name as #101710007 in the item catalog; Mulcher table sums to 100%.",
    ),
    "101710008": _mulcher_drop_row("11.20%", "11.20%"),
    "101710009": _mulcher_drop_row("11.20%", "11.20%"),
    "101710011": _mulcher_drop_row("8.75%", "8.75%"),
    "101710029": _mulcher_drop_row("6.12%", "6.12%"),
    "101710010": _mulcher_drop_row("1.75%", "1.75%"),
    "101120010": _mulcher_drop_row(
        "1.00%",
        "1.00%",
        "可孵化草系坦克 Moku（Lv.50 可用任意 2 只 Lv.50 草系 Zee 进化为 Molko）。",
        "Hatches Grass tank Moku (evolves into Molko at Lv.50 using any 2 Lv.50 Grass Zees).",
    ),
    "101710030": _mulcher_drop_row("0.88%", "0.88%"),
    "101710036": _mulcher_drop_row(
        "0.75%",
        "0.75%",
        "可用于提前召唤世界 Boss Mulcher。",
        "Used to summon World Boss Mulcher ahead of respawn.",
    ),
    # 2026 Halloween limited-supply event (referenced in 2026-10-22 AMA, citing Oct 21 announcement).
    "100750004": [
        {
            "source_zh": "2026 万圣节活动 · 野外 Zee（限量 50 把）",
            "source_en": "Halloween 2026 · Wild Zees (50 total supply)",
            "rate_zh": "0.03%（传奇池）",
            "rate_en": "0.03% (Legendary pool)",
            "status": "ended_event",
            "ama_date": "2026-10-22",
            "ama_href": "../2026-10-22.html",
            "note_zh": "仅在活动库存耗尽前有效；伐木性能等同秘银斧（Mithril Axe）。",
            "note_en": "Active only while limited supply lasted; matches Mithril Axe for logging.",
        },
        {
            "source_zh": "2026 万圣节活动 · 幽灵马车（首到必得 1 件，2h 刷新）",
            "source_en": "Halloween 2026 · Event Carriage (1 guaranteed, 2h respawn)",
            "rate_zh": "10%（传奇池）",
            "rate_en": "10% (Legendary pool)",
            "status": "ended_event",
            "ama_date": "2026-10-22",
            "ama_href": "../2026-10-22.html",
            "note_zh": "活动库存售罄/掉完后不再产出，现仅限二级市场流通。",
            "note_en": "No longer drops once event supply ran out; secondary market only.",
        },
    ],
    **{
        mid: [
            {
                "source_zh": "2026 万圣节活动 · 野外 Zee（每部位限量 150 件）",
                "source_en": "Halloween 2026 · Wild Zees (150 each)",
                "rate_zh": "0.09%（史诗池）",
                "rate_en": "0.09% (Epic pool)",
                "status": "ended_event",
                "ama_date": "2026-10-22",
                "ama_href": "../2026-10-22.html",
                "note_zh": "仅在活动库存耗尽前有效；1.18.0 起穿戴 2 件即可免灵魂传送 Giant Candle。",
                "note_en": "Active only while limited supply lasted; v1.18.0 lowered Giant Candle Teleport to 2 pieces.",
            },
            {
                "source_zh": "2026 万圣节活动 · 幽灵马车（首到必得 1 件，2h 刷新）",
                "source_en": "Halloween 2026 · Event Carriage (1 guaranteed, 2h respawn)",
                "rate_zh": "90%（史诗池）",
                "rate_en": "90% (Epic pool)",
                "status": "ended_event",
                "ama_date": "2026-10-22",
                "ama_href": "../2026-10-22.html",
                "note_zh": "活动库存掉完后不再产出，现仅限二级市场流通。",
                "note_en": "No longer drops once event supply ran out; secondary market only.",
            },
        ]
        for mid in ("100750001", "100750002", "100750003")
    },
}

_MULCHER_SHARED_SOURCES: dict[str, tuple[str, str, str, str, str]] = {
    "101710027": ("种植 / 地牢掉落 / Mulcher 17.98%", "Farming / Dungeon / Mulcher 17.98%", "通过 Farming 农田种植收获、商店购买，或从 Dungeon of Eternal Sand 60F（实测 ×1–3）、世界 Boss Mulcher（17.98%，×3–5）及 GEX 市场获取；官方 Sirel 每日礼物奖池亦含种子。", "Harvested via Farming, bought at shops/GEX, or dropped by Dungeon of Eternal Sand 60F (observed ×1–3) and World Boss Mulcher (17.98%, ×3–5). Sirel's Daily Gifts pool also includes Seeds.", "17.98%"),
    "101710031": ("种植 / Mulcher 17.98%", "Farming / Mulcher 17.98%", "官方目录中与 #101710027 同名的 Sunflare Seed 条目；可通过 Farming、商店或世界 Boss Mulcher（17.98%，×3–5）获取。", "Catalog entry sharing the name Sunflare Seed with #101710027; obtained via Farming, shops, or World Boss Mulcher (17.98%, ×3–5).", "17.98%"),
    "101710028": ("种植 / 地牢掉落 / Mulcher 17.97%", "Farming / Dungeon / Mulcher 17.97%", "通过 Farming 农田种植收获、商店购买，或从 5v5 暗影地牢（Stronghold of Umbra，实测 ×2–6，Boss 与普通层均有）、Dungeon of Eternal Sand 60F（×1）、世界 Boss Mulcher（17.97%，×3–5）及 GEX 市场获取；官方 Sirel 每日礼物奖池亦含种子。", "Harvested via Farming, bought at shops/GEX, or dropped by 5v5 Stronghold of Umbra (observed ×2–6, Boss & normal floors), Dungeon of Eternal Sand 60F (×1), and World Boss Mulcher (17.97%, ×3–5). Sirel's Daily Gifts pool also includes Seeds.", "17.97%"),
    "101710029": ("种植 / 暗影掉落 / Mulcher 6.12%", "Farming / Umbra / Mulcher 6.12%", "通过 Farming 农田种植收获，或从 5v5 暗影地牢（Stronghold of Umbra，实测 ×2–6，Boss 与普通层均有）、世界 Boss Mulcher（6.12%）及 GEX 市场获取；官方 Sirel 每日礼物奖池亦含种子。", "Harvested via Farming, dropped by 5v5 Stronghold of Umbra (observed ×2–6, Boss & normal floors) or World Boss Mulcher (6.12%), or traded on GEX. Sirel's Daily Gifts pool also includes Seeds.", "6.12%"),
    "101710030": ("种植 / Mulcher 0.88%", "Farming / Mulcher 0.88%", "通过 Farming 农田种植收获，或击败世界 Boss Mulcher（0.88%）及 GEX 市场获取；官方 Sirel 每日礼物奖池亦含种子。", "Harvested via Farming, dropped by World Boss Mulcher (0.88%), or traded on GEX. Sirel's Daily Gifts pool also includes Seeds.", "0.88%"),
    "101710002": ("炼制 / Mulcher 11.20%", "Herbalism / Mulcher 11.20%", "将空瓶拖至任意水域装水制作，或击败世界 Boss Mulcher（11.20%，×1–2）及 GEX 市场获取。", "Filled from Empty Vial at any water source, dropped by World Boss Mulcher (11.20%, ×1–2), or bought on GEX.", "11.20%"),
    "101710009": ("暗影 Boss 层 / Mulcher 11.20%", "Umbra Boss / Mulcher 11.20%", "实测可从 5v5 暗影地牢（Stronghold of Umbra）Boss 层（18–30F 中 21/24/27F 常见 ×1–4，仅 Boss 层掉落）、世界 Boss Mulcher（11.20%）或 GEX 市场获取。", "Confirmed dropping from 5v5 Stronghold of Umbra Boss floors (×1–4 on 21/24/27F, Boss floors only), World Boss Mulcher (11.20%), or GEX.", "11.20%"),
    "101710007": ("野外 / 副本 / Mulcher 11.20%", "Wild / Dungeon / Mulcher 11.20%", "击败野外 Zee、通关副本，或击败世界 Boss Mulcher（11.20%）概率掉落，多用于草药学炼药副料或任务提交。", "Dropped by wild Zees, dungeons, or World Boss Mulcher (11.20%); used in Herbalism brewing and quests.", "11.20%"),
    "101710033": ("野外 / 副本 / Mulcher 11.20%", "Wild / Dungeon / Mulcher 11.20%", "官方目录中与 #101710007 同名的 Stray Teeth 条目；可通过野外 Zee、副本或世界 Boss Mulcher（11.20%）掉落。", "Catalog entry sharing the name Stray Teeth with #101710007; dropped by wild Zees, dungeons, or World Boss Mulcher (11.20%).", "11.20%"),
    "101710008": ("野外 / 副本 / Mulcher 11.20%", "Wild / Dungeon / Mulcher 11.20%", "击败野外 Zee、通关副本，或击败世界 Boss Mulcher（11.20%）概率掉落，用于炼制防御药水等副料。", "Dropped by wild Zees, dungeons, or World Boss Mulcher (11.20%); used in Herbalism brewing.", "11.20%"),
    "101710010": ("野外 / 副本 / Mulcher 1.75%", "Wild / Dungeon / Mulcher 1.75%", "击败野外 Zee、通关副本，或击败世界 Boss Mulcher（1.75%）概率掉落，用于炼制力量药水等高阶副料。", "Dropped by wild Zees, dungeons, or World Boss Mulcher (1.75%); used in Potion of Power brewing.", "1.75%"),
    "101710011": ("野外 / 暗影 Boss 层 / Mulcher 8.75%", "Wild / Umbra Boss / Mulcher 8.75%", "击败野外 Zee、通关 5v5 暗影地牢（Stronghold of Umbra）Boss 层（18/21/24/27F 常见 ×1–3，仅 Boss 层掉落），或击败世界 Boss Mulcher（8.75%）概率掉落，多用于草药学炼药副料。", "Dropped by wild Zees, 5v5 Stronghold of Umbra Boss floors (×1–3 on 18/21/24/27F, Boss floors only), or World Boss Mulcher (8.75%); used in Herbalism brewing.", "8.75%"),
}

# Live v1.21.2 verified stat overrides where in-game metadata tooltip lags behind or omits live values.
_LIVE_ITEM_STATS_OVERRIDES: dict[str, list[dict]] = {
    # Uwatsi Set (v1.21.0 rework: +24 DEF, +30% DEF, -10 SPD; ATK penalty removed)
    "100220025": [{"stat": "def", "unit": "flat", "value": 24}, {"stat": "def", "unit": "pct", "value": 30}, {"stat": "spd", "unit": "flat", "value": -10}],
    "100220026": [{"stat": "def", "unit": "flat", "value": 24}, {"stat": "def", "unit": "pct", "value": 30}, {"stat": "spd", "unit": "flat", "value": -10}],
    "100220027": [{"stat": "def", "unit": "flat", "value": 24}, {"stat": "def", "unit": "pct", "value": 30}, {"stat": "spd", "unit": "flat", "value": -10}],
    # Mainframe Set (live values: +24 DMG/-5% DMG, +24 DEF/-5% DEF, +8 SPD)
    "100120008": [{"stat": "dmg", "unit": "flat", "value": 24}, {"stat": "dmg", "unit": "pct", "value": -5}],
    "100120009": [{"stat": "def", "unit": "flat", "value": 24}, {"stat": "def", "unit": "pct", "value": -5}],
    "100120006": [{"stat": "spd", "unit": "flat", "value": 8}],
    # The Shield of Souls (v1.21.0 rework: +100 HP, +5% HP, +16 DMG, +5% DMG; DEF removed)
    "100220041": [{"stat": "hp", "unit": "flat", "value": 100}, {"stat": "hp", "unit": "pct", "value": 5}, {"stat": "dmg", "unit": "flat", "value": 16}, {"stat": "dmg", "unit": "pct", "value": 5}],
    # The Claw (v1.21.0 rework: +4% HP, +4% DMG, +4% DEF, +4 SPD; Crit removed)
    "100420029": [{"stat": "hp", "unit": "pct", "value": 4}, {"stat": "dmg", "unit": "pct", "value": 4}, {"stat": "def", "unit": "pct", "value": 4}, {"stat": "spd", "unit": "flat", "value": 4}],
    # Blossoming Wand of Huli Jing (Fox Staff)
    "100740004": [{"stat": "hp", "unit": "flat", "value": 100}, {"stat": "hp", "unit": "pct", "value": 5}, {"stat": "dmg", "unit": "flat", "value": 16}, {"stat": "dmg", "unit": "pct", "value": 5}],
    # Nina Wach'a (0 base stats)
    "100620000": [],
    # Decorated Bone, Gold Ring, Gold Necklace, Twisted Gold Ring, Spiral Gold Necklace
    "100730006": [{"stat": "hp", "unit": "flat", "value": 100}, {"stat": "spd", "unit": "flat", "value": 8}],
    "103010006": [{"stat": "dmg", "unit": "flat", "value": 8}],
    "103010007": [{"stat": "hp", "unit": "flat", "value": 50}],
    "103010009": [{"stat": "dmg", "unit": "flat", "value": 16}],
    "103010010": [{"stat": "hp", "unit": "flat", "value": 100}],
    # Bronze / Iron / Steel forged gear (verified from live in-game item cards, 2027-01-01)
    "103070000": [{"stat": "hp", "unit": "flat", "value": 25}],
    "103070001": [{"stat": "hp", "unit": "flat", "value": 25}, {"stat": "def", "unit": "flat", "value": 4}],
    "103070002": [{"stat": "hp", "unit": "flat", "value": 25}],
    "103070003": [{"stat": "hp", "unit": "flat", "value": 50}],
    "103070004": [{"stat": "hp", "unit": "flat", "value": 50}, {"stat": "def", "unit": "flat", "value": 8}],
    "103070005": [{"stat": "hp", "unit": "flat", "value": 50}],
    "103070006": [{"stat": "hp", "unit": "flat", "value": 75}],
    "103070007": [{"stat": "hp", "unit": "flat", "value": 75}, {"stat": "def", "unit": "flat", "value": 12}],
    "103070008": [{"stat": "hp", "unit": "flat", "value": 75}],
    "103070009": [{"stat": "dmg", "unit": "flat", "value": 8}],
    "103070010": [{"stat": "dmg", "unit": "flat", "value": 4}],
    "103070011": [{"stat": "dmg", "unit": "flat", "value": 16}],
    "103070012": [{"stat": "dmg", "unit": "flat", "value": 8}],
    "103070013": [{"stat": "dmg", "unit": "flat", "value": 24}],
    "103070014": [{"stat": "dmg", "unit": "flat", "value": 16}],
}

# Bilingual piece-level special / legendary effects (shown at the bottom of cards & detail pages).
_ITEM_SPECIAL_EFFECTS: dict[str, tuple[str, str]] = {
    "100220042": (
        "+60% DMG against targets below 50% HP (Burn ticks also benefit; enemy healing reduction removed in v1.21.0).",
        "对生命值低于 50% 的目标伤害 +60%（灼烧同样受益；1.21.0 已移除减疗）。单目标世界 Boss 竞速最优主手。",
    ),
    "100220041": (
        "Attacks cannot be naturally dodged (Blind and Stealth still apply).",
        "普攻必中，消除敌方自然闪避（致盲与隐身仍照常生效）。长线 PvE 与世界 Boss 稳压副手。",
    ),
    "100740004": (
        "Basic attacks have a 10% chance to deal a +20% bonus hit and bounce (~22% DMG) to another living enemy.",
        "普攻有 10% 概率对主目标追加 20% 伤害，并在多目标存活时弹射至另一名敌人造成约 22% 伤害。",
    ),
    "100620000": (
        "Alternates +25% DMG and +25% DEF each round (adjusted from 30% in v1.21.0).",
        "每回合交替提供 +25% 攻击力或 +25% 防御力（1.21.0 由 30% 下调）。短回合爆发 PvP 价值更高。",
    ),
    "100220061": (
        "Grants flat 20% Lifesteal (stacks independently with the Umbra Set bonus).",
        "全队获得固定 20% 吸血（可与暗影套吸血独立叠加），世界 Boss 续航核心。",
    ),
    "100220063": (
        "Caps HP lost from any single action at 40% of max HP.",
        "单次行动承受的生命值损失封顶为最大生命值的 40%，防秒杀核心面具。",
    ),
    "100730004": (
        "Equalizes HP% across all living teammates at the start of each round (reworked in v1.21.0).",
        "每回合开始时平分/拉平己方存活全队的血量比例（1.21.0 重做）。",
    ),
    "100220040": (
        "Basic attacks ignore 25% of target DEF (reworked in v1.21.0).",
        "普攻无视目标 25% 防御力（1.21.0 重做，取代旧版破盾增伤）。",
    ),
    "100120011": (
        "Increases combat XP gains by +50%.",
        "战斗经验（XP）获取提升 +50%，刷 The Wicker 练级神器。",
    ),
    "100120010": (
        "Increases direct dungeon Spirit/VEE drops by +20% (does not boost selling relics at The Hoarder).",
        "提升地牢直接掉落的 Spirit 收益 +20%（不叠加 The Hoarder 卖遗物价格）。",
    ),
    "100220062": (
        "Breaking an enemy shield boosts team DMG by +20% (up to 3 stacks) and triggers a 40% ATK AoE explosion (buffed from 20% in v1.21.0).",
        "击破敌方护盾时全队获得 +20% 增伤（最多 3 层），并触发 40% 攻击力的全体爆炸伤害（1.21.0 由 20% 提升）。",
    ),
    "100220085": (
        "Single-piece passive: +20% Healing received, and 50% of overhealing converts into a Shield.",
        "单件特效：治疗效果 +20%，溢出治疗量的 50% 自动转化为护盾。",
    ),
    "100220086": (
        "Single-piece passive: +20% Shield strength.",
        "单件特效：护盾强度 +20%。",
    ),
    "100220084": (
        "Single-piece passive: 8% chance at round start to reset skill cooldowns (separate from the v1.21.0 set bonus).",
        "单件特效：每轮有 8% 概率重置技能冷却（独立于 1.21.0 套装免死机制）。",
    ),
    "100120008": (
        "Single-piece passive: Gains +7% ATK each round (stacks up to 3x).",
        "单件特效：每回合叠加 +7% 攻击力（最高 3 层）。",
    ),
    "100120009": (
        "Single-piece passive: Gains +7% DEF each round (stacks up to 3x).",
        "单件特效：每回合叠加 +7% 防御力（最高 3 层）。",
    ),
    "100120006": (
        "Single-piece passive: Gains +8 SPD each round (stacks up to 3x).",
        "单件特效：每回合叠加 +8 速度（最高 3 层）。",
    ),
    "100430000": (
        "While equipped, defeating any Wild Zee of any level always drops 1 Empty Soul.",
        "佩戴后击败任意等级野生 Zee 均固定掉落 1 个空虚的灵魂（Empty Soul）。",
    ),
    "103010008": (
        "20% chance to roll the entire loot table again for an extra set of drops (e.g., dungeons & wild Zees; Genesis Loot Pods excluded; Hollow Trials eligibility and final scope pending official patch notes). Tradeable; Treasure Maps are untradeable.",
        "有 20% 概率再 roll 一次完整掉落表、额外获得一组战利品（官方举例如地牢与野外 Zee 掉落，Genesis 创世宝箱不适用；Hollow Trials 是否生效及完整范围待官方补丁确认）。戒指可交易，藏宝图不可交易。",
    ),
}

_ITEM_BALANCE_NOTES: dict[str, tuple[str, str]] = {
    "100220025": ("v1.21.0 reworked Uwatsi piece stats to +24 DEF, +30% DEF, -10 SPD (removed ATK penalty).", "1.21.0 已重做为 +24 DEF、+30% DEF、-10 SPD（移除减攻惩罚）。"),
    "100220026": ("v1.21.0 reworked Uwatsi piece stats to +24 DEF, +30% DEF, -10 SPD (removed ATK penalty).", "1.21.0 已重做为 +24 DEF、+30% DEF、-10 SPD（移除减攻惩罚）。"),
    "100220027": ("v1.21.0 reworked Uwatsi piece stats to +24 DEF, +30% DEF, -10 SPD (removed ATK penalty).", "1.21.0 已重做为 +24 DEF、+30% DEF、-10 SPD（移除减攻惩罚）。"),
    "100220041": ("v1.21.0 reworked stats to +100 HP, +5% HP, +16 DMG, +5% DMG (DEF removed).", "1.21.0 已重做面板为 +100 HP、+5% HP、+16 DMG、+5% DMG（移除防御）。"),
    "100220042": ("v1.21.0 buffed execute bonus to +60% DMG and removed enemy healing reduction.", "1.21.0 将低血增伤提升至 +60% 并移除敌方减疗。"),
    "100220040": ("v1.21.0 reworked passive to basic attacks ignoring 25% target DEF.", "1.21.0 特效重做为普攻无视目标 25% 防御。"),
    "100420029": ("v1.21.0 reworked stats to +4% HP, +4% DMG, +4% DEF, +4 SPD (Crit removed).", "1.21.0 已重做为 +4% HP、+4% DMG、+4% DEF、+4 SPD（移除暴击）。"),
    "100620000": ("v1.21.0 adjusted rotating buff from +30% to +25% DMG/DEF.", "1.21.0 将交替攻防加成由 +30% 调整为 +25%。"),
    "100730004": ("v1.21.0 reworked passive to equalize living team HP% at round start.", "1.21.0 特效重做为每回合初拉平己方全队血量比例。"),
    "100220062": ("v1.21.0 buffed shield-break AoE explosion from 20% to 40% ATK.", "1.21.0 将破盾爆炸伤害由 20% 提升至 40% 攻击力。"),
    "100220084": ("v1.21.0 set bonus restores 10% max HP (down from 50%) without resetting CDs.", "1.21.0 套装免死回血下调至 10% 且不重置冷却。"),
    "100220085": ("v1.21.0 set bonus restores 10% max HP (down from 50%) without resetting CDs.", "1.21.0 套装免死回血下调至 10% 且不重置冷却。"),
    "100220086": ("v1.21.0 set bonus restores 10% max HP (down from 50%) without resetting CDs.", "1.21.0 套装免死回血下调至 10% 且不重置冷却。"),
    "100740001": ("v1.21.0 reworked set bonus to 10% chance to dodge enemy abilities.", "1.21.0 套装特效已重做为 10% 概率闪避敌方技能。"),
    "100740002": ("v1.21.0 reworked set bonus to 10% chance to dodge enemy abilities.", "1.21.0 套装特效已重做为 10% 概率闪避敌方技能。"),
    "100740003": ("v1.21.0 reworked set bonus to 10% chance to dodge enemy abilities.", "1.21.0 套装特效已重做为 10% 概率闪避敌方技能。"),
}

_ITEM_ZH_NAMES: dict[str, str] = {
    "100220042": "灵魂钉头锤",
    "100220040": "宝藏法杖",
    "100740004": "狐狸法杖",
    "100420029": "利爪",
    "100120010": "克莱因法杖",
    "100220041": "灵魂之盾",
    "100620000": "号角（Nina Wach'a）",
    "100730004": "审判法杖",
    "100730005": "暗影礼仪盾",
    "100730006": "雕饰骨盾",
    "100220061": "天体面具",
    "100220062": "大脚怪面具",
    "100220063": "阿努纳奇面具",
    "100220085": "灵魂守望者面具",
    "100220086": "灵魂守望者上衣",
    "100220084": "灵魂守望者裤子",
    "100220029": "帕查面具（火）",
    "100220030": "帕查上衣（火）",
    "100220028": "帕查裤子（火）",
    "100220027": "乌瓦齐面具（水）",
    "100220025": "乌瓦齐上衣（水）",
    "100220026": "乌瓦齐裤子（水）",
    "100220032": "乌鲁米面具（草）",
    "100220033": "乌鲁米上衣（草）",
    "100220031": "乌鲁米裤子（草）",
    "100730001": "暗影面具",
    "100730002": "暗影上衣",
    "100730003": "暗影裤子",
    "100740001": "狐花面具",
    "100740002": "狐花上衣",
    "100740003": "狐花裤子",
    "100120008": "主机面具",
    "100120009": "主机上衣",
    "100120006": "主机裤子",
    "100420026": "鸟人面具",
    "100420027": "鸟人上衣",
    "100420028": "鸟人裤子",
    "100750001": "莫金面具",
    "100750002": "莫金上衣",
    "100750003": "莫金裤子",
    "100120011": "曲线羊驼面具",
    "100430000": "根须面具",
    "103010009": "扭纹金戒",
    "103010010": "螺旋金链",
    "103010006": "金戒指",
    "103010007": "金项链",
    "103010008": "幸运戒指",
    "100220065": "苏帕伊面具",
    "100220036": "战士面具",
    "100220078": "骨甲护胸",
    "100220016": "冬日毛裤",
    "100220012": "战士护腿",
    "135200010": "守望者之牙",
    "135200011": "守望者之光",
    "100750004": "守望者弯月",
    "103070000": "青铜面具",
    "103070001": "青铜上衣",
    "103070002": "青铜裤子",
    "103070003": "铁质面具",
    "103070004": "铁质上衣",
    "103070005": "铁质裤子",
    "103070006": "精钢面具",
    "103070007": "精钢上衣",
    "103070008": "精钢裤子",
    "103070009": "青铜钉头锤",
    "103070010": "青铜盾牌",
    "103070011": "铁质钉头锤",
    "103070012": "铁质护符",
    "103070013": "精钢钉头锤",
    "103070014": "精钢盾牌",
    "101020003": "常青面具",
    "101710037": "弱效钓鱼经验药水",
    "101710038": "弱效伐木经验药水",
    "101710039": "弱效采矿经验药水",
    "101710040": "灵液胶球",
    "101710041": "灵木树皮",
    "101710042": "灵石",
    "101120001": "Chaka 宠物蛋",
    "101120002": "Hotpot 宠物蛋",
    "101120003": "Zoomba 宠物蛋",
    "101120004": "Chomp 宠物蛋",
    "101120005": "Squill 宠物蛋",
    "101120006": "Trumpy 宠物蛋",
    "101120007": "Drax 宠物蛋",
    "101120008": "Gongo 宠物蛋",
    "101120009": "Taka 宠物蛋",
    "100420108": "Reel 的鱼竿",
    "100920031": "烤糊的鱼",
    "135300096": "藏宝图",
    "135300124": "藏宝图宝箱",
    "135300134": "野兽利齿",
    "135300135": "黏土",
    "135300136": "湿黏土",
    "135300137": "黏土面具",
    "135300138": "光滑黏土面具",
    "135300139": "精致黏土面具",
    "135300092": "图腾碎片",
    "135300093": "图腾碎片",
    "135300094": "图腾碎片",
    "135300095": "图腾碎片",
    "135300097": "瓶中船",
    "135300099": "Willaq 的常备料",
    "135300100": "Willaq 的配方",
    "135300101": "Willaq 的特调",
    "135300102": "宝箱钥匙",
    "135300103": "仪式号角",
    "135300104": "仪式石板",
    "135300130": "基石碎片",
    "135300131": "基石碎片",
    "135300132": "基石碎片",
    "135300133": "基石",
}

# Wearable Bronze/Iron/Steel starter gear & Watcher's Crescent whose catalog type is "Item"
# but belong in the Equipment tab with canonical slots.
_EXTRA_EQUIPMENT_SLOTS: dict[str, str] = {
    "100750004": "weapon",
    "103070000": "mask",
    "103070001": "shirt",
    "103070002": "pants",
    "103070003": "mask",
    "103070004": "shirt",
    "103070005": "pants",
    "103070006": "mask",
    "103070007": "shirt",
    "103070008": "pants",
    "103070009": "weapon",
    "103070010": "offhand",
    "103070011": "weapon",
    "103070012": "offhand",
    "103070013": "weapon",
    "103070014": "offhand",
}

# Stash-aligned purpose groups for non-equipment items ("Other Items" tab).
_PROP_GROUPS_META: list[tuple[str, str, str, str]] = [
    ("potions_food", "🧪", "药水、食物与鱼饵", "Potions, Food & Bait"),
    ("tools", "⛏️", "采集工具与鱼竿", "Tools & Fishing Poles"),
    ("souls_mats", "🔮", "灵魂、矿石、原木与素材", "Souls, Ores, Logs & Mats"),
    ("farming", "🌱", "种子、农作与草药", "Seeds, Crops & Herbalism"),
    ("eggs", "🥚", "宠物蛋与创世圣物", "Eggs & Awakening Relics"),
    ("lootpods_relics", "🎁", "宝箱、盲盒与可售遗物", "Lootpods, Chests & Relics"),
    ("recipes_quest", "📜", "图纸、石板与任务道具", "Recipes, Tablets & Quests"),
    ("social_misc", "💃", "表情、代币与杂项", "Emotes, Tokens & Misc"),
]


def _classify_prop_group(item_id: str, cat_id: str, item_type: str, name: str, raw_desc: str) -> str:
    if cat_id == "fish_potions":
        return "potions_food"
    if cat_id in ("fishing_poles", "tools"):
        return "tools"
    if cat_id in ("materials", "wood_components"):
        return "souls_mats"
    if cat_id == "farming_herbalism":
        return "farming"
    if cat_id == "eggs_relics":
        return "eggs"
    if cat_id == "recipes_keys":
        return "recipes_quest"
    # Sub-classify relics_misc by in-game Stash / usage purpose
    low_name = name.lower()
    low_type = item_type.lower()
    if low_type == "lootpod" or "chest" in low_name or "lootpod" in low_name or "lootpod" in raw_desc.lower():
        return "lootpods_relics"
    if item_id.startswith("1338000") or item_id == "135200009":
        # Hoarder sellable Relics (Chipped Mug .. Primordial Vessel, Cracked Bowl)
        return "lootpods_relics"
    if low_type in ("social", "victory emote"):
        return "social_misc"
    if any(k in low_name for k in ("broken ", "quest", "scent item", "spiritual item", "pink dye", "old pipe", "lost chaka", "odd stick")):
        return "recipes_quest"
    return "social_misc"


# Verified bilingual acquisition sources (short label for list tiles, detailed text + optional guide link for detail pages).
# Strictly grounded in official collections, recipes, life skills, dungeons, and patch notes — zero fabricated drops.
def _resolve_item_source(
    item_id: str,
    name: str,
    cat_id: str,
    prop_group: str,
    item_type: str,
    collection: str,
    set_id: str,
) -> tuple[str, str, str, str, str, str, str]:
    """Return (short_zh, short_en, detail_zh, detail_en, guide_href, guide_zh, guide_en)."""
    low = name.lower()

    # 1. Specific verified items
    if item_id == "101120010":
        return (
            "世界 Boss Mulcher (1.00%)", "World Boss Mulcher (1.00%)",
            "击败世界 Boss Mulcher（伤害第一独享掉落箱）概率掉落，2026-12-17 AMA 公布掉率为 1.00%，可孵化草系坦克 Moku；亦可从玩家市场购入。",
            "Drops from World Boss Mulcher's Top-Damage loot chest (1.00% rate published in the Dec 17, 2026 AMA) to hatch Grass tank Moku; also tradeable on player markets.",
            "../guides/mulcher.html", "查看 Mulcher 世界 Boss 攻略 →", "World Boss Mulcher Guide →",
        )
    if item_id == "101710036":
        return (
            "世界 Boss Mulcher (0.75%)", "World Boss Mulcher (0.75%)",
            "击败世界 Boss Mulcher（伤害第一独享掉落箱）概率掉落，2026-12-17 AMA 公布掉率为 0.75%；可用于提前召唤 Mulcher。",
            "Drops from World Boss Mulcher's Top-Damage loot chest (0.75% rate published in the Dec 17, 2026 AMA); used to summon Mulcher ahead of respawn.",
            "../guides/mulcher.html", "查看 Mulcher 世界 Boss 攻略 →", "World Boss Mulcher Guide →",
        )
    if item_id in _MULCHER_SHARED_SOURCES:
        s_zh, s_en, d_zh, d_en, _ = _MULCHER_SHARED_SOURCES[item_id]
        return (
            s_zh, s_en, d_zh, d_en,
            "../guides/mulcher.html", "查看 Mulcher 100% 掉落表 →", "Mulcher 100% Drop Table →",
        )
    if item_id == "100430000":
        return (
            "支线制作 (Root of the Problem)", "Quest Craft (Root of the Problem)",
            "通过 Crafting「Quest」配方与支线任务 Root of the Problem 制作获得；佩戴后击败任意等级野生 Zee 必掉 1 个 Empty Soul。",
            "Crafted via the Crafting 'Quest' tab / Root of the Problem side quest. Guarantees 1 Empty Soul from any Wild Zee.",
            "../quests/root-of-the-problem.html", "查看 Root of the Problem 任务攻略 →", "Root of the Problem Quest Guide →",
        )
    if item_id == "103020000":
        return (
            "戴根须面具打野怪必掉", "Wild Zees w/ Mask of Roots",
            "佩戴 Mask of Roots（根须面具）击败任意等级野生 Zee 均 100% 掉落 1 个；亦可在交易所 GEX 购买。",
            "Guaranteed 1 drop from defeating any Wild Zee while wearing Mask of Roots; also tradeable on GEX.",
            "../guides/shaman-skills.html", "查看制魂与萨满法术指南 →", "Soulcrafting & Shaman Guide →",
        )
    if item_id == "103010008":
        return (
            "藏宝图挖宝宝箱 (~1/5,000 · 0.02%)", "Treasure Map Chest (~1/5,000 · 0.02%)",
            "由 The Ship、The Wicker 及 5v5 暗影 Boss（Umbra）掉落的藏宝图挖宝宝箱产出。2026-05-28、07-16、09-24 AMA 公布目标掉率约 1/5,000（0.02%）；主线首个宝箱固定出金戒、不会出此戒，实际单局概率还取决于藏宝图掉率。戒指本身可交易，藏宝图不可交易（上限 1 张）。截至 2026-12-18 社区暂未见实测掉落反馈（属社区存疑，非官方确认未实装）。",
            "From Treasure Map dig chests (maps drop from The Ship, The Wicker & 5v5 Umbra bosses). May 28, Jul 16 & Sep 24, 2026 AMAs cited ~1 in 5,000 (0.02%) target odds per rare chest (the fixed first story chest excludes it; actual per-run odds also depend on map drop rate). Ring is tradeable; maps are untradeable (cap 1). Note: no confirmed community drop as of Dec 18, 2026 (unverified, not officially confirmed disabled).",
            "../tools/treasure-maps.html", "查看藏宝图挖宝点位图鉴 →", "Treasure Map Dig Spots →",
        )
    if item_id == "100920000":
        return (
            "地牢掉落 / 每日礼物 / 商店 / GEX", "Dungeon / Daily Gifts / Shop / GEX",
            "钓鱼必备消耗品。实测可从 5v5 暗影地牢（Stronghold of Umbra，×10–50，Boss 与普通层均有）、Dungeon of Eternal Sand 60F（×1–7）及 The Wicker（12F，×25）掉落；官方 1.20.0 公告确认 Sirel 每日礼物奖池亦含鱼饵，也可在商店或 GEX 交易所购买，垂钓时自动消耗。",
            "Fishing consumable consumed while Fishing. Confirmed dropping from 5v5 Stronghold of Umbra (×10–50, Boss & normal floors), Dungeon of Eternal Sand 60F (×1–7), and The Wicker (12F, ×25). Also in Sirel's Daily Gifts pool (v1.20.0), NPC shops, and GEX.",
            "../guides/life-skills.html", "查看钓鱼指南 →", "Fishing Guide →",
        )
    if item_id == "101310004":
        return (
            "堆肥箱制作 / 商店 / Sirel 每日礼物", "Compost Bin / Shop / Daily Gifts",
            "在农场堆肥箱投入 10 颗种子或 5 株作物（浆果/蘑菇也可）制成；官方 1.20.0 公告确认 Sirel 每日礼物奖池亦含 Compost，也可通过商店或 GEX 获取。",
            "Crafted in a farm Compost Bin from 10 seeds or 5 crops (berries/mushrooms also work). Also listed in Sirel's Daily Gifts pool (v1.20.0), shops, or GEX.",
            "../guides/daily-rewards.html", "查看 Sirel 每日礼物奖池 →", "Sirel Daily Gifts Pool →",
        )
    if item_id == "101710017":
        return (
            "草药学炼制 / Sirel 每日礼物 / GEX", "Herbalism / Sirel Gifts / GEX",
            "可从 Sirel 每日礼物（Gift 2/5 ×1 等）获取，也可通过草药学 Herbalism 炼制（Sunflare Mix + Frozen Scales）或在 GEX 交易所直接购入。",
            "Drops from Sirel's Daily Gifts (e.g., Gift 2/5 ×1), brewed via Herbalism (Sunflare Mix + Frozen Scales), or bought on GEX.",
            "../guides/daily-rewards.html", "查看每日奖励与 Sirel 礼物指南 →", "Daily Rewards & Sirel Gifts →",
        )
    if item_id in ("101710016", "101710035", "101710018", "101710019", "101710020"):
        return (
            "草药学 Herbalism 炼制 / GEX", "Herbalism Brewing / GEX",
            "通过草药学 Herbalism 依次合成（空瓶装水 → 加研磨草药 → 加副料），亦可直接在 GEX 交易所购入成品药水；注：官方 1.20.0 公告说明 Sirel 每日礼物奖池含药水类道具（具体单品掉率待玩家实测补充）。",
            "Brewed via Herbalism (Empty Vial → water → crushed herb → secondary mat), or purchased directly on GEX. Note: Sirel's Daily Gifts pool (v1.20.0) officially includes potions (exact per-potion pool pending community confirmation).",
            "../guides/life-skills.html", "查看草药学与炼药指南 →", "Herbalism Brewing Guide →",
        )
    if item_id == "100920003":
        return (
            "钓鱼 Fishing 钓获 / 地牢", "Fishing / Dungeon Drops",
            "通过大世界水域钓鱼（Fishing）或 The Ship（12F 实测固定 ×6）通关奖励掉落获得；拖至营火烹饪后成为可回血熟鱼。",
            "Caught via Fishing or dropped in The Ship (confirmed ×6 bonus drop on 12F); drag onto a campfire to cook into HP-restoring food.",
            "../guides/life-skills.html", "查看钓鱼与烹饪指南 →", "Fishing & Cooking Guide →",
        )
    if item_id == "100920011":
        return (
            "钓鱼 Fishing 钓获 / 地牢", "Fishing / Dungeon Drops",
            "通过大世界水域钓鱼（Fishing）或 The Wicker（13–14F 实测 ×5–6）通关奖励掉落获得；拖至营火烹饪后成为可回血熟鱼。",
            "Caught via Fishing or dropped in The Wicker (confirmed ×5–6 bonus drop on 13–14F); drag onto a campfire to cook into HP-restoring food.",
            "../guides/life-skills.html", "查看钓鱼与烹饪指南 →", "Fishing & Cooking Guide →",
        )
    if item_id == "101810001":
        return (
            "伐木 Woodcutting / The Wicker 12F", "Woodcutting / The Wicker 12F",
            "使用伐木斧砍伐大世界对应等级树木获得，亦可从 The Wicker（12F，实测 ×8）通关奖励掉落；可用于生火（Firemaking）或在锯木厂加工木杆/木板。",
            "Chopped from trees via Woodcutting, and also observed as a bonus drop in The Wicker (12F, ×8); used for Firemaking or milled at the Sawmill for Crafting.",
            "../guides/life-skills.html", "查看伐木与生火指南 →", "Woodcutting & Firemaking Guide →",
        )
    if item_id in ("103020004", "103020005", "103020006"):
        return (
            "制魂祭坛 / 地牢与无尽掉落 / GEX", "Soulcrafting / Dungeons / Hollow Trials / GEX",
            "实测可从 Dungeon of Eternal Sand 60F（×1–3）及无尽试炼 Hollow Trials（55–65 波实测 ×5–50）领取掉落，也可将 Empty Soul 带至对应祭坛通过 Soulcrafting 制作或在 GEX 市场购买，用于施放萨满法术与传送。",
            "Confirmed dropping from Dungeon of Eternal Sand 60F (×1–3) and Hollow Trials (observed ×5–50 at waves 55–65), crafted from Empty Souls at matching Soulcrafting altars, or bought on GEX; consumed by Shaman combat & teleport spells.",
            "../guides/shaman-skills.html", "查看制魂与萨满法术指南 →", "Soulcrafting & Shaman Guide →",
        )
    if item_id in ("103010000", "103010001", "103010002"):
        return (
            "元素秘境前置 / 制作与地牢掉落", "Elemental Well / Craft & Dungeon",
            "用于解锁或进入对应属性秘境（Well of Plains / Mirages / Mire）与仪式玩法的消耗/通行道具；实测亦可从 Dungeon of Eternal Sand 60F（×1）掉落。",
            "Entry/ritual item used to access elemental Wells (Plains, Mirages, Mire) and rituals; also observed dropping from Dungeon of Eternal Sand 60F (×1).",
            "../guides/dungeons.html", "查看地牢与秘境攻略 →", "Dungeons Guide →",
        )
    if item_id == "103010009":
        return (
            "地牢稀有掉落 / 市场", "Dungeon Rare Drop / Market",
            "通关常规及高阶地牢稀有掉落（实测掉落自 The Ship 12F），无 Taming 穿戴门槛，亦可在 GEX 市场购入。",
            "Rare dungeon drop (confirmed from The Ship 12F) with zero Taming requirement; also tradeable on GEX.",
            "../guides/dungeons.html", "查看全地牢掉落与收益攻略 →", "All Dungeons Loot Guide →",
        )
    if item_id == "103010010":
        return (
            "地牢稀有掉落 / 市场", "Dungeon Rare Drop / Market",
            "通关常规及高阶地牢稀有掉落（实测掉落自 The Wicker 14F），无 Taming 穿戴门槛，亦可在 GEX 市场购入。",
            "Rare dungeon drop (confirmed from The Wicker 14F) with zero Taming requirement; also tradeable on GEX.",
            "../guides/dungeons.html", "查看全地牢掉落与收益攻略 →", "All Dungeons Loot Guide →",
        )
    if item_id in ("103010006", "103010007"):
        return (
            "地牢掉落 / 市场", "Dungeon Drop / Market",
            "无 Taming 门槛的基础饰品，可通过地牢、挖宝或玩家市场 GEX 获取。",
            "Zero-Taming starter jewelry obtainable from dungeons, treasure chests, or player markets.",
            "../guides/dungeons.html", "查看全地牢攻略 →", "Dungeons Guide →",
        )
    if item_id == "135300098":
        return (
            "商店购买 / 制作 (挖宝必备)", "Shop / Craft (Treasure Digging)",
            "挖宝必备工具，随身携带即可在藏宝图对应 3D 点位挖掘宝箱。",
            "Essential tool for digging up Treasure Map spots across the world.",
            "../tools/treasure-maps.html", "查看藏宝图挖宝点位图鉴 →", "Treasure Map Dig Spots →",
        )
    if item_id == "101020001":
        return (
            "GEX 交易所 / 每日奖励 / 掉落", "GEX Market / Dailies / Drops",
            "可通过游戏内 GEX 交易所直接购买，或通过每日登录奖励（实测 Day 3 ×5、Day 6 ×10）及活动奖励获取（使用后立刻恢复 1 点能量）。",
            "Purchase on the in-game GEX Market or earn from daily login rewards (confirmed Day 3 ×5, Day 6 ×10) & events (instantly restores 1 Energy).",
            "../guides/daily-rewards.html", "查看每日登录奖励表（Day 3/6）→", "Daily Login Rewards (Day 3/6) →",
        )
    if item_id == "100820000":
        return (
            "地牢掉落 / Heist 掠夺与守库 / GEX", "Dungeon Drops / Heist Raids / GEX",
            "实测可从 Dungeon of Eternal Sand 60F（×2–5）及 5v5 暗影地牢（Stronghold of Umbra，×10–50，Boss 与普通层均有）掉落，亦可通过 GEX 购买或 3v3 Heist 掠夺与守库结算获得。",
            "Confirmed dropping from Dungeon of Eternal Sand 60F (×2–5) and 5v5 Stronghold of Umbra (×10–50, Boss & normal floors); also bought on GEX or earned from 3v3 Heist raids and vault defense.",
            "../guides/heist.html", "查看 Heist 金库掠夺攻略 →", "Heist Raids Guide →",
        )
    if item_id == "135200006":
        return (
            "地牢掉落 / 每日登录 Day 2 & 7 (长按开启)", "Dungeon / Daily Login Day 2 & 7",
            "通关 The Wicker 等地牢概率掉落，亦可从 7 日每日登录奖励 Day 2（×1）与 Day 7（×3）领取；放入背包后长按（右键）选择 Open 开启，可开出各类道具与奖励。",
            "Drops from dungeons such as The Wicker and confirmed in Daily Login Rewards Day 2 (×1) & Day 7 (×3). Long-press / right-click in Backpack and select Open.",
            "../guides/daily-rewards.html", "查看每日登录奖励表（Day 2 / 7）→", "Daily Login Rewards (Day 2 / 7) →",
        )
    if item_id in ("101810005", "101810006"):
        tree_name = "Frost Tree" if item_id == "101810005" else "Coral Tree"
        return (
            "5v5 暗影 Boss 层极低概率掉落", "Very Rare 5v5 Umbra Boss Drop",
            f"目前仅在 5v5 暗影地牢（Stronghold of Umbra）的 Boss 层（3 的整数倍层，即关底有暗影萨满的楼层）以极低概率掉落；大世界目前尚未开放对应的 {tree_name} 可供砍伐。可用于打造 Adamantite（Lv.40）与 Oceanite（Lv.50）高阶工具。",
            f"Currently only drops at a very low rate from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss). The corresponding {tree_name} is not yet available to chop in the open world. Used to craft Adamantite (Lv.40) and Oceanite (Lv.50) tools.",
            "../guides/umbra.html", "查看 5v5 暗影地牢攻略 →", "5v5 Umbra Dungeon Guide →",
        )
    if item_id in ("135110008", "135110009", "135110010", "135200003", "135200004", "135200005"):
        tier_map = {
            "135110008": ("Mithril", 30),
            "135200003": ("Mithril", 30),
            "135110009": ("Adamantite", 40),
            "135200004": ("Adamantite", 40),
            "135110010": ("Oceanite", 50),
            "135200005": ("Oceanite", 50),
        }
        tier_name, craft_lv = tier_map[item_id]
        return (
            "仅 5v5 暗影 Boss 层掉落", "5v5 Umbra Boss Floors Only",
            f"目前仅在 5v5 暗影地牢（Stronghold of Umbra）的 Boss 层（3 的整数倍层，即关底有暗影萨满的楼层）掉落；可用于打造 {tier_name}（Crafting Lv.{craft_lv}）高阶工具。",
            f"Currently only drops from 5v5 Stronghold of Umbra Boss floors (every multiple of 3, featuring an Umbra Shaman boss). Used to craft {tier_name} (Crafting Lv.{craft_lv}) tools.",
            "../guides/umbra.html", "查看 5v5 暗影地牢攻略 →", "5v5 Umbra Dungeon Guide →",
        )
    if item_id in ("135200007", "135200008"):
        return (
            "5v5 暗影地牢 Boss 掉落", "5v5 Umbra Boss Drop",
            "击败 5v5 暗影地牢（Stronghold of Umbra）Boss 概率掉落；消耗石板即可永久解锁对应萨满法术。",
            "Drops from 5v5 Stronghold of Umbra bosses; consume the tablet to permanently unlock the Shaman spell.",
            "../guides/shaman-skills.html", "查看萨满法术书指南 →", "Shaman Spells Guide →",
        )
    if item_id in ("135110011", "135110013", "135110014", "135110015"):
        return (
            "5v5 暗影 Boss 层掉落", "5v5 Umbra Boss Floor Drop",
            "通关 5v5 暗影地牢（Stronghold of Umbra）Boss 层（3 的整数倍层，实测掉落于 21/24F）概率掉落的装备锻造图纸（消耗后学会对应配方，亦可交易）。",
            "Crafting recipe dropped from 5v5 Stronghold of Umbra Boss floors (every multiple of 3; observed on 21/24F; consumed on use and tradeable).",
            "../guides/umbra.html", "查看 5v5 暗影地牢攻略 →", "5v5 Umbra Guide →",
        )
    if item_id in ("133800004", "133800005", "133800006", "133800007"):
        return (
            "无尽试炼 / 暗影 Boss 层 (卖 The Hoarder)", "Hollow Trials / Umbra Boss (Sell to Hoarder)",
            "实测主要产自无尽试炼 Hollow Trials（52–65 波领取奖励）以及 5v5 暗影地牢（Stronghold of Umbra）Boss 层（24/27F），前往村庄或野外据点的 NPC The Hoarder 出售换取 Spirit（按萨满收藏家段位享 +10%～+100% 加成）。",
            "Confirmed dropping from Hollow Trials (waves 52–65) and 5v5 Stronghold of Umbra Boss floors (24/27F); sell to The Hoarder NPC for Spirit (scales +10% to +100% with Shaman Collector Rank).",
            "../economy/index.html", "查看商人收购与打金指南 →", "Hoarder & Economy Guide →",
        )
    if item_id == "135200009":
        return (
            "5v5 暗影 Boss 层掉落 (卖 The Hoarder)", "5v5 Umbra Boss Drop (Sell to The Hoarder)",
            "实测掉落自 5v5 暗影地牢（Stronghold of Umbra）Boss 层（18–30F，仅 Boss 层掉落），前往村庄或野外据点的 NPC The Hoarder 出售换取 Spirit（按萨满收藏家段位享 +10%～+100% 加成）。",
            "Observed dropping from 5v5 Stronghold of Umbra Boss floors (18–30F, Boss floors only); sell to The Hoarder NPC for Spirit (scales +10% to +100% with Shaman Collector Rank).",
            "../economy/index.html", "查看商人收购与打金指南 →", "Hoarder & Economy Guide →",
        )
    if item_id in ("133800002", "133800003"):
        base_price = "1,000" if item_id == "133800002" else "5,000"
        return (
            f"地牢掉落 (卖商人基础 {base_price} Spirit)", f"Dungeon Drop ({base_price} Spirit base)",
            f"地牢通关常见可售遗物，出售给 NPC The Hoarder 换取 Spirit（0 阶基础收购价 {base_price} Spirit，按萨满收藏家段位最高 +100% 加成；不受 Klein Staff 影响）。",
            f"Dungeon relic sold to The Hoarder for Spirit ({base_price} Spirit at Rank 0, scaling up to +100% with Shaman Collector Rank; unaffected by Klein Staff).",
            "../economy/index.html", "查看商人收购与经济指南 →", "Hoarder & Economy Guide →",
        )
    if item_id == "101020003":
        return (
            "v1.21.2 节日回馈 (Genesis Mask 快照)", "v1.21.2 Festive Gift (Genesis Mask Snapshot)",
            "v1.21.2 冬季/圣诞限定外观面具；在 2026-12-18 快照时持有至少 1 个 Genesis Mask 的玩家获赠，亦可于二级市场流通。",
            "v1.21.2 festive cosmetic mask gifted to holders of at least 1 Genesis Mask at the Dec 18, 2026 snapshot; also tradeable on secondary markets.",
            "../guides/getting-started.html", "查看新手与装备导览 →", "Getting Started Guide →",
        )
    if item_id in ("101710037", "101710038", "101710039"):
        p_map = {
            "101710037": ("钓鱼 Fishing", "Fishing", "Spirit Gloop"),
            "101710038": ("伐木 Woodcutting", "Woodcutting", "Spirit Bark"),
            "101710039": ("采矿 Mining", "Mining", "Spirit Stone"),
        }
        sk_zh, sk_en, mat = p_map[item_id]
        return (
            f"Herbalism 炼制 ({mat})", f"Herbalism ({mat})",
            f"v1.21.2 新增采集经验药水：在 Herbalism 使用 {sk_zh} 掉落的稀有材料 {mat} 炼制；饮用后 {sk_zh} XP +30%，持续 30 分钟，三种采集经验药可同时生效。",
            f"v1.21.2 gathering XP potion crafted in Herbalism with {mat} from {sk_en}; grants +30% {sk_en} XP for 30 minutes (all three gathering XP potions stack simultaneously).",
            "../guides/life-skills.html", "查看生活技能与草药炼药指南 →", "Life Skills & Herbalism Guide →",
        )
    if item_id in ("101710040", "101710041", "101710042"):
        m_map = {
            "101710040": ("钓鱼 Fishing", "Fishing", "Weak Fishing Potion"),
            "101710041": ("伐木 Woodcutting", "Woodcutting", "Weak Woodcutting Potion"),
            "101710042": ("采矿 Mining", "Mining", "Weak Mining Potion"),
        }
        sk_zh, sk_en, pot = m_map[item_id]
        return (
            f"{sk_zh} 稀有掉落 (炼制 {pot})", f"{sk_en} Rare Drop ({pot})",
            f"v1.21.2 新增稀有 Spirit 采集材料，在进行 {sk_zh} 时概率掉落，用于在 Herbalism 合成 {pot}（+30% 经验，持续 30 分钟）。",
            f"v1.21.2 rare Spirit gathering material dropped while {sk_en}; used in Herbalism to craft {pot} (+30% XP for 30m).",
            "../guides/life-skills.html", "查看生活技能与草药炼药指南 →", "Life Skills & Herbalism Guide →",
        )
    if item_id in ("101120001", "101120002", "101120003", "101120004", "101120005", "101120006", "101120007", "101120008", "101120009"):
        return (
            "地牢 / 野外掉落 (孵化所孵化)", "Dungeon / Wild Drop (Hatchery)",
            "通关对应地牢或击败对应野生 Zee 概率掉落的宠物蛋；带回村庄孵化所（Hatchery）即可孵化对应 Zee，亦可在市场交易。",
            "Zee Egg dropped from dungeons or wild Zees; hatch at the village Hatchery or trade on player markets.",
            "../db/zees.html", "查看 Zee 全图鉴 →", "Open Zeedex →",
        )
    if item_id == "135300096":
        return (
            "The Ship / The Wicker / 暗影 Boss 掉落", "The Ship / The Wicker / Umbra Boss Drop",
            "通关 The Ship、The Wicker 及 5v5 暗影 Boss 概率掉落（最多同时持有 1 张，不可交易）；背包携带铲子（Shovel）前往对应点位挖掘宝箱。",
            "Drops from The Ship, The Wicker, and 5v5 Umbra Bosses (carry cap: 1 map at a time, untradeable); carry a Shovel to dig up the Treasure Chest.",
            "../tools/treasure-maps.html", "查看藏宝图挖宝点位图鉴 →", "Treasure Map Dig Spots →",
        )
    if item_id == "135300124":
        return (
            "藏宝图挖宝产出", "Treasure Map Dig Reward",
            "使用铲子挖掘藏宝图点位获得的宝箱；放入背包开启，可获得烤鱼、遗物、药水、种子与花，并有极低概率产出传说戒指 Ring of Fortune。",
            "Chest dug up from a Treasure Map spot with a Shovel; open for cooked fish, relics, potions, seeds, and a rare chance at Ring of Fortune.",
            "../tools/treasure-maps.html", "查看藏宝图挖宝点位图鉴 →", "Treasure Map Dig Spots →",
        )
    if item_id in ("135300135", "135300136", "135300137", "135300138", "135300139"):
        return (
            "采矿挖黏土 / 制陶轮制作 (卖 The Hoarder)", "Mine Clay / Throwing Wheel (Sell to Hoarder)",
            "采矿采集 Clay 并加水制成 Wet Clay，在主城 Wakatlan 制陶轮（Throwing Wheel）制作黏土面具，卖给 The Hoarder 换取 Spirit。",
            "Mine Clay, wet it into Wet Clay, and shape Clay Masks on the Wakatlan Throwing Wheel to sell to The Hoarder for Spirit.",
            "../guides/life-skills.html", "查看采矿与制陶指南 →", "Mining & Crafting Guide →",
        )
    if item_id in ("135300092", "135300093", "135300094", "135300095", "135300097", "135300099", "135300100", "135300101", "135300102", "135300103", "135300104", "135300130", "135300131", "135300132", "135300133"):
        return (
            "主线 / 支线任务专用道具", "Main / Side Quest Item",
            "推进 Zeeverse 主线或支线剧情时获取与交付的专用任务道具。",
            "Story or side quest item obtained and turned in during Zeeverse quest progression.",
            "../quests/index.html", "查看任务攻略专区 →", "Open Quests Hub →",
        )

    # 2. Equipment by collection / series
    if cat_id == "equipment":
        if item_id.startswith("1007300"):
            return (
                "5v5 暗影地牢图纸制作", "5v5 Umbra Recipe Craft",
                "由 5v5 暗影地牢（Stronghold of Umbra）掉落对应配方图纸（Recipe）后，通过 Crafting 制作成型；亦可从玩家市场购入图纸或成品。",
                "Crafted via Crafting using the corresponding Recipe dropped in 5v5 Stronghold of Umbra (recipes & finished gear are also tradeable).",
                "../guides/umbra.html", "查看 5v5 暗影地牢攻略 →", "5v5 Umbra Dungeon Guide →",
            )
        if item_id in _EXTRA_EQUIPMENT_SLOTS and item_id.startswith("1030700"):
            return (
                "Crafting 锻造 (无驯服门槛)", "Crafting (Zero Taming Req)",
                "使用采矿熔炼得到的青铜/铁/精钢锭，在 SKILLS → Crafting 面板直接锻造制作，无 Taming 等级门槛。",
                "Forged in SKILLS → Crafting using smelted Bronze, Iron, or Steel ingots; requires zero Taming level.",
                "../guides/life-skills.html", "查看生活技能与制作指南 →", "Life Skills & Crafting Guide →",
            )
        if item_id == "100750004":
            return (
                "2026 万圣节限量 (野怪 0.03% / 马车 10%)", "Halloween '26 (Wild 0.03% / Carriage 10%)",
                "2026 万圣节限时限量活动斧头（共 50 把，伐木性能等同 Mithril Axe）。活动库存耗尽前：野外 Zee 掉率 0.03%，每 2 小时刷新的幽灵马车首到必得 1 件（传奇池 10%）；现仅限二级市场流通（2026-10-22 AMA 引述官方公告）。",
                "2026 Halloween limited-supply Legendary axe (50 total supply; matches Mithril Axe for logging). While event supply lasted: 0.03% from Wild Zees and 10% from the guaranteed-drop Carriage (2h respawn); now secondary market only (cited in Oct 22, 2026 AMA).",
                "../2026-10-22.html", "查看 2026-10-22 AMA 纪要 →", "Oct 22, 2026 AMA Recap →",
            )
        if item_id in ("135200010", "135200011"):
            return (
                "地牢极稀有外观掉落", "Rare Dungeon Cosmetic Drop",
                "地牢通关极稀有外观掉落（如 The Wicker 等高阶本），可作收藏展示或市场交易。",
                "Ultra-rare cosmetic weapon drop from dungeons (such as The Wicker); tradeable or collectible.",
                "../guides/dungeons.html", "查看全地牢掉落攻略 →", "Dungeons Loot Guide →",
            )
        if set_id == "set-mawkin-set":
            return (
                "2026 万圣节限量 (野怪 0.09% / 马车 90%)", "Halloween '26 (Wild 0.09% / Carriage 90%)",
                "2026 万圣节限时限量功能套装（每部位 150 件；1.18.0 起穿戴 2 件即可免灵魂传送 Giant Candle）。活动库存耗尽前：野外 Zee 掉率 0.09%，幽灵马车首到必得 1 件（史诗池 90%）；现仅限二级市场流通（2026-10-22 AMA 引述官方公告）。",
                "2026 Halloween limited-supply utility set (150 each; v1.18.0 lowered Giant Candle Teleport to 2 pieces). While supply lasted: 0.09% from Wild Zees and 90% from the guaranteed-drop Carriage; now secondary market only (cited in Oct 22, 2026 AMA).",
                "../2026-10-22.html", "查看 2026-10-22 AMA 纪要 →", "Oct 22, 2026 AMA Recap →",
            )
        if item_id.startswith("1353000"):
            return (
                "主线任务 / 破损装备修复", "Main Quest / Gear Repair",
                "主线战役与新手引导流程中获取，或通过修复破损装备（Broken Gear）制作成型。",
                "Obtained during main campaign / starter quests or by repairing Broken Gear pieces.",
                "../quests/main-campaign.html", "查看主线战役三章攻略 →", "Main Campaign Guide →",
            )
        if collection == "Genesis":
            return (
                "Genesis 创世宝箱 / 二级市场", "Genesis Lootpod / Market",
                "出自 Zeeverse Genesis 创世合集（早期 Genesis Lootpod 开启产出），现主要通过官方 Market / OpenSea 二级市场购买。",
                "From the Zeeverse Genesis collection (originally opened from Genesis Lootpods); now acquired via Official Market / OpenSea.",
                "../economy/index.html", "查看官方市场与交易指南 →", "Market & Economy Guide →",
            )
        if collection == "Corn":
            return (
                "Weekly Harvest 盲盒 / 市场", "Weekly Harvest / Market",
                "出自 Weekly Harvest（Corn Lootpod 盲盒产出），现可通过官方 Market / OpenSea 交易获取。",
                "From the Weekly Harvest collection (Corn Lootpods); obtainable on Official Market / OpenSea.",
                "../economy/index.html", "查看市场与交易指南 →", "Market & Economy Guide →",
            )
        if collection == "Curve: The 4th Dimension":
            return (
                "Curve 联动活动 / 二级市场", "Curve Event / Market",
                "出自「Curve: The 4th Dimension」限定 play2mint 联动活动，现通过官方 Market / OpenSea 二级市场交易获取。",
                "From the limited 'Curve: The 4th Dimension' play2mint collaboration event; now traded on Official Market / OpenSea.",
                "../economy/index.html", "查看市场与交易指南 →", "Market & Economy Guide →",
            )
        if collection == "Mr. Block":
            return (
                "Mr. Block 盲盒 / 二级市场", "Mr. Block Chest / Market",
                "出自限量 666 份的 Mr. Block’s Chest of Wondrous Oddities 盲盒，现通过官方 Market / OpenSea 二级市场交易获取。",
                "From the limited 666-supply Mr. Block's Chest of Wondrous Oddities; now traded on Official Market / OpenSea.",
                "../economy/index.html", "查看市场与交易指南 →", "Market & Economy Guide →",
            )
        if collection == "Special" or item_id in ("100320001", "133900000"):
            return (
                "节日 / 社区限定活动", "Seasonal / Special Event",
                "节日庆典或社区限定纪念外观，可通过对应活动发放或二级市场交易获取。",
                "Seasonal or special community event cosmetic; obtainable via event distributions or secondary markets.",
                "", "", "",
            )
        return (
            "制作 / 商店与任务", "Crafting / Shop / Quests",
            "可通过游戏内制作、商店购买或任务探索获取。",
            "Obtainable via in-game crafting, NPC shops, or quest progression.",
            "../guides/life-skills.html", "查看生活技能指南 →", "Life Skills Guide →",
        )

    # 3. Non-equipment items by Stash group / category
    if cat_id == "eggs_relics":
        return (
            "创世铸造 / 二级市场", "Genesis Mint / Market",
            "2022 年创世系列宠物蛋与神话觉醒圣物（极稀缺链上资产），现仅能通过 OpenSea / 官方市场二手交易获取。",
            "2022 Genesis egg / Mythic awakening relic (scarce on-chain collectible); only available via secondary markets.",
            "../db/zees.html", "查看 Zee 全图鉴 →", "Browse Zeedex →",
        )
    if cat_id == "fishing_poles":
        if any(w in low for w in ("bronze", "iron", "steel")):
            return (
                "Crafting 制作 / GEX 市场", "Crafting / GEX Market",
                "使用对应金属锭与木杆通过 Crafting 制作，亦可直接在 GEX 交易所购买；用于各水域钓鱼。",
                "Crafted via Crafting using metal ingots and wood rods, or bought on GEX; used for Fishing.",
                "../guides/life-skills.html", "查看钓鱼与生活技能指南 →", "Fishing & Life Skills Guide →",
            )
        return (
            "新手赠送 / 活动 / 市场", "Starter / Event / Market",
            "经典系列鱼竿（新手基础杆或高阶稀有鱼竿），可用于大世界各水域钓鱼，高阶款可通过活动或官方市场获取。",
            "Classic fishing pole series for open-world Fishing; higher tiers obtainable via events or Official Market.",
            "../guides/life-skills.html", "查看钓鱼与生活技能指南 →", "Fishing & Life Skills Guide →",
        )
    if cat_id == "tools":
        if any(w in low for w in ("axe", "pickaxe")) and "old " not in low:
            return (
                "Crafting 锻造 / GEX 市场", "Crafting / GEX Market",
                "在 SKILLS → Crafting 面板使用对应金属锭与木杆锻造制作（亦可于 GEX 交易所购买），用于伐木或采矿。",
                "Forged via SKILLS → Crafting with metal ingots and wood rods (or bought on GEX) for Woodcutting / Mining.",
                "../guides/life-skills.html", "查看伐木/采矿与制作指南 →", "Gathering & Crafting Guide →",
            )
        return (
            "村庄商店 / 制作 / 任务", "Village Shop / Craft / Quest",
            "基础生活与采集工具，可在村庄商店购买、通过 Crafting 制作或随新手引导获得。",
            "Essential life-skill tool available from village NPC shops, Crafting, or starter quests.",
            "../guides/life-skills.html", "查看生活技能全指南 →", "Life Skills Guide →",
        )
    if cat_id == "wood_components":
        return (
            "锯木厂 Sawmill 加工原木", "Sawmill Woodworking",
            "在锯木厂（Sawmill）将砍伐的原木加工为木板/木杆/木桩，用于 Crafting 制作工具与武器（注意 Wood Rod 不是鱼竿）。",
            "Processed from Logs at the Sawmill for Crafting tools and weapons (note: Wood Rods are crafting parts, NOT fishing poles).",
            "../guides/life-skills.html", "查看伐木与制作指南 →", "Woodcutting & Crafting Guide →",
        )
    if cat_id == "farming_herbalism":
        if "crushed" in low:
            return (
                "研钵研磨草药 (Herbalism)", "Mortar Grinding (Herbalism)",
                "使用 Mortar and Pestle 研磨收获的草药获得，与 Vial of Water 混合可制作药水半成品。",
                "Ground from harvested herbs using a Mortar and Pestle; combine with Vial of Water for potion mixes.",
                "../guides/life-skills.html", "查看种植与草药学指南 →", "Farming & Herbalism Guide →",
            )
        return (
            "种植 Farming / 商店购买", "Farming / NPC Shop",
            "通过 Farming 农田种植收获，种子与堆肥可在商店购买、掉落或通过 GEX 交易获取。",
            "Harvested via Farming plots; seeds and compost can be bought, dropped, or traded on GEX.",
            "../guides/life-skills.html", "查看种植与草药学指南 →", "Farming & Herbalism Guide →",
        )
    if cat_id == "fish_potions":
        if "bait" in low:
            return (
                "商店购买 / 钓鱼补给", "Shop / Fishing Supply",
                "钓鱼必备消耗品，可在商店或交易所购买，垂钓时自动消耗。",
                "Fishing consumable purchased from NPC shops or GEX and consumed while Fishing.",
                "../guides/life-skills.html", "查看钓鱼指南 →", "Fishing Guide →",
            )
        if "potion" in low or "vial" in low:
            return (
                "草药学 Herbalism 炼制 / GEX", "Herbalism Brewing / GEX",
                "通过草药学 Herbalism 依次合成（空瓶装水 → 加研磨草药 → 加副料），亦可直接在 GEX 交易所购入成品药水。",
                "Brewed via Herbalism (Empty Vial → water → crushed herb → secondary mat), or purchased directly on GEX.",
                "../guides/life-skills.html", "查看草药学与炼药指南 →", "Herbalism Brewing Guide →",
            )
        if "raw" in low:
            return (
                "钓鱼 Fishing 钓获 / 地牢", "Fishing / Dungeon Drops",
                "通过大世界水域钓鱼（Fishing）或部分地牢通关掉落获得；拖至营火烹饪后成为可回血熟鱼。",
                "Caught via Fishing or dropped in select dungeons; drag onto a campfire to cook into HP-restoring food.",
                "../guides/life-skills.html", "查看钓鱼与烹饪指南 →", "Fishing & Cooking Guide →",
            )
        if any(w in low for w in ("berry", "shroom", "mooncap", "apple", "cake")):
            return (
                "大世界采集 / 掉落", "World Foraging / Drops",
                "大世界探索采集、任务或野外怪物掉落的食物类消耗品。",
                "Food consumable gathered in the open world, quests, or wild drops.",
                "../guides/life-skills.html", "查看生活技能指南 →", "Life Skills Guide →",
            )
        return (
            "营火烹饪 Cooking 烤制", "Cooking (Campfire)",
            "将对应生鱼拖至营火通过 Cooking 烹饪制成；可在战斗/冒险中为 Zee 回复生命值（v1.16.0 起不可兑换能量药）。",
            "Cooked from raw fish over a campfire via Cooking; restores Zee HP (no longer exchangeable for Energy Potions since v1.16.0).",
            "../guides/life-skills.html", "查看烹饪指南 →", "Cooking Guide →",
        )
    if cat_id == "materials":
        if collection == "Mr. Block":
            return (
                "Mr. Block 盲盒 / 二级市场", "Mr. Block Chest / Market",
                "出自 Mr. Block 限量盲盒或二级市场，用于将 Lapsa 进化为对应属性的六系狐狸（Fipsa / Wapsa / Grapsa 等）。",
                "From Mr. Block's Chest or secondary market; evolves Lapsa into the corresponding elemental Fox Zee.",
                "../guides/evolution.html", "查看 Zee 进化全指南 →", "Zee Evolution Guide →",
            )
        if "enchanted dust" in low:
            return (
                "限定彩蛋活动 / 二级市场", "Event Shell Dust / Market",
                "限定彩蛋活动转化产出的附魔尘，可通过活动或二级市场交易获取。",
                "Enchanted dust from limited shell events; tradeable on secondary markets.",
                "../economy/index.html", "查看市场与交易指南 →", "Market Guide →",
            )
        if "log" in low or "wood" in low:
            return (
                "伐木 Woodcutting 砍树", "Woodcutting",
                "使用伐木斧砍伐大世界对应等级树木获得，可用于生火（Firemaking）或在锯木厂加工木杆/木板。",
                "Chopped from trees via Woodcutting; used for Firemaking or milled at the Sawmill for Crafting.",
                "../guides/life-skills.html", "查看伐木与生火指南 →", "Woodcutting & Firemaking Guide →",
            )
        if "ore" in low:
            return (
                "采矿 Mining 挖掘", "Mining",
                "使用矿镐在矿点采矿（Mining）获得，可送入熔炉（Furnace）冶炼为金属锭。",
                "Mined from ore veins via Mining; smelt at a Furnace into metal ingots.",
                "../guides/life-skills.html", "查看采矿与冶炼指南 →", "Mining & Smelting Guide →",
            )
        if "ingot" in low:
            return (
                "熔炉 Furnace 冶炼矿石", "Furnace Smelting",
                "在熔炉（Furnace）使用对应矿石冶炼而成，用于 Crafting 制作装备与高级采集工具。",
                "Smelted from ores at a Furnace; used in Crafting for gear and upgraded tools.",
                "../guides/life-skills.html", "查看采矿与制作指南 →", "Smelting & Crafting Guide →",
            )
        if "soul of " in low:
            return (
                "制魂 Soulcrafting 祭坛充能", "Soulcrafting Altar",
                "将 Empty Soul 带至对应属性/法术祭坛通过 Soulcrafting 制作，用于施放萨满法术与传送。",
                "Crafted from Empty Souls at matching Soulcrafting altars; consumed by Shaman combat & teleport spells.",
                "../guides/shaman-skills.html", "查看制魂与萨满法术指南 →", "Soulcrafting & Shaman Guide →",
            )
        if "essence of " in low or "charm of " in low or "talisman" in low:
            return (
                "元素秘境前置 / 制作与掉落", "Elemental Well / Craft & Drop",
                "用于解锁或进入对应属性秘境（Well of Plains / Mirages / Mire）与仪式玩法的消耗/通行道具。",
                "Entry/ritual item used to access elemental Wells (Plains, Mirages, Mire) and rituals.",
                "../guides/dungeons.html", "查看地牢与秘境攻略 →", "Dungeons Guide →",
            )
        return (
            "野外 Zee / 副本素材掉落", "Wild Zee / Dungeon Material",
            "击败野外 Zee 或通关副本概率掉落的素材，多用于草药学（Herbalism）炼药副料或任务提交。",
            "Material dropped by wild Zees or dungeons, commonly used as secondary Herbalism brewing ingredients or quest items.",
            "../guides/life-skills.html", "查看炼药与生活技能指南 →", "Herbalism & Life Skills Guide →",
        )
    if cat_id == "recipes_keys":
        if "recipe" in low:
            return (
                "5v5 暗影地牢掉落", "5v5 Umbra Dungeon Drop",
                "通关 5v5 暗影地牢（Stronghold of Umbra）概率掉落的装备锻造图纸（消耗后学会对应配方，亦可交易）。",
                "Crafting recipe dropped in 5v5 Stronghold of Umbra (consumed on use; also tradeable).",
                "../guides/umbra.html", "查看 5v5 暗影地牢攻略 →", "5v5 Umbra Guide →",
            )
        if "umbra" in low:
            return (
                "暗影地牢前置任务", "Umbra Unlock Quest",
                "解锁 5v5 暗影地牢（Stronghold of Umbra）入口的石板碎片/合成凭证。",
                "Tablet piece / key used to unlock access to 5v5 Stronghold of Umbra.",
                "../guides/umbra.html", "查看 5v5 暗影地牢攻略 →", "5v5 Umbra Guide →",
            )
        return (
            "主线战役任务获取", "Main Campaign Quest",
            "推进主线三章任务（The Well / The Ship / The Wicker）时收集的图腾碎片与副本钥匙。",
            "Totem piece or dungeon key collected while progressing Main Campaign Parts 1–3.",
            "../quests/main-campaign.html", "查看主线战役三章攻略 →", "Main Campaign Guide →",
        )

    # 4. Lootpods, Hoarder Relics, Quest Misc, Social Emotes
    if prop_group == "lootpods_relics":
        if item_type == "Lootpod" or "lootpod" in low or "chest" in low:
            return (
                f"{collection} 盲盒 / 二级市场", f"{collection} Lootpod / Market",
                f"出自 {collection} 系列的官方盲盒/宝箱，可在游戏内或链上开启，现主要通过二级市场流通。",
                f"Official lootbox / chest from the {collection} collection; available via secondary markets.",
                "../economy/index.html", "查看市场与经济指南 →", "Market & Economy Guide →",
            )
        return (
            "地牢掉落 (卖 The Hoarder 换 Spirit)", "Dungeon Drop (Sell to The Hoarder)",
            "通关各类地牢掉落的古董遗物，前往村庄或野外据点的 NPC The Hoarder 出售换取 Spirit（按萨满收藏家段位享 +10%～+100% 加成）。",
            "Dungeon relic sold to The Hoarder NPC for Spirit (scales +10% to +100% with Shaman Collector Rank).",
            "../economy/index.html", "查看商人收购与打金指南 →", "Hoarder & Economy Guide →",
        )
    if prop_group == "recipes_quest":
        return (
            "主线 / 支线任务道具", "Main / Side Quest Item",
            "在主线战役或经典支线任务推进中收集、修复或提交的专属任务物品。",
            "Quest item collected, repaired, or turned in during Main Campaign or side quests.",
            "../quests/index.html", "查看全部任务攻略汇总 →", "All Quests Guide →",
        )
    if item_type in ("Social", "Victory Emote"):
        return (
            f"{collection} 收藏 / 市场", f"{collection} / Market",
            f"出自 {collection} 合集或赛季荣誉奖励的表情/胜利动作，可用于大世界互动或战斗结算展示。",
            f"Social or victory emote from {collection} or seasonal achievements.",
            "../economy/index.html", "查看市场与收藏指南 →", "Market Guide →",
        )
    return (
        "社区 / 合作活动纪念", "Community / Partner Event",
        "社区联动或合作活动纪念凭证物品。",
        "Community or partner collaboration token / collectible.",
        "", "", "",
    )

_SLOT_OVERRIDES: dict[str, str] = {
    "100120001": "pants",
    "100120004": "mask",
    "100120005": "shirt",
    "100220071": "shirt",
    "100420013": "shirt",
    "100620000": "offhand",
    "100730004": "offhand",
    "100730005": "offhand",
    "100730006": "offhand",
    "135200010": "weapon",
    "135200011": "offhand",
    "135300004": "weapon",
}


def _parse_stats_from_raw_desc(raw_desc: str) -> list[dict]:
    sm = re.search(r"Stats:\s*([^.]+)\.", raw_desc)
    if not sm:
        return []
    out: list[dict] = []
    for tok in (t.strip() for t in sm.group(1).split(",") if t.strip()):
        m = _STAT_TOKEN_RE.match(tok)
        if not m:
            continue
        raw_stat, raw_val, pct_sign = m.groups()
        stat = _STAT_CANON_MAP[raw_stat.lower()]
        num = float(raw_val)
        val: int | float = int(num) if num.is_integer() else num
        out.append({"stat": stat, "unit": "pct" if pct_sign else "flat", "value": val})
    out.sort(key=lambda r: (_STAT_ORDER.get(r["stat"], 99), 0 if r["unit"] == "flat" else 1))
    return out


def _extract_flavor_from_raw_desc(item_id: str, raw_desc: str) -> str:
    if item_id in ITEM_DESC_OVERRIDES:
        return ""
    text = raw_desc
    text = re.sub(r"\s*Set [Bb]onus:\s*.*$", "", text)
    text = re.sub(r"\s*Special(?:\s*\([^)]*\))?:\s*.*$", "", text)
    text = re.sub(r"\s*Stats:\s*[^.]+\.", "", text)
    text = re.sub(r"\s*（1\.21\.2 实盘：.*?）", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    if text in ("Zeeverse in-game item.", ""):
        return ""
    return text


def _infer_equipment_slot(item_id: str, name: str, raw_gear_slots: dict[str, str]) -> str:
    if item_id in _SLOT_OVERRIDES:
        return _SLOT_OVERRIDES[item_id]
    if item_id in raw_gear_slots:
        return raw_gear_slots[item_id]
    n = name.lower()
    if any(w in n for w in ("mask", "hat", "plank", "the stomp")):
        return "mask"
    if any(w in n for w in ("top", "cape", "poncho", "jabot", "vest", "vines", "harness", "shell", "chestplate", "tunic", "shoulderpads", "ladder", "trim", "rope")):
        return "shirt"
    if any(w in n for w in ("bottom", "skirt", "shorts", "pants", "sack", "kilt", "legplates", "pads", "leggings", "woolies", "leaflet", "trousers", "sarong", "loincloth")):
        return "pants"
    if any(w in n for w in ("staff", "wand", "mace", "claw", "fang")):
        return "weapon"
    if any(w in n for w in ("shield", "bone", "light")):
        return "offhand"
    if "ring" in n:
        return "ring"
    if "necklace" in n or "neklace" in n:
        return "necklace"
    if "bag" in n:
        return "bag"
    return ""


def _extract_stats_clause(raw_desc: str) -> str:
    m = re.search(r"(Stats:\s*[^.]+\.)", raw_desc)
    return m.group(1).strip() if m else ""


def _sync_live_item_desc(item_id: str, raw_desc: str, gear_data: dict) -> str:
    if item_id in ITEM_DESC_OVERRIDES:
        return ITEM_DESC_OVERRIDES[item_id]
    key_by_id = {g["item_id"]: g for g in gear_data.get("key_items") or [] if g.get("item_id")}
    if item_id in _REBALANCED_KEY_ITEM_KEEP_STATS and item_id in key_by_id:
        g = key_by_id[item_id]
        keep_stats = _REBALANCED_KEY_ITEM_KEEP_STATS[item_id]
        stats_part = _extract_stats_clause(raw_desc) if keep_stats else ""
        live_part = f"Live v{g['patch']}+: {g['effect_en']}"
        return f"{stats_part} {live_part}".strip()
    for s in gear_data.get("sets") or []:
        if s["name"] in _REBALANCED_SET_KEEP_STATS and item_id in (s.get("item_ids") or []):
            keep_stats = _REBALANCED_SET_KEEP_STATS[s["name"]]
            stats_part = _extract_stats_clause(raw_desc) if keep_stats else ""
            live_part = f"Part of {s['name']}. Live v1.21.0+: {s['effect_en']}"
            return f"{stats_part} {live_part}".strip()
    return raw_desc


def export_items(source_root: Path, gear_data: dict) -> dict:
    src = source_root / "data" / "npc_kb" / "03_mechanics" / "official_items_encyclopedia.md"
    lines = src.read_text(encoding="utf-8-sig").splitlines()

    slot_norm = {
        "mask": "mask",
        "shirt": "shirt",
        "pants": "pants",
        "rightHandItem": "weapon",
        "leftHandItem": "offhand",
        "ring": "ring",
        "neckless": "necklace",
    }
    raw_gear_slots: dict[str, str] = {}
    gear_catalog_path = source_root / "develop/sprint-0/doc/SAGE/Zee通用战斗策略/普攻拟合/技能覆盖/gear_catalog.json"
    if gear_catalog_path.is_file():
        raw_gear = json.loads(gear_catalog_path.read_text(encoding="utf-8"))
        for code, row in raw_gear.items():
            if row.get("slot"):
                raw_gear_slots[str(code)] = slot_norm.get(row["slot"], row["slot"])

    set_by_item_id: dict[str, dict] = {}
    for s in gear_data.get("sets") or []:
        for iid in s.get("item_ids") or []:
            set_by_item_id[str(iid)] = s

    items: list[dict] = []
    cur_cat = ("other", "Other", "其他")
    categories_seen: dict[str, dict] = {}
    for line in lines:
        if line.startswith("## "):
            heading = line[3:].strip()
            matched = ("other", "Other", "其他")
            for prefix, info in CATEGORY_MAP.items():
                if heading.startswith(prefix):
                    matched = info
                    break
            cur_cat = matched
            continue
        m = ITEM_LINE.match(line.strip())
        if not m:
            continue
        name, item_id, meta_raw, raw_desc = (g.strip() for g in m.groups())
        name = re.sub(r"\s*\(TREASURE_FRAGMENT_\d+\)", "", name).strip()
        desc = _sync_live_item_desc(item_id, raw_desc, gear_data)
        meta_parts = [p.strip() for p in meta_raw.split("|")]
        if len(meta_parts) >= 3:
            rarity, item_type, collection = meta_parts[0], meta_parts[1], meta_parts[2]
        elif len(meta_parts) == 2:
            rarity, item_type, collection = "Common", meta_parts[0], meta_parts[1]
        else:
            rarity, item_type, collection = "Common", meta_parts[0], "Zee Items"
        cat_id, cat_en, cat_zh = cur_cat
        if item_id in _EXTRA_EQUIPMENT_SLOTS:
            cat_id, cat_en, cat_zh = ("equipment", "Equipment & Cosmetics", "穿戴装备与饰品")
        categories_seen.setdefault(cat_id, {"id": cat_id, "en": cat_en, "zh": cat_zh, "count": 0})
        categories_seen[cat_id]["count"] += 1

        name = _LIVE_ITEM_NAME_OVERRIDES.get(item_id, name)
        rarity = _LIVE_ITEM_RARITY_OVERRIDES.get(item_id, rarity)
        item_type = _LIVE_ITEM_TYPE_OVERRIDES.get(item_id, item_type)
        entry: dict = {
            "id": item_id,
            "name": name,
            "rarity": rarity,
            "type": item_type,
            "collection": collection,
            "category": cat_id,
            "desc": desc,
        }
        if item_id in _ITEM_ZH_NAMES:
            entry["name_zh"] = _ITEM_ZH_NAMES[item_id]
        if cat_id == "equipment":
            slot = _EXTRA_EQUIPMENT_SLOTS.get(item_id) or _infer_equipment_slot(item_id, name, raw_gear_slots)
            if slot:
                entry["slot"] = slot
        else:
            entry["prop_group"] = _classify_prop_group(item_id, cat_id, item_type, name, raw_desc)
        stats = (
            list(_LIVE_ITEM_STATS_OVERRIDES[item_id])
            if item_id in _LIVE_ITEM_STATS_OVERRIDES
            else _parse_stats_from_raw_desc(raw_desc)
        )
        if stats:
            entry["stats"] = stats
        elif item_id in _STATS_PENDING_IDS:
            entry["stats_pending"] = True
        flavor = _extract_flavor_from_raw_desc(item_id, raw_desc)
        if flavor:
            entry["flavor"] = flavor
        if item_id in _ITEM_SPECIAL_EFFECTS:
            sp_en, sp_zh = _ITEM_SPECIAL_EFFECTS[item_id]
            entry["special_en"] = sp_en
            entry["special_zh"] = sp_zh
        set_obj = set_by_item_id.get(item_id)
        if set_obj:
            entry["set_id"] = set_obj["id"]
            entry["set_name"] = set_obj["name"]
            entry["set_zh"] = set_obj["zh"]
            entry["set_bonus_en"] = set_obj["effect_en"]
            entry["set_bonus_zh"] = set_obj["effect_zh"]
        if item_id in _ITEM_BALANCE_NOTES:
            bn_en, bn_zh = _ITEM_BALANCE_NOTES[item_id]
            entry["balance_note_en"] = bn_en
            entry["balance_note_zh"] = bn_zh
        src_s_zh, src_s_en, src_zh, src_en, g_href, g_zh, g_en = _resolve_item_source(
            item_id, name, cat_id, entry.get("prop_group", ""), item_type, collection, entry.get("set_id", "")
        )
        entry["source_short_zh"] = src_s_zh
        entry["source_short_en"] = src_s_en
        entry["source_zh"] = src_zh
        entry["source_en"] = src_en
        if g_href:
            entry["source_guide"] = {"href": g_href, "zh": g_zh, "en": g_en}
        if item_id in _AMA_ITEM_DROP_RATES:
            entry["drop_rates"] = _AMA_ITEM_DROP_RATES[item_id]
        items.append(entry)

    prop_counts: dict[str, int] = {}
    for it in items:
        pg = it.get("prop_group")
        if pg:
            prop_counts[pg] = prop_counts.get(pg, 0) + 1
    prop_groups = [
        {"id": gid, "emoji": em, "zh": zh, "en": en, "count": prop_counts.get(gid, 0)}
        for gid, em, zh, en in _PROP_GROUPS_META
        if prop_counts.get(gid, 0) > 0
    ]

    return {
        "verified_patch": "1.21.2",
        "verified_date": "2027-01-01",
        "count": len(items),
        "equipment_count": sum(1 for it in items if it["category"] == "equipment"),
        "props_count": sum(1 for it in items if it["category"] != "equipment"),
        "categories": list(categories_seen.values()),
        "prop_groups": prop_groups,
        "items": items,
    }


def _gear_slug(prefix: str, name: str) -> str:
    return prefix + "-" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def export_gear() -> dict:
    sets = [
            {
                "name": "Pacha Set",
                "zh": "帕查套（火系）",
                "item_ids": ["100220029", "100220030", "100220028"],
                "pieces": "Mask / Top / Bottoms (2pc Top+Bottom activates set bonus)",
                "pieces_zh": "面具 / 上衣 / 裤子（衣裤 2 件即可激活套装效果）",
                "effect_en": "Fire Tribe Zees gain +40% DMG while above 80% HP (> 80%). Drops immediately once HP falls below threshold.",
                "effect_zh": "火系 Zee 在 HP > 80% 时获得 +40% 伤害；一旦跌破 80% 当回合即失效。",
                "text_lag": False,
                "note_en": "Core world boss & fire PvE DPS set; pair with full-HP reserve swaps to preserve the > 80% HP threshold.",
                "note_zh": "火队打世界 Boss 与高伤 PvE 的核心套装；掉血破 80% 时善用满血替补零回合换宠保加成。",
            },
            {
                "name": "Uwatsi Set",
                "zh": "乌瓦齐套（水系）",
                "item_ids": ["100220027", "100220025", "100220026"],
                "pieces": "Mask / Top / Bottoms",
                "pieces_zh": "面具 / 上衣 / 裤子",
                "effect_en": "Water Tribe Zees gain +40% DMG while above 80% HP (> 80%). v1.21.0 reworked piece stats to +30% DEF (removed ATK penalty) and -10 SPD per piece.",
                "effect_zh": "水系 Zee 在 HP > 80% 时 +40% 伤害。1.21.0 改为每件 +30% DEF（移除减攻惩罚），每件 -10 SPD。",
                "text_lag": False,
                "note_en": "v1.21.0 reworked piece stats to +24 DEF, +30% DEF, -10 SPD (removed ATK penalty).",
                "note_zh": "1.21.0 已重做单件属性为 +24 DEF、+30% DEF、-10 SPD（移除减攻惩罚）。",
            },
            {
                "name": "Ullumi Set",
                "zh": "乌鲁米套（草系）",
                "item_ids": ["100220032", "100220033", "100220031"],
                "pieces": "Mask / Top / Bottoms",
                "pieces_zh": "面具 / 上衣 / 裤子",
                "effect_en": "Grass Tribe Zees gain +40% DMG while above 80% HP (> 80%).",
                "effect_zh": "草系 Zee 在 HP > 80% 时获得 +40% 伤害。",
                "text_lag": False,
                "note_en": "Matches Pacha and Uwatsi threshold logic for Grass attackers like Taka and Shukti.",
                "note_zh": "与帕查套相同血线机制，适合 Taka、Shukti 等草系输出。",
            },
            {
                "name": "Soulkeeper Set",
                "zh": "灵魂守望者套",
                "item_ids": ["100220085", "100220086", "100220084"],
                "pieces": "Mask (+20% Heal + 50% overheal shield) / Top (+20% Shield) / Bottoms",
                "pieces_zh": "面具（治疗+20%且溢出50%转盾）/ 上衣（护盾+20%）/ 裤子",
                "effect_en": "v1.21.0 update: Team-wide once-per-battle lethal save restores 10% max HP (down from 50%) after stun and no longer resets cooldowns (Soulkeeper's Bottom retains its separate 8% per-round cooldown reset).",
                "effect_zh": "1.21.0 更新：全队共享一次濒死免死，眩晕后回复 10% 最大 HP（原 50%），且免死不再重置技能冷却（裤子单件仍保留每轮 8% 概率重置冷却）。",
                "text_lag": False,
                "note_en": "v1.21.0 adjusted the team-wide lethal save to 10% max HP without resetting cooldowns (Bottoms retain their 8% per-round reset).",
                "note_zh": "1.21.0 将全队免死回复调整为 10% 最大 HP 且不重置冷却（裤子单件仍保留每轮 8% 概率重置）。",
            },
            {
                "name": "Foxblossom Set",
                "zh": "狐花套",
                "item_ids": ["100740001", "100740002", "100740003"],
                "pieces": "Top / Bottoms (+Mask cosmetic)",
                "pieces_zh": "上衣 / 裤子",
                "effect_en": "v1.21.0 rework: Grants your Zees a 10% chance to dodge enemy abilities (replaced old dodge-cooldown-reduction).",
                "effect_zh": "1.21.0 重做：己方 Zee 有 10% 概率闪避敌方技能（取代旧版闪避 20% 减冷却）。",
                "text_lag": False,
                "note_en": "v1.21.0 reworked the set bonus to a 10% chance to dodge enemy abilities.",
                "note_zh": "1.21.0 已将套装效果重做为 10% 概率闪避敌方技能。",
            },
            {
                "name": "Umbra Set",
                "zh": "暗影套",
                "item_ids": ["100730001", "100730002", "100730003"],
                "pieces": "Simulacrum Umbra Mask / Top / Bottoms",
                "pieces_zh": "暗影面具 / 上衣 / 裤子",
                "effect_en": "Gains +5% Lifesteal per 20% HP missing (5% -> 25%), stacking independently with Celestial Mask's flat 20% Lifesteal.",
                "effect_zh": "每损失 20% 血量提供 +5% 吸血（最高 25%），可与 Celestial Mask 固定 20% 吸血叠加。",
                "text_lag": False,
                "note_en": "Recipes drop from 5v5 Stronghold of Umbra. Same dungeon series also drops the standalone off-hand Ceremonial Shield (see the Equipment tab).",
                "note_zh": "图纸产自 5v5 暗影地牢（Stronghold of Umbra）；同系列还掉落独立副手盾牌 Ceremonial Shield（不计入 3 件套，详见「全部装备」页签）。",
            },
            {
                "name": "Mainframe Set",
                "zh": "主机套",
                "item_ids": ["100120008", "100120009", "100120006"],
                "pieces": "Mask (+7% ATK/round) / Top (+7% DEF/round) / Bottom (+8 SPD/round), max 3 stacks",
                "pieces_zh": "面具每轮+7%攻 / 上衣每轮+7%防 / 裤子每轮+8速（最高3层）",
                "effect_en": "At max stacks, triggers team-wide AoE Overload damage each round. v1.21.0 halved Overload AoE damage.",
                "effect_zh": "满层后每回合初触发全队群伤；1.21.0 已将满层 Overload 群伤减半。",
                "text_lag": False,
                "note_en": "From Curve: The 4th Dimension collection.",
                "note_zh": "出自 Curve 联动合集，长线叠层向。",
            },
            {
                "name": "Bird Person Set",
                "zh": "鸟人套",
                "item_ids": ["100420026", "100420027", "100420028"],
                "pieces": "Bird Person pieces",
                "pieces_zh": "鸟人套装部件",
                "effect_en": "+10% DMG when your active team has no duplicate elements.",
                "effect_zh": "出战队伍无重复属性时全队获得 +10% 伤害。",
                "text_lag": False,
                "note_en": "Popular budget starter transition set; Emberwing world boss in 2027 is planned to upgrade it.",
                "note_zh": "性价比极高的新手过渡套装；2027 年 Emberwing 世界 Boss 预计掉落羽毛用于升级此套。",
            },
            {
                "name": "Mawkin Set",
                "zh": "莫金套",
                "item_ids": ["100750001", "100750002", "100750003"],
                "pieces": "Utility Set",
                "pieces_zh": "功能性套装",
                "effect_en": "Unlocks teleportation to the Giant Candle.",
                "effect_zh": "解锁通往巨型蜡烛（Giant Candle）的传送功能。",
                "text_lag": False,
                "note_en": "Utility / event set.",
                "note_zh": "特殊功能型套装。",
            },
        ]
    key_items = [
            {
                "name": "The Mace of Souls",
                "zh": "灵魂钉头锤",
                "item_id": "100220042",
                "slot": "Main Hand",
                "slot_zh": "主手",
                "patch": "1.21.0",
                "effect_en": "+60% DMG vs targets below 50% HP (up from 40%); enemy healing reduction removed. Burn ticks also benefit.",
                "effect_zh": "对 50% 以下低血目标增伤 +60%（原 40%），移除减疗；灼烧同样受益。单目标世界 Boss 竞速最优主手。",
            },
            {
                "name": "The Shield of Souls",
                "zh": "灵魂之盾",
                "item_id": "100220041",
                "slot": "Off-Hand",
                "slot_zh": "副手",
                "patch": "1.21.0",
                "effect_en": "Reworked stats: +100 HP, +5% HP, +16 DMG, +5% DMG (DEF removed). Attacks cannot be naturally dodged (Blind/Stealth still apply).",
                "effect_zh": "1.21.0 改为 +100 HP、+5% HP、+16 DMG、+5% DMG（移除防御），保留普攻消除自然闪避。长线 PvE/世界 Boss 稳压号角。",
            },
            {
                "name": "Blossoming Wand of Huli Jing (Fox Staff)",
                "zh": "狐狸法杖（Fox Staff）",
                "item_id": "100740004",
                "slot": "Main Hand",
                "slot_zh": "主手",
                "patch": "1.21.0",
                "effect_en": "+100 HP, +5% HP, +16 DMG, +5% DMG. Basic attacks have 10% chance to deal +20% bonus hit and bounce (~22%) to another enemy.",
                "effect_zh": "+100 HP、+5% HP、+16 DMG、+5% DMG；普攻 10% 概率追加 20% 伤害并向另一敌人弹射约 22%。多目标副本/PvP 价值高。",
            },
            {
                "name": "Nina Wach'a",
                "zh": "号角（Nina Wach'a）",
                "item_id": "100620000",
                "slot": "Off-Hand",
                "slot_zh": "副手",
                "patch": "1.21.0",
                "effect_en": "0 base stats; alternates +25% DMG and +25% DEF each round (down from 30%). Stronger in short-burst PvP than high-%-buff PvE.",
                "effect_zh": "无基础面板，每回合交替 +25% 攻 / +25% 防（原 30%）。在短回合爆发 PvP 更有价值，高增伤长线 PvE 会被稀释。",
            },
            {
                "name": "Celestial Mask",
                "zh": "天体面具",
                "item_id": "100220061",
                "slot": "Mask",
                "slot_zh": "面具",
                "patch": "1.21.0",
                "effect_en": "+100 HP, +5% HP, +16 DMG, +5% DMG; flat 20% Lifesteal (independent of Umbra set).",
                "effect_zh": "+100 HP、+5% HP、+16 DMG、+5% DMG；固定 20% 吸血，可与暗影套叠加，世界 Boss 续航核心。",
            },
            {
                "name": "Anunnaki Mask",
                "zh": "阿努纳奇面具",
                "item_id": "100220063",
                "slot": "Mask",
                "slot_zh": "面具",
                "patch": "1.21.0",
                "effect_en": "+150 HP, +10% HP; caps single-action HP loss at 40% of max HP.",
                "effect_zh": "+150 HP、+10% HP；单次行动承受生命损失封顶 40%，防秒杀神装。",
            },
            {
                "name": "Judicator's Staff",
                "zh": "审判法杖",
                "item_id": "100730004",
                "slot": "Off-Hand",
                "slot_zh": "副手",
                "patch": "1.21.0",
                "effect_en": "Reworked: Equalizes HP across your team at the start of each round.",
                "effect_zh": "1.21.0 重做：每回合开始平分/拉平己方全队血量比例。",
            },
            {
                "name": "The Staff of Treasure",
                "zh": "宝藏法杖",
                "item_id": "100220040",
                "slot": "Main Hand",
                "slot_zh": "主手",
                "patch": "1.21.0",
                "effect_en": "Reworked: Basic attacks ignore 25% of target DEF.",
                "effect_zh": "1.21.0 重做：普攻无视目标 25% 防御（取代旧破盾增伤）。",
            },
            {
                "name": "Curve Llama Mask",
                "zh": "曲线羊驼面具",
                "item_id": "100120011",
                "slot": "Mask",
                "slot_zh": "面具",
                "patch": "1.21.0",
                "effect_en": "+50% XP gain in battles (trade-off: -100 HP / -25% HP, +16 ATK / +5% ATK / +10% Crit).",
                "effect_zh": "战斗经验获取 +50%（面板减血加攻暴），刷 The Wicker 练级神器。",
            },
            {
                "name": "Klein Staff",
                "zh": "克莱因法杖",
                "item_id": "100120010",
                "slot": "Main Hand",
                "slot_zh": "主手",
                "patch": "1.21.0",
                "effect_en": "Increases direct dungeon Spirit/VEE drops by +20% (does not boost selling relics at The Hoarder; farming focus).",
                "effect_zh": "提升地牢直接掉落的 Spirit 收益 +20%（不叠加 The Hoarder 卖遗物价格；偏日常刷图配置）。",
            },
            {
                "name": "The Claw",
                "zh": "利爪（The Claw）",
                "item_id": "100420029",
                "slot": "Weapon",
                "slot_zh": "武器",
                "patch": "1.21.0",
                "effect_en": "Reworked to +4% HP, +4% DEF, +4% DMG, +4 SPD (Crit removed).",
                "effect_zh": "1.21.0 改为 +4% HP、+4% DEF、+4% DMG 与 +4 SPD，移除暴击加成。",
            },
            {
                "name": "Sasquatch Mask",
                "zh": "大脚怪面具",
                "item_id": "100220062",
                "slot": "Mask",
                "slot_zh": "面具",
                "patch": "1.21.0",
                "effect_en": "Breaking an enemy shield boosts team DMG by 20% (up to 3x) and triggers a 40% ATK AoE explosion (up from 20%).",
                "effect_zh": "破盾叠全队 20% 增伤（最多 3 层），1.21.0 将破盾爆炸伤害由 20% 提升至 40% 攻击力。",
            },
            {
                "name": "Ceremonial Shield",
                "zh": "暗影礼仪盾（Umbra 系列副手）",
                "item_id": "100730005",
                "slot": "Off-Hand (Shield)",
                "slot_zh": "副手盾牌",
                "patch": "1.21.2",
                "effect_en": "Stronghold of Umbra series off-hand shield (standalone piece; not part of the 3pc Umbra Set bonus). Stats: +150 HP, +5% HP. Crafted from Ceremonial Shield Recipe dropped in 5v5 Umbra—an accessible, high-value survival shield.",
                "effect_zh": "5v5 暗影地牢（Stronghold of Umbra）同系列独立副手盾牌（不计入暗影 3 件套，由暗影副本掉落 Ceremonial Shield Recipe 制作）。属性：HP +150、HP +5%，平民与中阶续航非常实用的过渡副手盾。",
            },
        ]
    for s in sets:
        s["id"] = _gear_slug("set", s["name"])
    for g in key_items:
        g["id"] = _gear_slug("gear", g["name"])
    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-27",
        "sets": sets,
        "key_items": key_items,
    }


def export_xp_curve() -> dict:
    # Verified integer XP thresholds for Lv.5 -> Lv.50 (45 levels); Lv.50 -> 51 is Evolution, not XP.
    exact_levels = {
        5: 1083, 6: 1380, 7: 1703, 8: 2053, 9: 2430,
        10: 2836, 11: 3272, 12: 3739, 13: 4240, 14: 4775,
        15: 5347, 16: 5956, 17: 6606, 18: 7298, 19: 8033,
        20: 8815, 21: 9645, 22: 10527, 23: 11462, 24: 12452,
        25: 13502, 26: 14614, 27: 15790, 28: 17035, 29: 18350,
        30: 19741, 31: 21210, 32: 22762, 33: 24400, 34: 26128,
        35: 27951, 36: 29873, 37: 31900, 38: 34035, 39: 36285,
        40: 38655, 41: 41150, 42: 43777, 43: 46541, 44: 49449,
        45: 52508, 46: 55724, 47: 59106, 48: 62661, 49: 66396,
    }
    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-27",
        "exact_levels": {str(k): v for k, v in exact_levels.items()},
        "formula": {"a": 8407.40, "base": 1.04852, "b": -220.75, "c": -8460.66},
        "dungeons": [
            {"id": "wicker_14", "en": "The Wicker · F14 (Best · 1,120 XP)", "zh": "The Wicker · 14 层（推荐 · 1120 XP）", "xp": 1120, "sec": 18, "max_floor": 14},
            {"id": "ship_12", "en": "The Ship · F12 (Mid · 816 XP)", "zh": "The Ship · 12 层（816 XP）", "xp": 816, "sec": 18, "max_floor": 12},
            {"id": "slumber_60", "en": "Eternal Slumber · F60 (1,224 XP)", "zh": "经典地牢 · 60 层（1224 XP）", "xp": 1224, "sec": 95, "max_floor": 60},
            {"id": "umbra_18", "en": "Umbra 5v5 · F18 (1,110 XP)", "zh": "暗影 5v5 · 18 层（1110 XP）", "xp": 1110, "sec": 120, "max_floor": 30},
            {"id": "umbra_22", "en": "Umbra 5v5 · F22 (1,280 XP)", "zh": "暗影 5v5 · 22 层（1280 XP）", "xp": 1280, "sec": 125, "max_floor": 30},
            {"id": "umbra_27", "en": "Umbra 5v5 · F27 (1,590 XP)", "zh": "暗影 5v5 · 27 层（1590 XP）", "xp": 1590, "sec": 360, "max_floor": 30},
            {"id": "umbra_30", "en": "Umbra 5v5 · F30 (1,890 XP)", "zh": "暗影 5v5 · 30 层（1890 XP）", "xp": 1890, "sec": 540, "max_floor": 30},
        ],
    }


def export_elements(source_root: Path) -> dict:
    raw = json.loads((source_root / "data" / "reference" / "element-matchups.json").read_text(encoding="utf-8"))
    meta = [
        {"id": "fire", "en": "Fire", "zh": "火", "group": "base", "color": "#d9534f"},
        {"id": "grass", "en": "Grass", "zh": "草", "group": "base", "color": "#2f9e5b"},
        {"id": "water", "en": "Water", "zh": "水", "group": "base", "color": "#2b7de9"},
        {"id": "dark_matter", "en": "Dark Matter", "zh": "暗物质", "group": "rare", "color": "#7c4dff"},
        {"id": "astral", "en": "Astral", "zh": "星界", "group": "rare", "color": "#0097a7"},
        {"id": "radiant", "en": "Radiant", "zh": "光辉", "group": "rare", "color": "#d49b1a"},
        {"id": "neutral", "en": "Neutral", "zh": "无属性", "group": "neutral", "color": "#6b7d75"},
    ]
    return {
        "verified_patch": "1.21.2",
        "source": raw.get("source", "https://gamedocs.zeeverse.com/gameplay/zee"),
        "elements": meta,
        "strong_against": raw["strong_against"],
    }


def _build_traits(spec: tuple[tuple[str, int], ...]) -> list[dict]:
    return [{"stat": s, "level": lv} for s, lv in spec]


TRAIT_TEMPLATES: dict[str, dict] = {
    "2hp2def_5":   {"traits": _build_traits((("hp", 5), ("hp", 5), ("def", 5), ("def", 5))),       "zh": "2血2防 Lv.5",  "en": "2HP+2DEF L5"},
    "4hp_5":       {"traits": _build_traits((("hp", 5), ("hp", 5), ("hp", 5), ("hp", 5))),         "zh": "4血 Lv.5",     "en": "4HP L5"},
    "3dmg1spd_5":  {"traits": _build_traits((("dmg", 5), ("dmg", 5), ("dmg", 5), ("spd", 5))),     "zh": "3攻1速 Lv.5",  "en": "3DMG+1SPD L5"},
    "4dmg_5":      {"traits": _build_traits((("dmg", 5), ("dmg", 5), ("dmg", 5), ("dmg", 5))),     "zh": "4攻 Lv.5",     "en": "4DMG L5"},
    "2hp2def_10":  {"traits": _build_traits((("hp", 10), ("hp", 10), ("def", 10), ("def", 10))),   "zh": "2血2防 Lv.10", "en": "2HP+2DEF L10"},
    "2hp2dmg_10":  {"traits": _build_traits((("hp", 10), ("hp", 10), ("dmg", 10), ("dmg", 10))),   "zh": "2血2攻 Lv.10", "en": "2HP+2DMG L10"},
    "4hp_10":      {"traits": _build_traits((("hp", 10), ("hp", 10), ("hp", 10), ("hp", 10))),     "zh": "4血 Lv.10",    "en": "4HP L10"},
    "3dmg1spd_10": {"traits": _build_traits((("dmg", 10), ("dmg", 10), ("dmg", 10), ("spd", 10))), "zh": "3攻1速 Lv.10", "en": "3DMG+1SPD L10"},
    "4dmg_10":     {"traits": _build_traits((("dmg", 10), ("dmg", 10), ("dmg", 10), ("dmg", 10))), "zh": "4攻 Lv.10",    "en": "4DMG L10"},
    "2hp2dmg_20":  {"traits": _build_traits((("hp", 20), ("hp", 20), ("dmg", 20), ("dmg", 20))),   "zh": "2血2攻 Lv.20", "en": "2HP+2DMG L20"},
    "4hp_20":      {"traits": _build_traits((("hp", 20), ("hp", 20), ("hp", 20), ("hp", 20))),     "zh": "4血 Lv.20",    "en": "4HP L20"},
    "3dmg1spd_20": {"traits": _build_traits((("dmg", 20), ("dmg", 20), ("dmg", 20), ("spd", 20))), "zh": "3攻1速 Lv.20", "en": "3DMG+1SPD L20"},
    "2dmg2spd_20": {"traits": _build_traits((("dmg", 20), ("dmg", 20), ("spd", 20), ("spd", 20))), "zh": "2攻2速 Lv.20", "en": "2DMG+2SPD L20"},
    "4dmg_20":     {"traits": _build_traits((("dmg", 20), ("dmg", 20), ("dmg", 20), ("dmg", 20))), "zh": "4攻 Lv.20",    "en": "4DMG L20"},
}


def _bz(zid: str, role_zh: str, role_en: str, tpl: str | None = None, stage: str | None = None) -> dict:
    row: dict = {"id": zid, "role_zh": role_zh, "role_en": role_en}
    if stage:
        row["stage"] = stage
    if tpl:
        t = TRAIT_TEMPLATES[tpl]
        row["traits"] = t["traits"]
        row["traits_zh"] = t["zh"]
        row["traits_en"] = t["en"]
    return row


def export_builds() -> dict:
    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-30",
        "methodology": {
            "enemy_zh": "敌方为游戏内自动战斗（Heist 守军享 +20% 面板加成）；全页零神话 Zee（不强求市场几乎买不到的 Inti/Yutu/Karu/Sacred Inaji），入门与进阶档另保零稀缺创世传奇装备",
            "enemy_en": "Opponents run Auto-Play (Heist defenders get +20% stats); zero Mythic Zees across all builds (no virtually unbuyable Inti/Yutu/Karu/Sacred Inaji), and Entry & Mid also use zero scarce Legendaries",
            "player_zh": "每套 3v3 / 5v5 方案均同步对比「手操（有经验玩家思路：集火、控场与奶盾时机）」与「自动」两种模式（各 400–500 场同种子模拟）",
            "player_en": "Every 3v3 / 5v5 build compares Manual (experienced player focus & skill timing) vs Auto side-by-side (400–500 matched runs each)",
            "mulcher_zh": "Mulcher 为强制自动（无法手选技能），按单宠上场与零回合切宠规则每套模拟 300 场",
            "mulcher_en": "Mulcher forces 1-Zee Auto (no manual skill picks), simulated 300 runs per build with zero-turn swaps",
        },
        "modes": [
            {
                "id": "dungeons",
                "zh": "地牢推图 & 练级",
                "en": "Dungeons & Leveling",
                "desc_zh": "对比「手操 vs 自动」胜率与回合数：Lv.50 主线白送稳推、蛋池速刷/半自动、Lv.76 零传奇暗影 5v5 与 Lv.86 零神话高阶速推。",
                "desc_en": "Manual vs Auto win rates & turns: Lv.50 Free Starter 3v3, Fast/Semi-Auto Taka 3v3, Lv.76 Zero-Legendary Umbra 5v5 & Lv.86 Zero-Mythic Endgame.",
            },
            {
                "id": "mulcher",
                "zh": "世界 Boss · Mulcher",
                "en": "World Boss · Mulcher",
                "desc_zh": "强制自动（无法手选技能），靠零回合切宠：零传奇平民 2 波单杀、暗影自制吸血套 88% 一波单杀与高阶 Pacha 竞速。",
                "desc_en": "Forced 1-Zee Auto (zero-turn swaps only): Zero-Legendary 2-wave solo, craftable Umbra 88% 1-shot & scarce Pacha speed race.",
            },
            {
                "id": "heist_attack",
                "zh": "Heist 进攻 (3v3)",
                "en": "Heist Attack (3v3)",
                "desc_zh": "覆盖稳血控盾、速战清增益、进阶纯蛋池、进阶浪人 84.8% 与高阶零神话顶配——挂自动进攻胜率暴跌 54%–63%，强烈建议手操集火！",
                "desc_en": "Covers Control Tank, Fast Dispel, Mid Standard-Pool, Mid Ronin (84.8%) & Zero-Mythic Endgame—Auto raids drop 54%–63% WR, so always play manually!",
            },
            {
                "id": "heist_defense",
                "zh": "Heist 防守 (3v3)",
                "en": "Heist Defense (3v3)",
                "desc_zh": "守库在游戏内固定为自动托管 (+20%)，提供平民快攻、进阶纯蛋池 74.8%、进阶浪人反伤、高阶浪人灵魂盾与双 Matoka 极速号角 5 套零神话防阵。",
                "desc_en": "Vault defense is always Auto (+20%) in-game: 5 zero-Mythic setups from Budget Pressure and Mid Standard-Pool (74.8%) to Endgame Ronin Shield & 2×Matoka Nina Burst.",
            },
        ],
        "builds": [
            # ==================== MODE 1: DUNGEONS ====================
            {
                "id": "dungeon-entry",
                "mode": "dungeons",
                "tier": "entry",
                "tier_zh": "入门 · 白送稳推",
                "tier_en": "Entry · Free Starter",
                "title_zh": "主线白送三宠 3v3 稳推队（Lv.50 一阶 · Drax + Zoomba + Chomp）",
                "title_en": "Free Story Triad 3v3 Safe Clear (Lv.50 Evo1 · Drax + Zoomba + Chomp)",
                "summary_zh": "零孵化门槛，直接用主线第一章送齐的 Zoomba + Chomp + Drax 配鸟人套 + 利爪 + 礼仪盾，越级手操极稳（想挂机或提速看下一套 Taka 速刷队）。",
                "summary_en": "Zero extra hatching: uses the exact free Part-1 trio (Zoomba + Chomp + Drax) with Bird Set + The Claw + Ceremonial Shield—rock-solid manually (see Taka below for faster/Auto farming).",
                "evidence": {
                    "win_rate_zh": "手操 95.8% · 自动 54.3%",
                    "win_rate_en": "Manual 95.8% · Auto 54.3%",
                    "metric_zh": "手操 53.6 手 · 自动 62.2 手",
                    "metric_en": "Manual 53.6t · Auto 62.2t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "95.8% (383/400)", "value_en": "95.8% (383/400)", "detail_zh": "53.6 手 · 2.89/3 存活", "detail_en": "53.6t · 2.89/3 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "54.3% (217/400)", "value_en": "54.3% (217/400)", "detail_zh": "62.2 手 · 2.65/3 存活", "detail_en": "62.2t · 2.65/3 alive"},
                    ],
                    "benchmark_zh": "Lv.50 一阶 + Lv.5 词条 vs 4 组 Lv.56–57 3v3 关卡（各模拟 100 场）",
                    "benchmark_en": "Lv.50 Evo1 + Lv.5 Traits vs 4× Lv.56–57 3v3 waves (100 runs each)",
                    "sim_preset": "build_dungeon_entry",
                },
                "zees": [
                    _bz("drax", "草·嘲讽格挡坦（主线白送）", "Grass · Taunt Block Tank (Free Quest)", "2hp2def_5", "evo1"),
                    _bz("zoomba", "火·群奶净化核", "Fire · AoE Heal/Cleanse", "4hp_5", "evo1"),
                    _bz("chomp", "水·首跳点晕主C", "Water · Stun Main DPS", "3dmg1spd_5", "evo1"),
                ],
                "gear": [
                    {"id": "100420026", "label_zh": "鸟人面具（混色+10%伤）", "label_en": "Bird Person Mask (+10% mixed)"},
                    {"id": "100420027", "label_zh": "鸟人上衣", "label_en": "Bird Person Top"},
                    {"id": "100420028", "label_zh": "鸟人裤子", "label_en": "Bird Person Bottoms"},
                    {"id": "100420029", "label_zh": "The Claw（+4%血防攻/+4速）", "label_en": "The Claw (+4% HP/DEF/DMG & +4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（HP+150/+5%）", "label_en": "Ceremonial Shield (+150/+5% HP)"},
                ],
                "tips_zh": [
                    "草+火+水不重色触发鸟人套 +10% 增伤：手操 95.8% / 自动 54.3%，远超无套装 $2 蓝装对照组（手操 35.3% / 自动 0.8%）；纯裸装自动更是 0.0%。",
                    "没有词条也能越级：完全 0 词条时手操仍有 92.5%（57.8 手），但自动会跌到 37.8%——建议优先按下方推荐点到 Lv.5 词条。",
                    "后排空位留给未满级宠白嫖全额经验；首只 15 万 Gold 进化优先留给 Zoomba 或 Chomp。",
                ],
                "tips_en": [
                    "Grass+Fire+Water activates Bird Person +10% DMG (Manual 95.8% / Auto 54.3%), crushing non-set $2 Rare gear (Manual 35.3% / Auto 0.8%) and naked gear (Auto 0.0%).",
                    "Zero-trait viable too: even with 0 traits, manual play clears 92.5% (57.8t), though Auto drops to 37.8%—leveling the Lv.5 traits below adds big comfort.",
                    "Seat trainees in spare backline slots for full XP; save your first 150k Gold evo for Zoomba or Chomp.",
                ],
            },
            {
                "id": "dungeon-entry-speed",
                "mode": "dungeons",
                "tier": "entry",
                "tier_zh": "入门 · 速刷 / 半自动",
                "tier_en": "Entry · Speed / Semi-Auto",
                "title_zh": "平民鸟人三系速刷队（Lv.50 一阶 · Taka + Zoomba + Chomp）",
                "title_en": "Budget Bird-Set Speed Farm 3v3 (Lv.50 Evo1 · Taka + Zoomba + Chomp)",
                "summary_zh": "孵出常规草宠 Taka 后替换 Drax：手操同样 95.5% 但提速 24%（仅 40.8 手），挂自动胜率暴涨 +12.2% 至 66.5%，刷 The Wicker 14 层效率首选。",
                "summary_en": "Swap free Drax for standard-pool Grass Taka: same 95.5% Manual clear 24% faster (40.8t) and +12.2% higher Auto WR (66.5%)—top choice for fast The Wicker F14 grinding.",
                "evidence": {
                    "win_rate_zh": "手操 95.5% · 自动 66.5%",
                    "win_rate_en": "Manual 95.5% · Auto 66.5%",
                    "metric_zh": "手操 40.8 手 · 自动 47.9 手",
                    "metric_en": "Manual 40.8t · Auto 47.9t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "95.5% (382/400)", "value_en": "95.5% (382/400)", "detail_zh": "40.8 手 · 2.83/3 存活", "detail_en": "40.8t · 2.83/3 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "66.5% (266/400)", "value_en": "66.5% (266/400)", "detail_zh": "47.9 手 · 2.57/3 存活", "detail_en": "47.9t · 2.57/3 alive"},
                    ],
                    "benchmark_zh": "Lv.50 一阶 + Lv.5 词条 vs 4 组 Lv.56–57 3v3 关卡（各模拟 100 场）",
                    "benchmark_en": "Lv.50 Evo1 + Lv.5 Traits vs 4× Lv.56–57 3v3 waves (100 runs each)",
                    "sim_preset": "build_dungeon_entry_speed",
                },
                "zees": [
                    _bz("taka", "草·群攻清增益+护盾增攻", "Grass · AoE Dispel + Shield ATK", "3dmg1spd_5", "evo1"),
                    _bz("zoomba", "火·群奶净化稳血线", "Fire · AoE Heal/Cleanse", "4hp_5", "evo1"),
                    _bz("chomp", "水·首跳点晕+潜影点杀", "Water · Stun + Stealth Burst", "3dmg1spd_5", "evo1"),
                ],
                "gear": [
                    {"id": "100420026", "label_zh": "鸟人面具（混色+10%伤）", "label_en": "Bird Person Mask (+10% mixed)"},
                    {"id": "100420027", "label_zh": "鸟人上衣", "label_en": "Bird Person Top"},
                    {"id": "100420028", "label_zh": "鸟人裤子", "label_en": "Bird Person Bottoms"},
                    {"id": "100420029", "label_zh": "The Claw（+4%血防攻/+4速）", "label_en": "The Claw (+4% HP/DEF/DMG & +4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（HP+150/+5%）", "label_en": "Ceremonial Shield (+150/+5% HP)"},
                ],
                "tips_zh": [
                    "对比白送 Drax 队：手操回合数从 53.6 手砍到 40.8 手（快近四分之一），挂自动胜率更是从 54.3% 跳到 66.5%（快 14 手）。",
                    "如果纯想挂自动刷本：还可以把 Zoomba 换成火系叠盾坦 Hotpot（Taka+Hotpot+Chomp 自动可达 71.0% / 49.3 手，手操 93.8%）。",
                    "切勿把 Taka 和 Drax 同队上场，双草重色会直接让鸟人套 +10% 增伤失效！这套 3 宠升满后还能无缝衔接 Heist 进攻。",
                ],
                "tips_en": [
                    "Compared to the free Drax triad: cuts manual clears from 53.6t to 40.8t (~24% faster) and lifts Auto WR from 54.3% to 66.5%.",
                    "Pure AFK farming twist: swapping Zoomba for Hotpot (Taka+Hotpot+Chomp) pushes Auto WR even higher to 71.0% (49.3t) at 93.8% Manual.",
                    "Never pair Taka and Drax together—duplicate Grass disables Bird Person +10%! These 3 Zees also carry straight into Heist Offense.",
                ],
            },
            {
                "id": "dungeon-mid",
                "mode": "dungeons",
                "tier": "mid",
                "tier_zh": "进阶 · 零传奇 5v5",
                "tier_en": "Mid · Zero-Leg 5v5",
                "title_zh": "零传奇暗影自制 5v5 满员推图队（Simulacrum Umbra + 利爪礼仪盾）",
                "title_en": "Zero-Legendary Craftable Umbra 5v5 Squad (100% Clear)",
                "summary_zh": "完全无需昂贵传奇装：穿 5v5 暗影副本掉落图纸自制的 Simulacrum Umbra 3 件套 + 礼仪盾 + 利爪，手操与自动都能跨 6–8 级 100% 稳通。",
                "summary_en": "Zero scarce Legendaries needed: craftable 5v5 Umbra 3pc + Ceremonial Shield + The Claw clears over-level Lv.82–84 Umbra waves 100% on both Manual and Auto.",
                "evidence": {
                    "win_rate_zh": "手操 100.0% · 自动 100.0%",
                    "win_rate_en": "Manual 100.0% · Auto 100.0%",
                    "metric_zh": "手操 61.0 手 · 自动 74.0 手",
                    "metric_en": "Manual 61.0t · Auto 74.0t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "100.0% (400/400)", "value_en": "100.0% (400/400)", "detail_zh": "61.0 手 · 5.00/5 满员", "detail_en": "61.0t · 5.00/5 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "100.0% (400/400)", "value_en": "100.0% (400/400)", "detail_zh": "74.0 手 · 4.92/5 存活", "detail_en": "74.0t · 4.92/5 alive"},
                    ],
                    "benchmark_zh": "Lv.76 零传奇暗影套 vs 4 组 Lv.82–84 暗影 5v5 精英波次（各模拟 100 场）",
                    "benchmark_en": "Lv.76 Zero-Legendary Umbra vs 4× Lv.82–84 Umbra 5v5 elite waves (100 runs each)",
                    "sim_preset": "build_dungeon_mid",
                },
                "zees": [
                    _bz("drax", "Draxotl 嘲讽爆盾主坦", "Draxotl Taunt Shield Tank", "2hp2def_10"),
                    _bz("zoomba", "Zuulu 群奶净化+盲烧", "Zuulu Heal/Cleanse + Burn", "4hp_10"),
                    _bz("rako", "Rakoru 潜影转全体爆发（无 Rako 换 Gongo/Hotpot）", "Rakoru Stealth AoE (Alt: Gongo/Hotpot)", "3dmg1spd_10"),
                    _bz("chomp", "Crunch 点晕+潜影点杀", "Crunch Stun + Burst", "3dmg1spd_10"),
                    _bz("taka", "Tonka 群体清增益输出", "Tonka AoE Dispel DPS", "3dmg1spd_10"),
                ],
                "gear": [
                    {"id": "100730001", "label_zh": "Simulacrum Umbra 面具（暗影图纸自制）", "label_en": "Simulacrum Umbra Mask (Craftable)"},
                    {"id": "100730002", "label_zh": "Simulacrum Umbra 上衣（失血递增吸血）", "label_en": "Simulacrum Umbra Top (Missing-HP Leech)"},
                    {"id": "100730003", "label_zh": "Simulacrum Umbra 裤子（+250/+5%血）", "label_en": "Simulacrum Umbra Bottom (+250/+5% HP)"},
                    {"id": "100420029", "label_zh": "The Claw（平民史诗武器 · +4%全属性）", "label_en": "The Claw (Budget Epic · +4% All/+4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（暗影自制副手盾）", "label_en": "Ceremonial Shield (Craftable Off-Hand)"},
                    {"id": "103010009", "label_zh": "Twisted Gold Ring（可肝首饰 · +16攻）", "label_en": "Twisted Gold Ring (+16 DMG)"},
                    {"id": "103010010", "label_zh": "Spiral Gold Necklace（可肝首饰 · +100血）", "label_en": "Spiral Gold Necklace (+100 HP)"},
                ],
                "tips_zh": [
                    "挂机也超稳，手操快 13 手：暗影 3 件套与礼仪盾均由 5v5 暗影本图纸自制；若改穿狐花 3 件套可提速至手操 44.0 手（100%）/ 自动 55.5 手（99.8%）；平民鸟人套也能手操 47.7 手 / 自动 58.8 手（双 100%）。",
                    "纯蛋池无 Rako 同样零压力：Trumpy+Hotpot+Zoomba+Chomp+Taka 配暗影 3 件套手操 100%（66.4 手）/ 自动 99.0%（85.4 手）。",
                    "切勿带低练度 Moku 进暗影高层，嘲讽开局极易被 5 名敌人集火秒杀。",
                ],
                "tips_en": [
                    "AFK-friendly and 13 turns faster manually: Umbra 3pc & Ceremonial Shield are craftable from 5v5 Umbra drops. Foxblossom speeds clears to Manual 44.0t (100%) / Auto 55.5t (99.8%); Bird Person clears both modes 100% (47.7t / 58.8t).",
                    "Pure Standard-Pool alt (no Rako): Trumpy+Hotpot+Zoomba+Chomp+Taka clears Manual 100% (66.4t) / Auto 99.0% (85.4t).",
                    "Never bring under-leveled Moku into high Umbra floors—opening Taunt draws fatal 5v5 focus fire.",
                ],
            },
            {
                "id": "dungeon-endgame",
                "mode": "dungeons",
                "tier": "endgame",
                "tier_zh": "高阶 · 零神话 Zee 5v5",
                "tier_en": "Endgame · Zero-Mythic 5v5",
                "title_zh": "暗影高阶极速压制队（普通浪人 + 0.1 ETH 三宠 · 零神话 Zee）",
                "title_en": "Endgame Speed-Clear Squad (Inaji + 0.1 ETH Trio · Zero Mythics)",
                "summary_zh": "全队零神话 Zee（无需市场几乎买不到的 Inti/Yutu/Karu/Sacred Inaji）：普通浪人 Inaji + Matoka/Niska/Shukti + Zoomba 配顶配传奇装，单波精英手操 11.2 手秒推（自动 18.4 手）。",
                "summary_en": "Zero Mythic Zees needed (no virtually unbuyable Inti/Yutu/Karu/Sacred Inaji): regular Inaji + Matoka/Niska/Shukti + Zoomba in Endgame Legendaries clears Lv.92–95 elites in 11.2t Manual / 18.4t Auto.",
                "evidence": {
                    "win_rate_zh": "手操 100.0% · 自动 100.0%",
                    "win_rate_en": "Manual 100.0% · Auto 100.0%",
                    "metric_zh": "手操 11.2 手 · 自动 18.4 手",
                    "metric_en": "Manual 11.2t · Auto 18.4t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "100.0% (400/400)", "value_en": "100.0% (400/400)", "detail_zh": "11.2 手 · 5.00/5 满员", "detail_en": "11.2t · 5.00/5 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "100.0% (400/400)", "value_en": "100.0% (400/400)", "detail_zh": "18.4 手 · 5.00/5 满员", "detail_en": "18.4t · 5.00/5 alive"},
                    ],
                    "benchmark_zh": "Lv.86 零神话顶配跨级挑战 4 组 Lv.92–95 5v5 单波精英（各模拟 100 场）",
                    "benchmark_en": "Lv.86 zero-Mythic endgame squad vs 4× Lv.92–95 5v5 single-wave elites (100 runs each)",
                    "sim_preset": "build_dungeon_endgame",
                },
                "zees": [
                    _bz("inaji", "普通浪人·半伤嘲讽反伤+充能主坦", "Regular Ronin · Reflect Taunt + Surge", "2hp2dmg_20"),
                    _bz("matoka", "火系点晕+全队灼烧压血（无此蛋换 Rako）", "Fire Stun + AoE Burn (Alt: Rako)", "3dmg1spd_20"),
                    _bz("niska", "水系群攻削攻+连击破防（无此蛋换 Chomp）", "Water AoE Weaken + Shred (Alt: Chomp)", "3dmg1spd_20"),
                    _bz("shukti", "草系多段吸血+全体降防（无此蛋换 Taka）", "Grass Multi-Hit Leech + AoE Shred (Alt: Taka)", "4dmg_20"),
                    _bz("zoomba", "Zuulu 群奶净化稳盘（多波连战必备）", "Zuulu Cleanse/Heal Anchor (Multi-Wave Safety)", "4hp_20"),
                ],
                "gear": [
                    {"id": "100220061", "label_zh": "Celestial Mask（极稀缺传奇 · 20%吸血）", "label_en": "Celestial Mask (Ultra-Rare Leg · 20% Leech)"},
                    {"id": "100220086", "label_zh": "Soulkeeper 上衣（极稀缺传奇 · +20%护盾）", "label_en": "Soulkeeper Top (Ultra-Rare Leg · +20% Shield)"},
                    {"id": "100220084", "label_zh": "Soulkeeper 裤子（极稀缺传奇 · 全队免死）", "label_en": "Soulkeeper Bottoms (Ultra-Rare Leg · Save)"},
                    {"id": "100220042", "label_zh": "The Mace of Souls（极稀缺传奇 · 半血+60%）", "label_en": "Mace of Souls (Ultra-Rare Leg · +60% <50%)"},
                    {"id": "100220041", "label_zh": "The Shield of Souls（极稀缺传奇 · 消闪避）", "label_en": "Shield of Souls (Ultra-Rare Leg · No Dodge)"},
                ],
                "tips_zh": [
                    "为什么不用神话 Zee？Inti / Yutu / Karu / Sacred Inaji 属全服极稀缺神话资产、公开市场基本买不到；本套全员可实际入手，手操 11.2 手 / 自动 18.4 手双 100% 满员（仅比全神话理论上限 9.7 手慢 1.5 手）。装备栏 5 件创世传奇全服仅约 22–26 件、OpenSea 长期缺货，未凑齐请直接用上方零传奇暗影自制套稳刷。",
                    "零 0.1 ETH 蛋的更亲民平替：只留 1 只普通 Inaji 配常规宠「Inaji + Rako + Chomp + Taka + Zoomba」同样双模式 100% 满员（手操 15.9 手 / 自动 25.7 手）；全常规蛋池「Drax + Rako + Chomp + Taka + Zoomba」也是双 100% 满员（手操 18.0 手 / 自动 27.5 手）。",
                    "极限单波竞速变体：若只看单波爆发可把 Zoomba 换成 Taka（4 群攻一轮 4.5 手清屏 / 自动 15.9 手），但多波连战仍建议保留 Zoomba 稳血驱散。",
                ],
                "tips_en": [
                    "Why zero Mythic Zees? Inti, Yutu, Karu, and Sacred Inaji are virtually unbuyable on public markets. This obtainable lineup still clears 100% full-alive in 11.2t Manual / 18.4t Auto (only ~1.5t behind the theoretical full-Mythic ceiling of 9.7t). Each Genesis Legendary here has ~22–26 total supply and is rarely listed—use the Zero-Legendary Mid Epic build above until you own them.",
                    "Zero 0.1 ETH egg alternatives: Inaji + Rako + Chomp + Taka + Zoomba clears 100% full-alive in both modes (Manual 15.9t / Auto 25.7t), and standard-pool Drax + Rako + Chomp + Taka + Zoomba also clears 100% (Manual 18.0t / Auto 27.5t).",
                    "Single-wave speed twist: swapping Zoomba for Taka enables 1-round 4.5t AoE wipes (Auto 15.9t), though keeping Zoomba is safer across multi-wave runs.",
                ],
            },
            # ==================== MODE 2: WORLD BOSS MULCHER ====================
            {
                "id": "mulcher-entry",
                "mode": "mulcher",
                "tier": "entry",
                "tier_zh": "入门 · 零传奇平民",
                "tier_en": "Entry · Zero-Legendary",
                "title_zh": "零传奇平民火蛋池轮换流（Chakari 主 C + Hotpot 吃重击）",
                "title_en": "Zero-Legendary Budget Fire Rotation (Chakari + Hotpot)",
                "summary_zh": "真正零传奇、全常规火蛋池：穿 OpenSea 仅 ~$2 蓝装三件（Hexopus + Coconut + Loincloth）配利爪与自制礼仪盾，靠第 3 回合零回合切 Hotpot 单波打掉 62.4% 总血，无竞争 2 波稳杀。",
                "summary_en": "Truly zero-Legendary standard Fire squad: ~$2 Rare Weekly Harvest 3pc (Hexopus + Coconut + Loincloth) + The Claw + craftable Ceremonial Shield deals 62.4% of Mulcher's HP in 1 wave for easy 2-wave solos.",
                "evidence": {
                    "win_rate_zh": "单波均伤 74,831 (62.4% 总血)",
                    "win_rate_en": "74,831 Avg DMG/Wave (62.4% HP)",
                    "metric_zh": "1,540 伤/轮 · 48.5 轮 · 2 波稳杀",
                    "metric_en": "1,540 DMG/rnd · 48.5 rnds · 2-Wave Solo",
                    "modes": [
                        {"kind": "forced", "label_zh": "强制自动 · 切宠", "label_en": "Forced Auto · Swap", "value_zh": "单波 62.4% 血量 (74,831)", "value_en": "62.4% HP/Wave (74,831)", "detail_zh": "1,540/轮 · 2 波稳杀", "detail_en": "1,540/rnd · 2-Wave Solo"},
                        {"kind": "auto", "label_zh": "纯挂机 · 不切宠", "label_en": "Auto · No Swap", "value_zh": "1,113 伤/轮", "value_en": "1,113 DMG/rnd", "detail_zh": "切宠提升 +38.4%", "detail_en": "+38.4% boost from swapping"},
                    ],
                    "mode_note_zh": "注：世界 Boss 在游戏内强制自动（无法手选技能），唯一主动操作是零回合切宠。",
                    "mode_note_en": "Note: World Boss forces Auto-Play (no manual skill picks); zero-turn swapping is your only active move.",
                    "benchmark_zh": "Lv.99 纯常规 5 宠（2×Chakari+2×Hotpot+Drax）零传奇 · 模拟 300 场",
                    "benchmark_en": "Lv.99 Standard 5-Zee (2×Chakari+2×Hotpot+Drax) Zero-Leg · 300 runs",
                    "sim_preset": "",
                },
                "zees": [
                    _bz("chaka", "2× Chakari 无竞争单刷主 C（灼烧+反伤吸血）", "2× Chakari Solo Main DPS (Burn + Leech)", "4dmg_5"),
                    _bz("hotpot", "2× Maocai 叠盾（第 3 回合切入硬吃 Flatten）", "2× Maocai (Zero-Turn Swap for Turn-3 Flatten)", "2hp2def_5"),
                    _bz("drax", "Draxotl 备胎扛伤兜底", "Draxotl Spare Tank Soaker", "2hp2def_5"),
                    _bz("mulcher", "目标·Lv.70 草系 120k HP", "Target · Lv.70 Grass 120k HP"),
                ],
                "gear": [
                    {"id": "100420022", "label_zh": "Hexopus Mask（平民蓝装 · +100血，约 $1.2）", "label_en": "Hexopus Mask (Budget Rare · +100 HP, ~$1.2)"},
                    {"id": "100420024", "label_zh": "Coconut Top（平民蓝装 · +16防，约 $0.6）", "label_en": "Coconut Top (Budget Rare · +16 DEF, ~$0.6)"},
                    {"id": "100420025", "label_zh": "Loincloth（平民蓝装 · +16攻，约 $0.2）", "label_en": "Loincloth (Budget Rare · +16 ATK, ~$0.2)"},
                    {"id": "100420029", "label_zh": "The Claw（平民史诗武器 · +4%全属性）", "label_en": "The Claw (Budget Epic Weapon)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（暗影副本图纸自制盾）", "label_en": "Ceremonial Shield (Craftable Shield)"},
                    {"id": "101710018", "label_zh": "Potion of Fortuity (+12%暴击)", "label_en": "Potion of Fortuity (+12% CRT)"},
                    {"id": "101710017", "label_zh": "Potion of Guarding (+12%防御)", "label_en": "Potion of Guarding (+12% DEF)"},
                ],
                "tips_zh": [
                    "300 场模拟真相：零吸血平民装无法单波打穿 12 万血，但第 2 次 Fall Season 后零回合切 Hotpot 吃 Flatten 可把输出暴涨 +38.4%（1,113→1,540 伤/轮），单波打掉 74,831 血（62.4%）；哪怕不带主副手仅穿 $2 蓝装也有 62,446/波，完全裸装也有 58,114/波。",
                    "零传奇单杀实操：无竞争时打完第一波直接回东边 WILDS 据点 Sanctuary 免费回血再进场收尾（此前伤害保留），2 波稳拿掉落箱；多人刷新时也可进场吃经验。切勿盲目追全服仅 23 件的传奇 Celestial Mask，想一波单杀请直接肝下方暗影自制吸血套。",
                    "注意多火阵容不要指望触发鸟人套 +10%（火属性重复无法激活套装特效）；常规单刷 Chakari 稳压 Zoomba，战前喝便宜的 Fortuity + Guarding，纯单刷无需速度药。",
                ],
                "tips_en": [
                    "300-run reality check: zero-leech budget gear won't 1-shot 120k HP, but Turn-3 Hotpot swapping boosts DPS +38.4% (1,113→1,540/rnd) for 74,831 DMG/wave (62.4% HP). Even ~$2 Rare 3pc alone deals 62,446/wave (naked: 58,114/wave).",
                    "Practical 2-wave solo: when uncontested, heal free at the east WILDS Sanctuary after wave 1 and re-enter (damage credit persists) to finish in 2 waves. Don't chase 23-supply Celestial Mask—farm the craftable Umbra set below for 1-shots.",
                    "Avoid expecting Bird Person +10% on multi-Fire rosters (duplicate Fire disables its set bonus); Chakari beats Zoomba in solo auto DPS, and cheap Fortuity + Guarding beat pricey Power/Swiftness.",
                ],
            },
            {
                "id": "mulcher-mid",
                "mode": "mulcher",
                "tier": "mid",
                "tier_zh": "进阶 · 零传奇单杀",
                "tier_en": "Mid · Zero-Leg Solo",
                "title_zh": "零传奇暗影自制吸血单杀流（3×Chakari + 2×Hotpot）",
                "title_en": "Zero-Legendary Craftable Umbra Solo (3×Chakari + 2×Hotpot)",
                "summary_zh": "无需全服仅 23 件的天体面具：5v5 暗影副本自制的 Simulacrum Umbra 3 件套提供 +750/+15% 血与失血递增吸血，纯常规火宠零回合切宠即达 88.0% 一波单杀。",
                "summary_en": "Skip the 23-supply Celestial Mask: craftable 5v5 Simulacrum Umbra 3pc (+750/+15% HP + missing-HP leech) lets a pure standard Fire squad hit 88.0% 1-shot solos.",
                "evidence": {
                    "win_rate_zh": "单人一波单杀率 88.0% (264/300)",
                    "win_rate_en": "88.0% 1-Shot Solo (264/300)",
                    "metric_zh": "均伤 1,811/轮 · 65.9 轮 · 2.17/5 存活",
                    "metric_en": "1,811 DMG/rnd · 65.9 rnds · 2.17/5 alive",
                    "modes": [
                        {"kind": "forced", "label_zh": "强制自动 · 切宠", "label_en": "Forced Auto · Swap", "value_zh": "88.0% 一波单杀 (264/300)", "value_en": "88.0% 1-Shot (264/300)", "detail_zh": "1,811/轮 · 65.9 轮 · 2.17/5 存活", "detail_en": "1,811/rnd · 65.9 rnds · 2.17/5 alive"},
                    ],
                    "mode_note_zh": "注：世界 Boss 强制自动（无手操选技能），需盯第 3 回合切 Hotpot 硬吃 Flatten。",
                    "mode_note_en": "Note: World Boss forces Auto-Play (no manual skill picks); swap Hotpot in to soak Turn-3 Flatten.",
                    "benchmark_zh": "Lv.99 纯常规火宠（3×Chakari+2×Hotpot）+ 暗影 3 件套 · 模拟 300 场",
                    "benchmark_en": "Lv.99 Standard Fire (3×Chakari+2×Hotpot) + Craftable Umbra 3pc · 300 runs",
                    "sim_preset": "",
                },
                "zees": [
                    _bz("chaka", "3× Chakari 全火系主力轮换（灼烧+反伤吸血）", "3× Chakari Pure Fire DPS Rotation", "4dmg_10"),
                    _bz("hotpot", "2× Maocai 第 3 回合零回合硬吃 Flatten", "2× Maocai Turn-3 Flatten Soakers", "2hp2def_10"),
                    _bz("mulcher", "目标·Lv.70 草系 120k HP", "Target · Lv.70 Grass 120k HP"),
                ],
                "gear": [
                    {"id": "100730001", "label_zh": "Simulacrum Umbra 面具（暗影自制 · +250/+5%血）", "label_en": "Simulacrum Umbra Mask (Craftable · +250/+5% HP)"},
                    {"id": "100730002", "label_zh": "Simulacrum Umbra 上衣（每掉20%血+5%吸血）", "label_en": "Simulacrum Umbra Top (+5% Leech/20% Missing HP)"},
                    {"id": "100730003", "label_zh": "Simulacrum Umbra 裤子（2/3件激活失血吸血）", "label_en": "Simulacrum Umbra Bottom (Activates Leech Set)"},
                    {"id": "100420029", "label_zh": "The Claw（平民史诗武器 · +4%全属性）", "label_en": "The Claw (Budget Epic Weapon)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（暗影自制副手盾）", "label_en": "Ceremonial Shield (Craftable Shield)"},
                    {"id": "103010009", "label_zh": "Twisted Gold Ring（可肝首饰 · +16攻）", "label_en": "Twisted Gold Ring (+16 DMG)"},
                    {"id": "103010010", "label_zh": "Spiral Gold Necklace（可肝首饰 · +100血）", "label_en": "Spiral Gold Necklace (+100 HP)"},
                    {"id": "101710018", "label_zh": "Potion of Fortuity (+12%暴击)", "label_en": "Potion of Fortuity (+12% CRT)"},
                    {"id": "101710017", "label_zh": "Potion of Guarding (+12%防御)", "label_en": "Potion of Guarding (+12% DEF)"},
                ],
                "tips_zh": [
                    "零传奇替代真相：暗影 3 件套可直接在 5v5 暗影本刷图纸自制（OpenSea 现货也远低于传奇价位），高血量 + 失血递增吸血完美接管续航；不戴戒指项链也能打出 70.3%（211/300）单波击杀率。",
                    "阵容细节：把草系 Drax 换成第 3 只火系 Chakari 后，一波单杀率从 78.0% 跳至 88.0%（场均打满 118,802 伤，偶发差一点残血补刀即清）；若已有狐花 3 件套也可打 60.7%（1,894 伤/轮，62.5 轮更快）。",
                    "后续平滑升级：如果预算允许购入一件 OpenSea 有现货的亲民传奇副手 Nina Wach'a（约 $105），替换礼仪盾即可把一波单杀率推至 97.0%（291/300，63.7 轮）。",
                ],
                "tips_en": [
                    "Zero-Legendary breakthrough: Umbra 3pc is farmable/craftable from 5v5 Umbra recipes, delivering huge HP + scaling lifesteal that replaces Celestial Mask. Even without Ring/Necklace it hits 70.3% (211/300) 1-shot solos.",
                    "Roster optimization: swapping Drax for a 3rd Fire Chakari jumps 1-shot rate from 78.0% to 88.0% (118,802 avg DMG/wave). Epic Foxblossom 3pc also clears 60.7% at faster 1,894 DMG/rnd (62.5 rnds).",
                    "Optional liquid upgrade: swapping Ceremonial Shield for a single tradeable Nina Wach'a (~$105 on OpenSea) lifts 1-shot solo rate to 97.0% (291/300, 63.7 rnds).",
                ],
            },
            {
                "id": "mulcher-endgame",
                "mode": "mulcher",
                "tier": "endgame",
                "tier_zh": "高阶 · 稀缺传奇竞速",
                "tier_en": "Endgame · Scarce Leg Race",
                "title_zh": "火系 Pacha 80% 血线竞速流（38 轮抢 Top Damage · 稀缺顶配）",
                "title_en": "Fire Pacha >80% HP Speed Race (38-Rnd Top Damage · Scarce Ceiling)",
                "summary_zh": "多人抢第一天花板参考（极稀缺创世传奇/帕查套，单件全服仅 20–28 件、长期缺货）：Matoka/Fipsa 全攻首发 + 保 80% 血线 Pacha + 灵魂锤盾打满最高伤害。",
                "summary_en": "Multiplayer Top-Damage ceiling (ultra-scarce 20–28 supply Genesis Legendaries & Pacha pieces): all-offense Fire leads + >80% HP Pacha swaps + Mace & Shield of Souls.",
                "evidence": {
                    "win_rate_zh": "单杀率 100.0% · 竞速最快",
                    "win_rate_en": "100.0% Clear · Peak DPS",
                    "metric_zh": "均伤 3,240/轮 · 38.0 轮 · 5.00/5 存活",
                    "metric_en": "3,240 DMG/rnd · 38.0 rnds · 5.00/5 alive",
                    "modes": [
                        {"kind": "forced", "label_zh": "强制自动 · 切宠", "label_en": "Forced Auto · Swap", "value_zh": "100.0% 一波单杀", "value_en": "100.0% 1-Shot Solo", "detail_zh": "3,240/轮 · 38.0 轮 · 5.00/5 存活", "detail_en": "3,240/rnd · 38.0 rnds · 5.00/5 alive"},
                    ],
                    "mode_note_zh": "注：世界 Boss 强制自动（无手操选技能），需在跌破 80% 血时切满血火宠保 Pacha +40% 增伤。",
                    "mode_note_en": "Note: World Boss forces Auto-Play (no manual skill picks); swap to a full-HP Fire reserve below 80% HP to keep Pacha +40%.",
                    "benchmark_zh": "Lv.99 稀缺传奇火队 + 跌破 80% 血线零回合切宠 · 模拟 300 场",
                    "benchmark_en": "Lv.99 Scarce-Legendary Fire + >80% HP swap · 300 runs",
                    "sim_preset": "",
                },
                "zees": [
                    _bz("matoka", "稀缺火系顶配首发（全攻+灼烧）", "Rare Fire Lead (All-Attack + Burn)", "4dmg_20"),
                    _bz("fipsa", "火狐主力（多段充能灼烧）", "Fire Fox DPS (Multi-Hit Burn)", "4dmg_20"),
                    _bz("chaka", "满血火系替补（残局保 80% 血线）", "Full-HP Fire Reserve (>80% HP)", "4dmg_20"),
                    _bz("mulcher", "目标·Lv.70 草系 120k HP", "Target · Lv.70 Grass 120k HP"),
                ],
                "gear": [
                    {"id": "100220061", "label_zh": "Celestial Mask（极稀缺传奇 · 20%吸血）", "label_en": "Celestial Mask (Ultra-Rare Leg · 20% Leech)"},
                    {"id": "100220030", "label_zh": "Pacha 上衣（极稀缺创世 · >80%血+40%伤）", "label_en": "Pacha Top (Ultra-Rare · >80% HP +40% DMG)"},
                    {"id": "100220028", "label_zh": "Pacha 裤子（极稀缺创世 · 2件激活）", "label_en": "Pacha Bottoms (Ultra-Rare · 2pc active)"},
                    {"id": "100220042", "label_zh": "The Mace of Souls（极稀缺传奇 · 半血+60%）", "label_en": "Mace of Souls (Ultra-Rare Leg · +60% <50%)"},
                    {"id": "100220041", "label_zh": "The Shield of Souls（极稀缺传奇 · 消闪避）", "label_en": "Shield of Souls (Ultra-Rare Leg · No Dodge)"},
                    {"id": "101710020", "label_zh": "Potion of Swiftness（多人抢尾刀）", "label_en": "Swiftness (Close Last-Hit Race)"},
                ],
                "tips_zh": [
                    "稀缺度提醒：Celestial（全服 23 件）、灵魂锤/盾（22/25 件）及 Pacha 衣裤（28/20 件，虽标史诗但挂单价高达 ~$310/件）均属极稀缺创世资产，普通单刷玩家请直接走上方暗影自制套。",
                    "300 场同阵容对照：灵魂锤（38.0 轮 / 3,240 伤）稳压狐杖（43.0 轮 / 2,827 伤）；灵魂盾稳压号角 Nina（38.4 轮 / 3,194 伤）。",
                    "血线被 Flatten 打下 80% 立刻零回合切满血火系替补保 Pacha +40%；仅多人贴身竞速时喝 Potion of Swiftness 抢最后一轮先手。",
                ],
                "tips_en": [
                    "Scarcity note: Celestial (23 supply), Mace/Shield of Souls (22/25), and legacy Pacha Top/Bottom (28/20, ~$310/pc listed) are ultra-scarce collector pieces. Everyday solo players should run the craftable Umbra build above.",
                    "300-run gear duel: Mace (38.0 rnds, 3,240/rnd) beats Fox Staff (43.0 rnds, 2,827/rnd); Shield beats Nina (38.4 rnds, 3,194/rnd).",
                    "Zero-turn swap to a full-HP Fire reserve whenever Flatten dips below 80% HP; drink Swiftness only in tight multiplayer races for final-round speed priority.",
                ],
            },
            # ==================== MODE 3: HEIST ATTACK ====================
            {
                "id": "heist-atk-entry",
                "mode": "heist_attack",
                "tier": "entry",
                "tier_zh": "入门 · 控盾稳推",
                "tier_en": "Entry · Control Tank",
                "title_zh": "平民鸟人三系控盾破防队（Chomp + Zoomba + Drax）",
                "title_en": "Budget Bird-Set Control & Sustain Raid (Chomp + Zoomba + Drax)",
                "summary_zh": "主线白送三宠直接转 Heist：Drax 嘲讽护盾保 Chomp 控杀节奏，容错高、胜场存活最稳；进攻务必手操（挂自动仅 5.8%）。",
                "summary_en": "Uses the free starter trio straight into Heist: Drax's taunt shield protects Chomp's stun-burst for forgiving clears (63.0% Manual vs 5.8% Auto—always play manually!).",
                "evidence": {
                    "win_rate_zh": "手操 63.0% · 自动 5.8%",
                    "win_rate_en": "Manual 63.0% · Auto 5.8%",
                    "metric_zh": "手操 67.6 手 · 自动 55.1 手",
                    "metric_en": "Manual 67.6t · Auto 55.1t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "63.0% (252/400)", "value_en": "63.0% (252/400)", "detail_zh": "67.6 手 · 2.57/3 存活", "detail_en": "67.6t · 2.57/3 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "5.8% (23/400)", "value_en": "5.8% (23/400)", "detail_zh": "55.1 手 · 2.17/3 存活", "detail_en": "55.1t · 2.17/3 alive"},
                    ],
                    "benchmark_zh": "Lv.75 常规池 vs 4 套 +20% 自动守军（各模拟 100 场）",
                    "benchmark_en": "Lv.75 Standard triad vs 4× +20% Auto vaults (100 runs each)",
                    "sim_preset": "build_heist_atk_entry",
                },
                "zees": [
                    _bz("chomp", "Crunch 首跳点晕+潜影点杀", "Crunch Stun + Untargetable Burst", "3dmg1spd_5"),
                    _bz("zoomba", "Zuulu 群奶净化+盲烧压血", "Zuulu Cleanse/Heal + Burn", "4hp_5"),
                    _bz("drax", "Draxotl 嘲讽爆盾保核心", "Draxotl Taunt Shield Anchor", "2hp2def_5"),
                ],
                "gear": [
                    {"id": "100420026", "label_zh": "鸟人面具（混属性+10%）", "label_en": "Bird Person Mask (+10% mixed)"},
                    {"id": "100420027", "label_zh": "鸟人上衣", "label_en": "Bird Person Top"},
                    {"id": "100420028", "label_zh": "鸟人裤子", "label_en": "Bird Person Bottoms"},
                    {"id": "100420029", "label_zh": "The Claw（+4%血防攻/+4速）", "label_en": "The Claw (+4% HP/DEF/DMG & +4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（HP+150/+5%）", "label_en": "Ceremonial Shield (+150/+5% HP)"},
                ],
                "tips_zh": [
                    "手操和自动是天壤之别：面对 +20% 守军面板，手操胜率 63.0%，挂自动只有 5.8%（差了 57.2%！），打 Heist 务必手动点杀控场。",
                    "喜欢节奏更快、顺便清掉守军护盾与增益，请看下方「Taka 提速破阵队」（手操 62.3% 且快 14 手至 53.6 手）。",
                    "开局优先用 Chomp 首跳点晕对方治疗或嘲讽位；遇 Squill 治疗转伤时注意控制 Zoomba 群奶时机。",
                ],
                "tips_en": [
                    "Manual vs Auto is night and day: against +20% vaults, manual hits 63.0% vs only 5.8% on Auto (+57.2% gap!). Never auto-play Heist attacks.",
                    "Prefer faster raids with AoE dispel? Check the Taka Fast Dispel build right below (62.3% Manual, 14 turns faster at 53.6t).",
                    "Open with Chomp's bounce stun on enemy healers/taunters, and hold Zoomba's heal when facing Squill's heal-to-damage debuff.",
                ],
            },
            {
                "id": "heist-atk-entry-fast",
                "mode": "heist_attack",
                "tier": "entry",
                "tier_zh": "入门 · 速攻清增益",
                "tier_en": "Entry · Fast Dispel",
                "title_zh": "平民鸟人三系速攻破阵队（Chomp + Zoomba + Taka）",
                "title_en": "Budget Bird-Set Fast Dispel Raid (Chomp + Zoomba + Taka)",
                "summary_zh": "全常规蛋池提速变体：用 Taka 群清守军护盾/嘲讽并打护盾增攻，胜率与 Drax 队打平（62.3%）但每局快 14 手，还能一条线直接用到满级！",
                "summary_en": "Pure standard-pool speed raid: Taka strips enemy shields/taunts and hits hard—matching Drax's WR (62.3%) 14 turns faster and scaling straight into Lv.99 Mid.",
                "evidence": {
                    "win_rate_zh": "手操 62.3% · 自动 8.8%",
                    "win_rate_en": "Manual 62.3% · Auto 8.8%",
                    "metric_zh": "手操 53.6 手 · 自动 46.4 手",
                    "metric_en": "Manual 53.6t · Auto 46.4t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "62.3% (249/400)", "value_en": "62.3% (249/400)", "detail_zh": "53.6 手 · 2.51/3 存活", "detail_en": "53.6t · 2.51/3 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "8.8% (35/400)", "value_en": "8.8% (35/400)", "detail_zh": "46.4 手 · 2.14/3 存活", "detail_en": "46.4t · 2.14/3 alive"},
                    ],
                    "benchmark_zh": "Lv.75 常规池 vs 4 套 +20% 自动守军（各模拟 100 场）",
                    "benchmark_en": "Lv.75 Standard triad vs 4× +20% Auto vaults (100 runs each)",
                    "sim_preset": "build_heist_atk_entry_fast",
                },
                "zees": [
                    _bz("chomp", "Crunch 首跳点晕+潜影斩杀", "Crunch Stun + Stealth Burst", "3dmg1spd_5"),
                    _bz("zoomba", "Zuulu 群奶净化+盲烧压血", "Zuulu Cleanse/Heal + Burn", "4hp_5"),
                    _bz("taka", "Tonka 群体清增益+双核输出", "Tonka AoE Dispel + Secondary DPS", "3dmg1spd_5"),
                ],
                "gear": [
                    {"id": "100420026", "label_zh": "鸟人面具（混属性+10%）", "label_en": "Bird Person Mask (+10% mixed)"},
                    {"id": "100420027", "label_zh": "鸟人上衣", "label_en": "Bird Person Top"},
                    {"id": "100420028", "label_zh": "鸟人裤子", "label_en": "Bird Person Bottoms"},
                    {"id": "100420029", "label_zh": "The Claw（+4%血防攻/+4速）", "label_en": "The Claw (+4% HP/DEF/DMG & +4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（HP+150/+5%）", "label_en": "Ceremonial Shield (+150/+5% HP)"},
                ],
                "tips_zh": [
                    "省资源一条龙：从 Lv.50 地牢速刷队 → Lv.75 入门进攻 → Lv.99 暗影进阶进攻全程同一组「Chomp+Zoomba+Taka」，一点经验不浪费。",
                    "遇敌方 Drax / Hotpot 叠厚盾或嘲讽时，留好 Taka 群清直接破盾点杀后排；纯三攻「Chomp+Gongo+Chaka」虽快但手操会跌至 51.2%。",
                    "同样切忌挂自动（仅 8.8%），手动集火点掉敌方奶/控位即可稳赢。",
                ],
                "tips_en": [
                    "Zero wasted XP: the exact same Chomp+Zoomba+Taka core carries from Lv.50 Speed Dungeons → Lv.75 Entry Heist → Lv.99 Umbra Mid Heist.",
                    "Hold Taka's AoE dispel to strip enemy Drax/Hotpot shields & taunts before bursting the backline; tankless/healerless Chomp+Gongo+Chaka drops to 51.2% Manual.",
                    "Still never auto-play (8.8% WR)—manual focus fire on enemy healers/controllers is everything.",
                ],
            },
            {
                "id": "heist-atk-mid",
                "mode": "heist_attack",
                "tier": "mid",
                "tier_zh": "进阶 · 纯蛋池 73.3%",
                "tier_en": "Mid · Standard Pool 73.3%",
                "title_zh": "纯常规蛋池暗影破阵队（Taka + Chomp + Zoomba · 零传奇）",
                "title_en": "Pure Standard-Pool Umbra Raid (Taka + Chomp + Zoomba · Zero-Leg)",
                "summary_zh": "零传奇装备 + 零活动宠，100% 常规蛋池可组：暗影自制 3 件套配 Taka 群清与 Chomp 点晕，手操高达 73.3%（比带 Drax 高 +7.5% 且快 18.5 手）。",
                "summary_en": "Zero Legendaries & zero event Zees (100% standard egg pool): craftable Umbra 3pc with Taka dispel + Chomp stun reaches 73.3% Manual (+7.5% & 18.5t faster than Drax).",
                "evidence": {
                    "win_rate_zh": "手操 73.3% · 自动 11.5%",
                    "win_rate_en": "Manual 73.3% · Auto 11.5%",
                    "metric_zh": "手操 62.5 手 · 自动 58.9 手",
                    "metric_en": "Manual 62.5t · Auto 58.9t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "73.3% (293/400)", "value_en": "73.3% (293/400)", "detail_zh": "62.5 手 · 2.67/3 存活", "detail_en": "62.5t · 2.67/3 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "11.5% (46/400)", "value_en": "11.5% (46/400)", "detail_zh": "58.9 手 · 2.28/3 存活", "detail_en": "58.9t · 2.28/3 alive"},
                    ],
                    "benchmark_zh": "Lv.99 纯常规蛋池暗影套 vs 4 套 Lv.99 史诗 +20% 自动守军（各模拟 100 场）",
                    "benchmark_en": "Lv.99 Standard-Pool Umbra vs 4× Lv.99 Epic +20% Auto vaults (100 runs each)",
                    "sim_preset": "build_heist_atk_mid",
                },
                "zees": [
                    _bz("taka", "Tonka 群体清增益+护盾增攻", "Tonka AoE Dispel + Shield ATK", "3dmg1spd_10"),
                    _bz("chomp", "Crunch 点晕控场+潜影斩杀", "Crunch Stun + Stealth Burst", "3dmg1spd_10"),
                    _bz("zoomba", "Zuulu 群奶驱散+盲烧补伤", "Zuulu Cleanse/Heal + Burn", "4hp_10"),
                ],
                "gear": [
                    {"id": "100730001", "label_zh": "Simulacrum Umbra 面具（暗影图纸自制）", "label_en": "Simulacrum Umbra Mask (Craftable)"},
                    {"id": "100730002", "label_zh": "Simulacrum Umbra 上衣（失血递增吸血）", "label_en": "Simulacrum Umbra Top (Missing-HP Leech)"},
                    {"id": "100730003", "label_zh": "Simulacrum Umbra 裤子（+250/+5%血）", "label_en": "Simulacrum Umbra Bottom (+250/+5% HP)"},
                    {"id": "100420029", "label_zh": "The Claw（平民史诗武器 · +4%全属性）", "label_en": "The Claw (Budget Epic · +4% All/+4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（暗影自制副手盾）", "label_en": "Ceremonial Shield (Craftable Off-Hand)"},
                    {"id": "103010009", "label_zh": "Twisted Gold Ring（可肝首饰 · +16攻）", "label_en": "Twisted Gold Ring (+16 DMG)"},
                    {"id": "103010010", "label_zh": "Spiral Gold Necklace（可肝首饰 · +100血）", "label_en": "Spiral Gold Necklace (+100 HP)"},
                ],
                "tips_zh": [
                    "实测对比：同样穿零传奇暗影 3 件套，Taka 替换 Drax 后手操胜率从 65.8%（81.0 手）跳到 73.3%（62.5 手），自动也从 8.3% 升至 11.5%。",
                    "如果手里已经练了 Drax 还没练 Taka，Drax+Chomp+Zoomba 同样可稳打（手操 65.8%），且暗影套明显优于狐花套（61.0%）与鸟人套（52.3%）。",
                    "如果手里有活动限定浪人 Inaji，强烈看下一套「浪人暗影破阵队」，零传奇装备就能把胜率直接推上 84.8%！",
                ],
                "tips_en": [
                    "Benchmark upgrade: in the exact same craftable Umbra 3pc, Taka beats Drax by +7.5% Manual (73.3% vs 65.8%) and cuts 18.5 turns (62.5t vs 81.0t).",
                    "Already leveled Drax? Drax+Chomp+Zoomba still hits 65.8% Manual in Umbra (beating Foxblossom 61.0% and Bird 52.3%).",
                    "Own event-limited Inaji? Check the Umbra Ronin Raid build right below—it hits an astonishing 84.8% Manual with zero Legendaries!",
                ],
            },
            {
                "id": "heist-atk-mid-ronin",
                "mode": "heist_attack",
                "tier": "mid",
                "tier_zh": "进阶 · 浪人零传奇 84.8%",
                "tier_en": "Mid · Umbra Ronin 84.8%",
                "title_zh": "零传奇暗影浪人破阵王（Inaji + Zoomba + Taka）",
                "title_en": "Zero-Legendary Umbra Ronin Breaker (Inaji + Zoomba + Taka)",
                "summary_zh": "零传奇装备的进阶天花板：活动限定普通浪人 Inaji 半伤嘲讽反伤 + Zoomba 群奶 + Taka 群清，穿自制暗影套手操高达 84.8%，几乎追平顶配传奇！",
                "summary_en": "Zero-Legendary raid ceiling: event Inaji's half-DMG reflect taunt + Zoomba heal/cleanse + Taka AoE dispel in craftable Umbra hits 84.8% Manual—nearly matching endgame Legendaries!",
                "evidence": {
                    "win_rate_zh": "手操 84.8% · 自动 21.3%",
                    "win_rate_en": "Manual 84.8% · Auto 21.3%",
                    "metric_zh": "手操 62.9 手 · 自动 60.8 手",
                    "metric_en": "Manual 62.9t · Auto 60.8t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "84.8% (339/400)", "value_en": "84.8% (339/400)", "detail_zh": "62.9 手 · 2.74/3 存活", "detail_en": "62.9t · 2.74/3 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "21.3% (85/400)", "value_en": "21.3% (85/400)", "detail_zh": "60.8 手 · 2.49/3 存活", "detail_en": "60.8t · 2.49/3 alive"},
                    ],
                    "benchmark_zh": "Lv.99 零传奇暗影浪人队 vs 4 套 Lv.99 史诗 +20% 自动守军（各模拟 100 场）",
                    "benchmark_en": "Lv.99 Zero-Legendary Umbra Ronin vs 4× Lv.99 Epic +20% Auto vaults (100 runs each)",
                    "sim_preset": "build_heist_atk_mid_ronin",
                },
                "zees": [
                    _bz("inaji", "半伤嘲讽反伤+充能核心（活动/二级市场）", "Half-DMG Reflect Taunt + Surge (Event)", "2hp2dmg_10"),
                    _bz("zoomba", "Zuulu 群奶驱散+盲烧稳盘", "Zuulu Cleanse/Heal + Burn", "4hp_10"),
                    _bz("taka", "Tonka 群体清增益+护盾高伤", "Tonka AoE Dispel + Shield ATK", "3dmg1spd_10"),
                ],
                "gear": [
                    {"id": "100730001", "label_zh": "Simulacrum Umbra 面具（暗影图纸自制）", "label_en": "Simulacrum Umbra Mask (Craftable)"},
                    {"id": "100730002", "label_zh": "Simulacrum Umbra 上衣（失血递增吸血）", "label_en": "Simulacrum Umbra Top (Missing-HP Leech)"},
                    {"id": "100730003", "label_zh": "Simulacrum Umbra 裤子（+250/+5%血）", "label_en": "Simulacrum Umbra Bottom (+250/+5% HP)"},
                    {"id": "100420029", "label_zh": "The Claw（平民史诗武器 · +4%全属性）", "label_en": "The Claw (Budget Epic · +4% All/+4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（暗影自制副手盾）", "label_en": "Ceremonial Shield (Craftable Off-Hand)"},
                    {"id": "103010009", "label_zh": "Twisted Gold Ring（可肝首饰 · +16攻）", "label_en": "Twisted Gold Ring (+16 DMG)"},
                    {"id": "103010010", "label_zh": "Spiral Gold Necklace（可肝首饰 · +100血）", "label_en": "Spiral Gold Necklace (+100 HP)"},
                ],
                "tips_zh": [
                    "为什么选 Taka 而不是 Chomp？同配装实测 Inaji+Zoomba+Taka 手操 84.8%（62.9 手）大幅领先 Inaji+Chomp+Zoomba（75.5% · 70.4 手）——Taka 群清专门克制 +20% 守军的嘲讽、反伤与厚盾。",
                    "零传奇神效：整套 7 槽装备全靠 5v5 暗影本自制与常规获取，配合二级市场买一只普通 Inaji（无需昂贵 Sacred Inaji）就能打出接近顶配的进攻胜率。",
                    "这只 Inaji 同时也是「Heist 防守进阶」的核心守将，一只两用性价比拉满。",
                ],
                "tips_en": [
                    "Why Taka over Chomp? Inaji+Zoomba+Taka hits 84.8% Manual (62.9t), easily beating Inaji+Chomp+Zoomba (75.5%, 70.4t)—Taka's AoE dispel shreds enemy taunts, reflects, and shields.",
                    "Zero-Legendary value: all 7 gear slots are farmable/craftable; adding just a regular Inaji (far cheaper than Sacred Inaji) delivers near-endgame raid consistency.",
                    "The same Inaji also anchors the Mid Umbra Ronin Defense squad—double duty for one Zee.",
                ],
            },
            {
                "id": "heist-atk-endgame",
                "mode": "heist_attack",
                "tier": "endgame",
                "tier_zh": "高阶 · 零神话 70.2%",
                "tier_en": "Endgame · Zero-Mythic 70.2%",
                "title_zh": "顶配 3v3 全能破防王（Zoomba + Niska + Inaji · 零神话 Zee）",
                "title_en": "Endgame Meta Vault Breaker (Zoomba + Niska + Inaji · Zero Mythics)",
                "summary_zh": "全队零神话 Zee（无需买不到的 Yutu / Sacred Inaji）：普通浪人 Inaji + Niska 削攻破防 + Zoomba 群奶，面对 5 套主流高阶 +20% 顶配守军手操高达 70.2%（挂自动仅 13.0%）！",
                "summary_en": "Zero Mythic Zees (no unbuyable Yutu / Sacred Inaji): regular Inaji + Niska debuff carry + Zoomba clears 5 meta Lv.99 +20% Legendary vaults at 70.2% Manual vs just 13.0% on Auto!",
                "evidence": {
                    "win_rate_zh": "手操 70.2% · 自动 13.0%",
                    "win_rate_en": "Manual 70.2% · Auto 13.0%",
                    "metric_zh": "手操 34.6 手 · 自动 29.5 手",
                    "metric_en": "Manual 34.6t · Auto 29.5t",
                    "modes": [
                        {"kind": "manual", "label_zh": "手操", "label_en": "Manual", "value_zh": "70.2% (351/500)", "value_en": "70.2% (351/500)", "detail_zh": "34.6 手 · 2.69/3 存活", "detail_en": "34.6t · 2.69/3 alive"},
                        {"kind": "auto", "label_zh": "自动", "label_en": "Auto", "value_zh": "13.0% (65/500)", "value_en": "13.0% (65/500)", "detail_zh": "29.5 手 · 2.40/3 存活", "detail_en": "29.5t · 2.40/3 alive"},
                    ],
                    "benchmark_zh": "Lv.99 零神话顶配进攻队 vs 5 套主流高阶 +20% 自动守军（各模拟 100 场）",
                    "benchmark_en": "Lv.99 Zero-Mythic Endgame raiders vs 5× Meta +20% Auto vaults (100 runs each)",
                    "sim_preset": "build_heist_atk_endgame",
                },
                "zees": [
                    _bz("zoomba", "Zuulu 群奶净化+盲烧稳盘", "Zuulu Cleanse/Heal + Blind/Burn", "4hp_20"),
                    _bz("niska", "水系群攻降攻+连击破防（无 Niska 换 Inaji/Matoka）", "Water AoE Weaken + Shred (Alt: Inaji/Matoka)", "3dmg1spd_20"),
                    _bz("inaji", "普通浪人·半伤嘲讽反伤+充能爆发核", "Regular Ronin · Reflect Taunt + Surge Carry", "2hp2dmg_20"),
                ],
                "gear": [
                    {"id": "100220061", "label_zh": "Celestial Mask（极稀缺传奇 · 20%吸血）", "label_en": "Celestial Mask (Ultra-Rare Leg · 20% Leech)"},
                    {"id": "100220086", "label_zh": "Soulkeeper 上衣（极稀缺传奇 · +20%护盾）", "label_en": "Soulkeeper Top (Ultra-Rare Leg · +20% Shield)"},
                    {"id": "100220084", "label_zh": "Soulkeeper 裤子（极稀缺传奇 · 全队免死）", "label_en": "Soulkeeper Bottoms (Ultra-Rare Leg · Save)"},
                    {"id": "100220042", "label_zh": "The Mace of Souls（极稀缺传奇 · 半血+60%）", "label_en": "Mace of Souls (Ultra-Rare Leg · +60% <50%)"},
                    {"id": "100220041", "label_zh": "The Shield of Souls（极稀缺传奇 · 消闪避）", "label_en": "Shield of Souls (Ultra-Rare Leg · No Dodge)"},
                ],
                "tips_zh": [
                    "零神话 Zee + 装备提醒：彻底剔除市场买不到的 Yutu / Sacred Inaji；5 件创世传奇全服仅约 22–26 件且 OpenSea 长期缺货，日常推普通/中阶金库请优先使用上方零传奇暗影浪人队（84.8%）。",
                    "零 0.1 ETH 蛋平替：没有 Niska 时，「双 Inaji + Zoomba」同池手操高达 67.2%（42.5 手 / 自动 17.8%）；只有 1 只普通 Inaji 也可搭 Matoka（65.4%）或免费 Chomp（59.2%）。",
                    "副手优选灵魂之盾：同阵容戴灵魂之盾手操 70.2% 稳压戴号角 Nina（63.4%），且与下方「高阶浪人灵魂盾防阵」完全共用一身装备，免去来回换装。",
                ],
                "tips_en": [
                    "Zero Mythic Zees & gear note: drops unbuyable Yutu / Sacred Inaji completely. All 5 Genesis Legendaries here have ~22–26 total supply and are rarely listed; use the Zero-Legendary Umbra Ronin Mid build above (84.8%) for everyday raids.",
                    "Zero 0.1 ETH egg alts: without Niska, 2×Inaji + Zoomba still reaches 67.2% Manual (42.5t / 17.8% Auto); with 1 Inaji, Matoka (65.4%) or free Chomp (59.2%) also work well.",
                    "Shield beats Nina here: Shield of Souls hits 70.2% Manual vs 63.4% with Nina Wach'a and shares the exact same 5-piece loadout as the Endgame Ronin Shield Defense below.",
                ],
            },
            # ==================== MODE 4: HEIST DEFENSE ====================
            {
                "id": "heist-def-entry",
                "mode": "heist_defense",
                "tier": "entry",
                "tier_zh": "入门 · 抗手操 61.3%",
                "tier_en": "Entry · 61.3% vs Manual",
                "title_zh": "平民三系快攻压制守库阵（Chomp + Taka + Hotpot）",
                "title_en": "Budget Fast-Pressure Mixed Defense (Chomp + Taka + Hotpot)",
                "summary_zh": "守库固定为自动 AI (+20%)，不能靠纯坦拖延：水草火全攻控阵面对手操攻方守住 61.3%，面对自动挂机党更是高达 99.5%！",
                "summary_en": "Vault defense is always Auto (+20%): this mixed pressure triad holds 61.3% vs Manual raiders and 99.5% vs Auto raiders.",
                "evidence": {
                    "win_rate_zh": "抗手操 61.3% · 抗自动 99.5%",
                    "win_rate_en": "vs Manual 61.3% · vs Auto 99.5%",
                    "metric_zh": "抗手操 54.8 手 · 抗自动 40.2 手",
                    "metric_en": "vs Manual 54.8t · vs Auto 40.2t",
                    "modes": [
                        {"kind": "manual", "label_zh": "抗手操攻方", "label_en": "vs Manual Raider", "value_zh": "61.3% (245/400)", "value_en": "61.3% (245/400)", "detail_zh": "54.8 手 · 2.36/3 存活", "detail_en": "54.8t · 2.36/3 alive"},
                        {"kind": "auto", "label_zh": "抗自动攻方", "label_en": "vs Auto Raider", "value_zh": "99.5% (398/400)", "value_en": "99.5% (398/400)", "detail_zh": "40.2 手 · 2.88/3 存活", "detail_en": "40.2t · 2.88/3 alive"},
                    ],
                    "mode_note_zh": "注：游戏内金库防守固定为自动托管（无法手操守库），上述为分别遭遇手操/自动来犯时的守率。",
                    "mode_note_en": "Note: Your vault always defends on Auto-Play in-game; numbers compare incoming Manual vs Auto attackers.",
                    "benchmark_zh": "Lv.75 自动守军 (+20%) vs 4 套 Lv.75 进攻队（各模拟 100 场）",
                    "benchmark_en": "Lv.75 Auto Vault (+20%) vs 4× Lv.75 raiders (100 runs each)",
                    "sim_preset": "build_heist_def_entry",
                },
                "zees": [
                    _bz("chomp", "水·首跳点晕+潜影威胁最高", "Water · High-Threat Stun/Burst", "3dmg1spd_5"),
                    _bz("taka", "草·群攻清增益+护盾增攻", "Grass · AoE Dispel + Shield ATK", "3dmg1spd_5"),
                    _bz("hotpot", "火·嘲讽叠盾+群伤转盾", "Fire · Taunt Shield + AoE Drain", "2hp2def_5"),
                ],
                "gear": [
                    {"id": "100420026", "label_zh": "鸟人面具（混属性+10%）", "label_en": "Bird Person Mask (+10% mixed)"},
                    {"id": "100420027", "label_zh": "鸟人上衣", "label_en": "Bird Person Top"},
                    {"id": "100420028", "label_zh": "鸟人裤子", "label_en": "Bird Person Bottoms"},
                    {"id": "100420029", "label_zh": "The Claw（+4%血防攻/+4速）", "label_en": "The Claw (+4% HP/DEF/DMG & +4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（HP+150/+5%）", "label_en": "Ceremonial Shield (+150/+5% HP)"},
                ],
                "tips_zh": [
                    "守库阵对比：旧版纯坦拖延阵（Drax+Zoomba+Trumpy）面对手操攻方仅守住 22.5%（抗自动 88.8%）；换成全攻控三系飙升至 61.3%（+38.8%）且几乎稳吃自动攻方（99.5%）。",
                    "水+草+火不重色同时享受鸟人套 +10% 伤害与守军 +20% 面板，自动 AI 随机选目标也能每手打出血线压力。",
                    "守库切忌全放无直伤被动辅助，避免给攻方免费集火逐个点名的窗口。",
                ],
                "tips_en": [
                    "Defense jump: passive Drax+Zoomba+Trumpy held only 22.5% vs Manual raiders (88.8% vs Auto); this pressure triad leaps to 61.3% vs Manual (+38.8%) and 99.5% vs Auto.",
                    "Water+Grass+Fire activates Bird +10% on top of the +20% defender buff—every random Auto cast punishes the attacker.",
                    "Avoid stacking passive low-damage supports on defense, which lets manual raiders focus-fire one unit at a time.",
                ],
            },
            {
                "id": "heist-def-mid-std",
                "mode": "heist_defense",
                "tier": "mid",
                "tier_zh": "进阶 · 纯蛋池 74.8%",
                "tier_en": "Mid · Standard Pool 74.8%",
                "title_zh": "纯常规蛋池暗影爆盾守库阵（Chomp + Taka + Drax · 零传奇零活动宠）",
                "title_en": "Pure Standard-Pool Umbra Shield Defense (Chomp + Taka + Drax · Zero-Leg)",
                "summary_zh": "零传奇装 + 零活动宠，100% 常规蛋池黑马：Drax 嘲讽厚盾联动 Taka 群清增攻与 Chomp 点晕，穿自制暗影套抗手操竟高达 74.8%（略胜浪人队）！",
                "summary_en": "100% standard egg pool & zero Legendaries: Drax's exploding taunt shield pairs with Taka's AoE dispel and Chomp's stun in craftable Umbra to hold 74.8% vs Manual raiders!",
                "evidence": {
                    "win_rate_zh": "抗手操 74.8% · 抗自动 99.0%",
                    "win_rate_en": "vs Manual 74.8% · vs Auto 99.0%",
                    "metric_zh": "抗手操 61.6 手 · 抗自动 46.7 手",
                    "metric_en": "vs Manual 61.6t · vs Auto 46.7t",
                    "modes": [
                        {"kind": "manual", "label_zh": "抗手操攻方", "label_en": "vs Manual Raider", "value_zh": "74.8% (299/400)", "value_en": "74.8% (299/400)", "detail_zh": "61.6 手 · 2.32/3 存活", "detail_en": "61.6t · 2.32/3 alive"},
                        {"kind": "auto", "label_zh": "抗自动攻方", "label_en": "vs Auto Raider", "value_zh": "99.0% (396/400)", "value_en": "99.0% (396/400)", "detail_zh": "46.7 手 · 2.95/3 存活", "detail_en": "46.7t · 2.95/3 alive"},
                    ],
                    "mode_note_zh": "注：游戏内金库防守固定为自动托管（无法手操守库），上述为分别遭遇手操/自动来犯时的守率。",
                    "mode_note_en": "Note: Your vault always defends on Auto-Play in-game; numbers compare incoming Manual vs Auto attackers.",
                    "benchmark_zh": "Lv.99 纯常规蛋池暗影自动守军 (+20%) vs 4 套 Lv.99 史诗攻方（各模拟 100 场）",
                    "benchmark_en": "Lv.99 Standard-Pool Umbra Auto Vault (+20%) vs 4× Lv.99 Epic raiders (100 runs each)",
                    "sim_preset": "build_heist_def_mid_std",
                },
                "zees": [
                    _bz("chomp", "Crunch 首跳点晕+潜影高威胁收割", "Crunch Stun + Stealth Carry", "3dmg1spd_10"),
                    _bz("taka", "Tonka 群体清增益+护盾增攻", "Tonka AoE Dispel + Shield ATK", "3dmg1spd_10"),
                    _bz("drax", "Draxotl 嘲讽爆盾吸火+暗影吸血", "Draxotl Taunt Shield + Umbra Leech", "2hp2def_10"),
                ],
                "gear": [
                    {"id": "100730001", "label_zh": "Simulacrum Umbra 面具（暗影图纸自制）", "label_en": "Simulacrum Umbra Mask (Craftable)"},
                    {"id": "100730002", "label_zh": "Simulacrum Umbra 上衣（失血递增吸血）", "label_en": "Simulacrum Umbra Top (Missing-HP Leech)"},
                    {"id": "100730003", "label_zh": "Simulacrum Umbra 裤子（+250/+5%血）", "label_en": "Simulacrum Umbra Bottom (+250/+5% HP)"},
                    {"id": "100420029", "label_zh": "The Claw（平民史诗武器 · +4%全属性）", "label_en": "The Claw (Budget Epic · +4% All/+4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（暗影自制副手盾）", "label_en": "Ceremonial Shield (Craftable Off-Hand)"},
                    {"id": "103010009", "label_zh": "Twisted Gold Ring（可肝首饰 · +16攻）", "label_en": "Twisted Gold Ring (+16 DMG)"},
                    {"id": "103010010", "label_zh": "Spiral Gold Necklace（可肝首饰 · +100血）", "label_en": "Spiral Gold Necklace (+100 HP)"},
                ],
                "tips_zh": [
                    "平民惊喜：因为暗影套不要求三系不重色，草系 Drax + Taka 同队反而成立——Drax 的厚盾嘲讽吃住攻方集火并触发爆盾伤，抗手操守率高达 74.8%，比纯蛋池 Hotpot 版（51.5%）高出 +23.3%！",
                    "对比旧乌龟阵（Drax+Zoomba+Trumpy 仅 30.5%）：关键在于只留 1 个强力嘲讽盾，另 2 个位置放高威胁控杀（Chomp+Taka）迫使攻方顾此失彼。",
                    "偏爱火系补伤也可用 Chomp+Taka+Chaka（抗手操 66.0% · 52.3 手更快 / 抗自动 99.3%）；已有浪人 Inaji 则可参考下方浪人反伤阵。",
                ],
                "tips_en": [
                    "Budget gem: Umbra 3pc has no element-diversity lock, so Grass Drax + Taka works seamlessly—Drax absorbs focus fire with exploding taunt shields for 74.8% vs Manual (+23.3% over Hotpot's 51.5%).",
                    "Why it beats passive turtle comps (30.5%): one sticky taunt tank paired with two lethal threats (Chomp+Taka) punishes raiders every turn.",
                    "Faster Fire alt: Chomp+Taka+Chaka holds 66.0% vs Manual (faster at 52.3t) / 99.3% vs Auto; if you own Inaji, see the Ronin Reflect vault below.",
                ],
            },
            {
                "id": "heist-def-mid",
                "mode": "heist_defense",
                "tier": "mid",
                "tier_zh": "进阶 · 浪人反伤 72.0%",
                "tier_en": "Mid · Umbra Ronin 72.0%",
                "title_zh": "零传奇暗影浪人反伤守库阵（Inaji + Chomp + Taka）",
                "title_en": "Zero-Legendary Umbra Ronin Defense (Inaji + Chomp + Taka)",
                "summary_zh": "无需创世传奇：活动浪人 Inaji 半伤反伤嘲讽配 Chomp 点晕与 Taka 群清，穿暗影自制 3 件套抗手操 72.0%、抗自动 99.0%，节奏比 Drax 阵更紧凑。",
                "summary_en": "Zero scarce Legendaries: event Inaji reflect taunt + Chomp stun + Taka dispel in craftable Umbra 3pc holds 72.0% vs Manual raiders and 99.0% vs Auto raiders.",
                "evidence": {
                    "win_rate_zh": "抗手操 72.0% · 抗自动 99.0%",
                    "win_rate_en": "vs Manual 72.0% · vs Auto 99.0%",
                    "metric_zh": "抗手操 57.6 手 · 抗自动 44.1 手",
                    "metric_en": "vs Manual 57.6t · vs Auto 44.1t",
                    "modes": [
                        {"kind": "manual", "label_zh": "抗手操攻方", "label_en": "vs Manual Raider", "value_zh": "72.0% (288/400)", "value_en": "72.0% (288/400)", "detail_zh": "57.6 手 · 2.22/3 存活", "detail_en": "57.6t · 2.22/3 alive"},
                        {"kind": "auto", "label_zh": "抗自动攻方", "label_en": "vs Auto Raider", "value_zh": "99.0% (396/400)", "value_en": "99.0% (396/400)", "detail_zh": "44.1 手 · 2.90/3 存活", "detail_en": "44.1t · 2.90/3 alive"},
                    ],
                    "mode_note_zh": "注：游戏内金库防守固定为自动托管（无法手操守库），上述为分别遭遇手操/自动来犯时的守率。",
                    "mode_note_en": "Note: Your vault always defends on Auto-Play in-game; numbers compare incoming Manual vs Auto attackers.",
                    "benchmark_zh": "Lv.99 零传奇暗影浪人自动守军 (+20%) vs 4 套 Lv.99 史诗攻方（各模拟 100 场）",
                    "benchmark_en": "Lv.99 Zero-Legendary Umbra Ronin Auto Vault (+20%) vs 4× Lv.99 Epic raiders (100 runs each)",
                    "sim_preset": "build_heist_def_mid",
                },
                "zees": [
                    _bz("inaji", "半伤嘲讽反伤+充能核心", "Half-DMG Reflect Taunt + Surge", "2hp2dmg_10"),
                    _bz("chomp", "Crunch 点晕+潜影高威胁收割", "Crunch Stun + Stealth Carry", "3dmg1spd_10"),
                    _bz("taka", "Tonka 群体清增益+护盾增攻", "Tonka AoE Dispel + Shield ATK", "3dmg1spd_10"),
                ],
                "gear": [
                    {"id": "100730001", "label_zh": "Simulacrum Umbra 面具（暗影图纸自制）", "label_en": "Simulacrum Umbra Mask (Craftable)"},
                    {"id": "100730002", "label_zh": "Simulacrum Umbra 上衣（失血递增吸血）", "label_en": "Simulacrum Umbra Top (Missing-HP Leech)"},
                    {"id": "100730003", "label_zh": "Simulacrum Umbra 裤子（+250/+5%血）", "label_en": "Simulacrum Umbra Bottom (+250/+5% HP)"},
                    {"id": "100420029", "label_zh": "The Claw（平民史诗武器 · +4%全属性）", "label_en": "The Claw (Budget Epic · +4% All/+4 SPD)"},
                    {"id": "100730005", "label_zh": "Ceremonial Shield（暗影自制副手盾）", "label_en": "Ceremonial Shield (Craftable Off-Hand)"},
                    {"id": "103010009", "label_zh": "Twisted Gold Ring（可肝首饰 · +16攻）", "label_en": "Twisted Gold Ring (+16 DMG)"},
                    {"id": "103010010", "label_zh": "Spiral Gold Necklace（可肝首饰 · +100血）", "label_en": "Spiral Gold Necklace (+100 HP)"},
                ],
                "tips_zh": [
                    "同场对比：传统乌龟防阵（Drax+Zoomba+Trumpy）面对手操攻方仅守住 30.5%（抗自动 85.8%）；本套暗影反伤阵高达 72.0% / 99.0%，换主机套 Mainframe 也有 69.3%（42.4 手更快）/ 97.3%。",
                    "如何与上一套纯蛋池 Drax 阵二选一？没有 Inaji 直接用上方 Chomp+Taka+Drax（74.8%）；如果已为了 84.8% 浪人进攻买/练了 Inaji，直接一宠双用放进来即可。",
                    "暗影 3 件套与礼仪盾均在 5v5 暗影副本自产自造，与 Heist 进攻/地牢/Mulcher 进阶通用一套装备，性价比极高。",
                ],
                "tips_en": [
                    "Head-to-head: passive Drax+Zoomba+Trumpy held only 30.5% vs Manual raiders (85.8% vs Auto), while Umbra Ronin hits 72.0% / 99.0% (Mainframe variant: 69.3% in 42.4t / 97.3%).",
                    "Choosing between Drax vs Inaji: without Inaji, run Chomp+Taka+Drax above (74.8%); if you already built Inaji for the 84.8% Ronin Attack squad, reuse it here for zero extra leveling.",
                    "Umbra 3pc + Ceremonial Shield are farmable in 5v5 Umbra and share the exact same loadout across Dungeons, Mulcher, and Heist Attack Mid.",
                ],
            },
            {
                "id": "heist-def-endgame-sustain",
                "mode": "heist_defense",
                "tier": "endgame",
                "tier_zh": "高阶 · 零神话盾阵 53.6%",
                "tier_en": "Endgame · Ronin Shield 53.6%",
                "title_zh": "顶配无重复蛋反伤灵魂盾阵（Inaji + Matoka + Niska · 零神话 Zee）",
                "title_en": "Endgame No-Dupe Ronin Shield Vault (Inaji + Matoka + Niska · Zero Mythics)",
                "summary_zh": "零神话 Zee + 零重复稀缺蛋：直接复用 5v5 暗影队与进攻队练好的普通 Inaji + Matoka + Niska，全程戴灵魂之盾免换号角，8 套广池（含 2 套 Squill）抗手操 53.6% / 抗自动 94.1%！",
                "summary_en": "Zero Mythic Zees & zero duplicate rare eggs: reuses regular Inaji + Matoka + Niska from your 5v5 & Attack roster in Shield of Souls (no Nina needed) to hold 53.6% vs 8 elite Manual raiders (incl. 2× Squill) and 94.1% vs Auto!",
                "evidence": {
                    "win_rate_zh": "抗手操 53.6% · 抗自动 94.1%",
                    "win_rate_en": "vs Manual 53.6% · vs Auto 94.1%",
                    "metric_zh": "抗手操 28.5 手 · 抗自动 23.3 手",
                    "metric_en": "vs Manual 28.5t · vs Auto 23.3t",
                    "modes": [
                        {"kind": "manual", "label_zh": "抗手操攻方", "label_en": "vs Manual Raider", "value_zh": "53.6% (429/800)", "value_en": "53.6% (429/800)", "detail_zh": "28.5 手 · 2.40/3 存活", "detail_en": "28.5t · 2.40/3 alive"},
                        {"kind": "auto", "label_zh": "抗自动攻方", "label_en": "vs Auto Raider", "value_zh": "94.1% (753/800)", "value_en": "94.1% (753/800)", "detail_zh": "23.3 手 · 2.88/3 存活", "detail_en": "23.3t · 2.88/3 alive"},
                    ],
                    "mode_note_zh": "注：游戏内金库防守固定为自动托管（无法手操守库），上述为遭遇 8 套零神话高阶攻方（含 2 套 Squill 反奶与 Taka 清增益队）的广池实测。",
                    "mode_note_en": "Note: Vault defense is always Auto in-game; tested against 8 zero-Mythic elite raiders including 2× Squill anti-heal and Taka dispel squads.",
                    "benchmark_zh": "Lv.99 零神话自动守军 (+20%) vs 8 套高阶攻方（含 2 套 Squill 反奶，各 100 场）",
                    "benchmark_en": "Lv.99 Zero-Mythic Auto Vault (+20%) vs 8× Elite raiders (incl. 2× Squill, 100 runs each)",
                    "sim_preset": "build_heist_def_endgame_sustain",
                },
                "zees": [
                    _bz("inaji", "普通浪人·半伤嘲讽反伤+充能核心", "Regular Ronin · Reflect Taunt + Surge", "2hp2dmg_20"),
                    _bz("matoka", "火系点晕+全队灼烧压血（有 2 只可换双 Matoka）", "Fire Stun + Team Burn (Alt: 2× Matoka)", "3dmg1spd_20"),
                    _bz("niska", "水系群攻削攻+连击破防", "Water AoE Weaken + DEF Shred", "3dmg1spd_20"),
                ],
                "gear": [
                    {"id": "100220061", "label_zh": "Celestial Mask（极稀缺传奇 · 20%吸血）", "label_en": "Celestial Mask (Ultra-Rare Leg · 20% Leech)"},
                    {"id": "100220086", "label_zh": "Soulkeeper 上衣（极稀缺传奇 · +20%护盾）", "label_en": "Soulkeeper Top (Ultra-Rare Leg · +20% Shield)"},
                    {"id": "100220084", "label_zh": "Soulkeeper 裤子（极稀缺传奇 · 全队免死）", "label_en": "Soulkeeper Bottoms (Ultra-Rare Leg · Save)"},
                    {"id": "100220042", "label_zh": "The Mace of Souls（极稀缺传奇 · 半血+60%）", "label_en": "Mace of Souls (Ultra-Rare Leg · +60% <50%)"},
                    {"id": "100220041", "label_zh": "The Shield of Souls（极稀缺传奇 · 消闪避）", "label_en": "Shield of Souls (Ultra-Rare Leg · No Dodge)"},
                ],
                "tips_zh": [
                    "经受住 Squill 反奶与爆发检验：对双 Niska+Matoka 守率 91%、对 Squill+Niska+Matoka 81%、对双 Matoka+Niska 69%，且无需全服极稀缺神话宠（Sacred Inaji / Yutu）。",
                    "省钱省换装：全程戴灵魂之盾与「Heist 进攻高阶」共用一身装备，免购号角 Nina；如果手里有 2 只 Matoka，换成「双 Matoka + Inaji（灵魂盾）」可把抗手操再抬到 55.4%（抗自动 93.3%）。",
                    "想冲零神话守库最高胜率（60.4% 抗手操）且手里凑齐了双 Matoka + Niska，直接选下方「极速号角防阵」。",
                ],
                "tips_en": [
                    "Squill & burst tested: holds 91% vs 2×Niska+Matoka, 81% vs Squill+Niska+Matoka, and 69% vs 2×Matoka+Niska—with zero unbuyable Mythic Zees (no Sacred Inaji / Yutu).",
                    "Zero gear swapping: shares the exact same Shield of Souls loadout as Endgame Attack (no Nina Wach'a needed). If you own 2× Matoka, 2×Matoka + Inaji (Shield) lifts Manual hold rate further to 55.4% (93.3% vs Auto).",
                    "Chasing peak zero-Mythic vault defense (60.4% vs Manual)? Run the 2×Matoka + Niska Nina Speed-Burst Defense right below.",
                ],
            },
            {
                "id": "heist-def-endgame",
                "mode": "heist_defense",
                "tier": "endgame",
                "tier_zh": "高阶 · 零神话号角 60.4%",
                "tier_en": "Endgame · Nina Burst 60.4%",
                "title_zh": "顶配高速群攻号角防阵（双 Matoka + Niska · 零神话 Zee）",
                "title_en": "Endgame Speed-Burst Nina Defense (2× Matoka + Niska · Zero Mythics)",
                "summary_zh": "零神话 Zee 守库第一：无需买不到的创世三神（Inti/Yutu/Karu），双 Matoka + Niska 靠高速群灼烧 + 点晕截杀，8 套高阶广池抗手操 60.4%（24.8 手）、抗自动 93.4%！",
                "summary_en": "#1 zero-Mythic vault defense (no unbuyable Inti/Yutu/Karu): high-speed 2×Matoka + Niska with Mace + Nina Wach'a holds 60.4% vs 8 elite Manual raiders (24.8t) and 93.4% vs Auto!",
                "evidence": {
                    "win_rate_zh": "抗手操 60.4% · 抗自动 93.4%",
                    "win_rate_en": "vs Manual 60.4% · vs Auto 93.4%",
                    "metric_zh": "抗手操 24.8 手 · 抗自动 20.2 手",
                    "metric_en": "vs Manual 24.8t · vs Auto 20.2t",
                    "modes": [
                        {"kind": "manual", "label_zh": "抗手操攻方", "label_en": "vs Manual Raider", "value_zh": "60.4% (483/800)", "value_en": "60.4% (483/800)", "detail_zh": "24.8 手 · 2.41/3 存活", "detail_en": "24.8t · 2.41/3 alive"},
                        {"kind": "auto", "label_zh": "抗自动攻方", "label_en": "vs Auto Raider", "value_zh": "93.4% (747/800)", "value_en": "93.4% (747/800)", "detail_zh": "20.2 手 · 2.89/3 存活", "detail_en": "20.2t · 2.89/3 alive"},
                    ],
                    "mode_note_zh": "注：游戏内金库防守固定为自动托管（无法手操守库），上述为遭遇 8 套零神话高阶攻方（含 2 套 Squill 与清增益队）的广池实测。",
                    "mode_note_en": "Note: Vault defense is always Auto in-game; tested against 8 zero-Mythic elite raiders including 2× Squill and Taka dispel squads.",
                    "benchmark_zh": "Lv.99 零神话自动守军 (+20%) vs 8 套高阶攻方（含 2 套 Squill，各 100 场）",
                    "benchmark_en": "Lv.99 Zero-Mythic Auto Vault (+20%) vs 8× Elite raiders (incl. 2× Squill, 100 runs each)",
                    "sim_preset": "build_heist_def_endgame",
                },
                "zees": [
                    _bz("matoka", "主核火龙·高速点晕+全队灼烧", "Lead Fire Carry · Fast Stun + Team Burn", "2dmg2spd_20"),
                    _bz("matoka", "副核火龙·双火灼烧叠加压血线", "2nd Fire Carry · Stacked AoE Burn", "2dmg2spd_20"),
                    _bz("niska", "水系群攻削攻+连击破防（可换第 3 只 Matoka）", "Water AoE Weaken + Shred (Alt: 3rd Matoka)", "4dmg_20"),
                ],
                "gear": [
                    {"id": "100220061", "label_zh": "Celestial Mask（极稀缺传奇 · 20%吸血）", "label_en": "Celestial Mask (Ultra-Rare Leg · 20% Leech)"},
                    {"id": "100220086", "label_zh": "Soulkeeper 上衣（极稀缺传奇 · +20%护盾）", "label_en": "Soulkeeper Top (Ultra-Rare Leg · +20% Shield)"},
                    {"id": "100220084", "label_zh": "Soulkeeper 裤子（极稀缺传奇 · 全队免死）", "label_en": "Soulkeeper Bottoms (Ultra-Rare Leg · Save)"},
                    {"id": "100220042", "label_zh": "The Mace of Souls（极稀缺传奇 · 半血+60%）", "label_en": "Mace of Souls (Ultra-Rare Leg · +60% <50%)"},
                    {"id": "100620000", "label_zh": "Nina Wach'a（号角 · 强攻守库副手，约 $105）", "label_en": "Nina Wach'a (Burst Defense Off-Hand, ~$105)"},
                ],
                "tips_zh": [
                    "稀缺度提醒：全队零神话 Zee，除号角 Nina Wach'a（全服 106 件、OpenSea 有现货约 $105）外，其余 4 件创世传奇仅 22–26 件且长期无货；中阶玩家请优先使用上方零传奇暗影守库阵。",
                    "同系灵活替补：不想单独买号角也可直接戴灵魂之盾（抗手操 60.1% / 抗自动 94.3% 几乎持平）；手里双 Niska 可换「双 Niska + Matoka」（抗手操 57.8% / 抗自动 89.9%），三 Matoka 可达 61.1%。",
                    "关键避坑：切忌用审判法杖（均血会把满血队友拉下半血，白送攻方灵魂锤 +60% 斩杀）；本阵对双 Niska+Matoka 守率 96%、对双 Squill 反奶队高达 73%–83%。",
                ],
                "tips_en": [
                    "Scarcity note: Zero Mythic Zees needed; aside from Nina Wach'a (106 supply, ~$105 listed), the other 4 Genesis Legendaries have ~22–26 supply and are rarely listed—use the Zero-Legendary Umbra vaults above until endgame.",
                    "Flexible swaps: Shield of Souls works almost identically here (60.1% vs Manual / 94.3% vs Auto) if you prefer not to buy Nina; 2×Niska + Matoka holds 57.8% / 89.9%, and 3×Matoka reaches 61.1%.",
                    "Avoid Judicator's Staff on defense (HP equalization drags healthy allies below 50% into enemy Mace +60% execute range). This vault crushes 2×Niska+Matoka (96%) and both Squill anti-heal raiders (73%–83%).",
                ],
            },
        ],
    }


def export_quests() -> dict:
    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-27",
        "campaign": [
            {
                "part": "Part 1",
                "part_zh": "主线第一章",
                "name": "Finding Your Feet / Back in One Piece",
                "unlock_zh": "解锁首座主线地牢 The Mountainside（5 关，Stage 5 Boss 1,200 HP）",
                "unlock_en": "Unlocks 1st campaign dungeon: The Mountainside (5 stages, Stage 5 boss 1,200 HP)",
                "desc_zh": "v1.21.2 实核流程：Tulek 孵蛋（Zoomba）→ Gathering（Ukkob/Berrek）→ Taming（Coyote 3 守卫战）→ Assembly（Sirel 交 Keystone）解锁 The Mountainside；随后 Back in One Piece（Sirel/Kaya）通关 5 关集齐 3 块 Totem Piece（Stage 1/2/5 掉落；Stage 4 掉绿蛋孵出 Drax），完工得 150 Taming XP + 3× Ancient Jug + Old Staff。",
                "desc_en": "v1.21.2 verified flow: Tulek hatch (Zoomba) → Gathering (Ukkob/Berrek) → Taming (Coyote 3-guard fight) → Assembly (Sirel Keystone) unlocks The Mountainside; Back in One Piece (Sirel/Kaya) clears 5 stages for 3 Totem Pieces (Stages 1/2/5; Stage 4 drops a green Drax egg) and awards 150 Taming XP + 3× Ancient Jug + Old Staff.",
            },
            {
                "part": "Part 2",
                "part_zh": "主线第二章",
                "name": "A Longer Ask",
                "unlock_zh": "解锁 The Overgrowth（8 层）与 The Well（10 层 · 首领 Cragoth）",
                "unlock_en": "Unlocks The Overgrowth (8F) & The Well (10F · Boss: Cragoth)",
                "desc_zh": "完成第一章后在 Sirel 处接取，经 JUNGLE → WILDS 前往 The Overgrowth 入口找 Boru，推进图腾传送网络与中期剧情。",
                "desc_en": "Accepted from Sirel after Part 1: travel via JUNGLE → WILDS to meet Boru outside The Overgrowth, advancing the totem fast-travel storyline and mid-game 5v5 progression.",
            },
            {
                "part": "Part 3",
                "part_zh": "主线第三章",
                "name": "Third Time's the Charm",
                "unlock_zh": "解锁 The Ship（12 层 · Dredger）与 The Wicker（14 层 · Thatch & Thresh）",
                "unlock_en": "Unlocks The Ship (12F · Dredger) & The Wicker (14F · Thatch & Thresh)",
                "desc_zh": "修复第三座图腾，解锁版本综合最优刷级地牢 The Wicker 与藏宝图/首饰掉落。",
                "desc_en": "Restores the 3rd totem and unlocks the game's best all-around XP farm (The Wicker F14) plus Treasure Maps & jewelry.",
            },
        ],
        "quests": [
            {
                "id": "rocky-landing",
                "name": "Rocky Landing",
                "zh": "新手教学 · Rocky Landing",
                "group": "starter",
                "status": "active",
                "status_zh": "生效",
                "status_en": "Active",
                "req_zh": "无前置要求",
                "req_en": "None (Tutorial)",
                "reward_zh": "链下新手 Zee",
                "reward_en": "Starter off-chain Zee",
                "reward_items": ["103030001"],
                "steps_zh": "选初始宠 → 旋转视角找左下洞口 → 击败洞内大蝙蝠拿矿镐 → 挖开巨石跳崖出村。",
                "steps_en": "Pick starter Zee → rotate camera to spot lower-left cave → defeat giant bat for pickaxe → clear rubble and jump off the cliff.",
                "guanguan_url": "https://guanguangjo.notion.site/Rocky-Landing-20a4ff28b1e280a1827ef542ae99868f",
                "jayden_url": "",
            },
            {
                "id": "crooked-but-standing",
                "name": "Crooked, But Standing",
                "zh": "伐木钓鱼烹饪 · Crooked, But Standing",
                "group": "starter",
                "status": "active",
                "status_zh": "生效",
                "status_en": "Active",
                "req_zh": "无前置要求",
                "req_en": "None",
                "reward_zh": "300 伐木/钓鱼/烹饪 XP、500 Spirit、基础斧/锤/鱼竿/鱼饵、解锁钓点",
                "reward_en": "300 Woodcutting/Fishing/Cooking XP, 500 Spirit, starter tools, Fishing spots",
                "reward_items": ["101910000", "103050000", "100420105"],
                "steps_zh": "码头找 Reel → 铁匠旁砍树交木 → 去锯木厂（Sawmill）切木板交回 Reel → 领鱼竿鱼饵在码头钓鱼并拖到营火烤熟 → 回报 Reel。",
                "steps_en": "Talk to Reel at dock → chop log near smithy → cut planks at Sawmill → return to Reel for rod & bait → catch and cook a fish → turn in.",
                "guanguan_url": "https://guanguangjo.notion.site/Crooked-But-Standing-20a4ff28b1e280c996cacfa0880f1793",
                "jayden_url": "https://www.youtube.com/watch?v=BHaNoaDcevI&t=28s",
            },
            {
                "id": "root-of-the-problem",
                "name": "Root of the Problem",
                "zh": "农耕与炼药 · Root of the Problem",
                "group": "starter",
                "status": "active",
                "status_zh": "生效",
                "status_en": "Active",
                "req_zh": "无前置要求",
                "req_en": "None",
                "reward_zh": "300 草药 XP、500 农耕 XP、1,250 Spirit",
                "reward_en": "300 Herbalism XP, 500 Farming XP, 1,250 Spirit",
                "reward_items": ["101710027", "101710016"],
                "steps_zh": "找 Ukkob → 找 Nomu 领 Sunflare Seed → 河边打水浇地等 1 小时收获 → 关键防卡关：去孵化场（Hatchery）旁找 Kleg 领任务版 Empty Vial 与 Stray Teeth（无需刷本买市场）→ 装水 + Sunflare + Stray Teeth 合成 Cure Sickness Potion → 治愈小屋后生病作物交任务。",
                "steps_en": "Talk to Ukkob & Nomu for Sunflare Seed → water & harvest (1 hr) → Anti-softlock key: talk to Kleg next to Hatchery for quest Empty Vial & Stray Teeth (no dungeon grind needed) → fill vial, mix Sunflare + Stray Teeth into Cure Sickness Potion → cure sick crop behind hut.",
                "guanguan_url": "https://guanguangjo.notion.site/Root-of-the-Problem-2094ff28b1e280c88e17eeca86ade966",
                "jayden_url": "https://www.youtube.com/watch?v=BHaNoaDcevI&t=112s",
            },
            {
                "id": "mask-of-roots",
                "name": "Mask of Roots",
                "zh": "根源面具 · Mask of Roots",
                "group": "unlock",
                "status": "active",
                "status_zh": "核心必做",
                "status_en": "Key Unlock",
                "req_zh": "伐木 Lv.10（带斧/镐/锤）",
                "req_en": "Woodcutting Lv.10 (Axe/Pick/Hammer)",
                "reward_zh": "750 伐木 XP、300 采矿/制作 XP、Mask of Roots（打野必掉 Empty Soul）",
                "reward_en": "750 Woodcutting XP, 300 Mining/Crafting XP, Mask of Roots (guaranteed Empty Soul)",
                "reward_items": ["100430000", "103020000"],
                "steps_zh": "找 Loma → 找 Oru 砍 Weeping Wood → 挖铜+锡去西北 RUINS 熔炉炼青铜锭 → 工作台造面具 → 戴上面具才能看见透明火狗 Bark（点击前留空背包格）击败并回报。1.21.2 起戴此面具打任意野生 Zee 必掉 1 个 Empty Soul。",
                "steps_en": "Start with Loma → meet Oru, chop Weeping Wood, mine Copper + Tin, smelt Bronze Bar at RUINS Furnace → craft & equip Mask of Roots to reveal Bark (keep free bag space) → defeat & turn in. Since v1.21.2, wearing it guarantees 1 Empty Soul from any wild Zee.",
                "guanguan_url": "https://guanguangjo.notion.site/Mask-of-Roots-20a4ff28b1e28048a549f7632d88e84f",
                "jayden_url": "https://www.youtube.com/watch?v=BHaNoaDcevI&t=255s",
            },
            {
                "id": "soul-searching",
                "name": "Soul Searching (ex-Soulchain)",
                "zh": "寻魂任务 · Soul Searching（原 Soulchain）",
                "group": "unlock",
                "status": "reworked",
                "status_zh": "1.21.2 重做",
                "status_en": "Reworked 1.21.2",
                "req_zh": "完成 Mask of Roots + 伐木 Lv.20",
                "req_en": "Mask of Roots + Woodcutting Lv.20",
                "reward_zh": "解锁 Soulcrafting 与 Shamanism、元素精华与灵魂",
                "reward_en": "Unlocks Soulcrafting & Shamanism, Essences & Souls",
                "reward_items": ["103020001", "103020002", "103020003"],
                "steps_zh": "戴面具接任务 → 砍山崖大树 → 通关副本拿 Empty Soul 在灵泉制魂 → 战斗必看：Ashurak 的 Zee 带有地/火/水护盾，普攻无效，必须用对应属性 Spear（单体）/ Roar（全体）法术破盾。",
                "steps_en": "Equip Mask of Roots → chop cliff tree → craft souls at a Well → Combat rule: Ashurak's Zees carry Earth/Fire/Water shields immune to basic hits; break with matching Spear (single) or Roar (AoE) shaman spells.",
                "guanguan_url": "https://guanguangjo.notion.site/Soulchain-20a4ff28b1e280e88483f8a8c4a1acbd",
                "jayden_url": "https://www.youtube.com/watch?v=BHaNoaDcevI&t=384s",
            },
            {
                "id": "ore-you-kidding-me",
                "name": "Ore You Kidding Me?",
                "zh": "铁矿整蛊 · Ore You Kidding Me?",
                "group": "mid",
                "status": "active",
                "status_zh": "生效",
                "status_en": "Active",
                "req_zh": "烹饪 Lv.15 / 钓鱼 Lv.15（竹竿及以上）",
                "req_en": "Cooking Lv.15 / Fishing Lv.15 (Bamboo+ Pole)",
                "reward_zh": "1,250 烹饪 XP、500 钓鱼/农耕 XP、2× Ornate Bottle",
                "reward_en": "1,250 Cooking XP, 500 Fishing/Farming XP, 2× Ornate Bottle",
                "reward_items": ["133800002", "135100001"],
                "steps_zh": "找仓库旁 Gorrin 接任务 → 带 15 铁矿找 Brenk（被整蛊）→ 找 Ukkob 拿空瓶 → 水瓶 + Sunflare + 稀有鱼 Glooper 混合后到营火煮成 Pink Dye → 交给 Brenk 再送至 Well of Mirages 旁老鹰 → 回报 Gorrin。",
                "steps_en": "Accept from Gorrin near Stash → bring 15 Iron Ores to Brenk → get Empty Vial from Ukkob → mix water + Sunflare + Glooper, cook at campfire into Pink Dye → show Brenk → deliver to eagle near Well of Mirages → return to Gorrin.",
                "guanguan_url": "https://guanguangjo.notion.site/Ore-You-Kidding-Me-2184ff28b1e28023a81acaac8ddd983d",
                "jayden_url": "https://www.youtube.com/watch?v=P3pKWvBBGCk&t=39s",
            },
            {
                "id": "the-oath",
                "name": "The Oath",
                "zh": "誓言 · The Oath（解锁无尽试炼）",
                "group": "unlock",
                "status": "active",
                "status_zh": "核心解锁",
                "status_en": "Key Unlock",
                "req_zh": "钓鱼/制作/采矿 Lv.25、烹饪 Lv.30（开大门需采矿 Lv.30 + 锤子 + 携带 Chaka）",
                "req_en": "Fishing/Crafting/Mining Lv.25, Cooking Lv.30 (Mining Lv.30 + Hammer + Chaka follower to finish)",
                "reward_zh": "大量生活 XP、Totem Flask、解锁 Hollow Trials（无尽试炼）与孵化 The Oath 蛋",
                "reward_en": "Major skill XP, Totem Flask, unlocks Hollow Trials & Oath Eggs",
                "reward_items": ["133800004"],
                "steps_zh": "山上找 Inaji 拿 Licked Raddish → 设 Chaka 跟随，背包长按 Track 跟 3 次烟雾 → 领特制鱼饵钓烤鱼 → 在 Oru 处造 Spirit Totem → 跑 3 位 NPC（铁匠 10 水桶、农田旁 Moonbloom + Strange Cake、排行榜旁 NPC）→ 带锤子开大门战 Boss。",
                "steps_en": "Speak to Inaji → set Chaka as follower, long-click Licked Raddish to Track smoke 3× → catch/cook special fish → craft Spirit Totem at Oru → finish 3 NPC favors (10 Buckets, Moonbloom + Strange Cake, leaderboard NPC) → open Hollow gate with Hammer & beat boss.",
                "guanguan_url": "https://guanguangjo.notion.site/The-Oath-2184ff28b1e280d49ba8e27846ae59e4",
                "jayden_url": "https://www.youtube.com/watch?v=P3pKWvBBGCk&t=164s",
            },
            {
                "id": "a-cut-made",
                "name": "A Cut Made",
                "zh": "暗影解锁 · A Cut Made",
                "group": "unlock",
                "status": "active",
                "status_zh": "核心解锁",
                "status_en": "Key Unlock",
                "req_zh": "草药/萨满 Lv.25、采矿/生火 Lv.30、解锁永恒沉眠地牢、1 只可献祭链下 Zee",
                "req_en": "Herbalism/Shamanism Lv.25, Mining/Firemaking Lv.30, Eternal Slumber, 1 off-chain Zee",
                "reward_zh": "丰厚技能 XP、Totem Flask、解锁 5v5 Stronghold of Umbra",
                "reward_en": "Major skill XP, Totem Flask, unlocks 5v5 Stronghold of Umbra",
                "reward_items": ["133800004", "135110007"],
                "steps_zh": "找 Waka 调查 7 只虚弱 Zee → 找 Kurei 连续对话 3 次 → 回主城找 Tuno 领紫粉 → Herbalism Lv.25 合成 Potion of Truth 交 Kurei → 集齐 3 碎片（锯木厂 3 件 Lv.30 木制品 / 拾取 / 挖煤随机掉）→ 6 根 Lv.30 木头 + 打火石按序点火柱 → 献祭 1 只链下 Zee → 击败门口守卫。",
                "steps_en": "Talk to Waka → inspect 7 weakened Zees → talk to Kurei 3 times → get purple powder from Tuno → brew Potion of Truth (Herbalism Lv.25) → collect 3 fragments (3× Lv.30 Sawmill crafts, ground pickup, Coal mining drop) → light pillars in order with 6× Lv.30 logs + Flint → sacrifice 1 off-chain Zee → defeat guardian.",
                "guanguan_url": "https://guanguangjo.notion.site/A-Cut-Made-2324ff28b1e28064b0aed71dd7efbfb6",
                "jayden_url": "https://www.youtube.com/watch?v=RKL0jec06ww&t=59s",
            },
            {
                "id": "opening-bite",
                "name": "Opening Bite",
                "zh": "开胃菜 · Opening Bite（解锁 Zobi 骰子）",
                "group": "mid",
                "status": "active",
                "status_zh": "生效",
                "status_en": "Active",
                "req_zh": "Stray Teeth ×1 + 100 Spirit",
                "req_en": "1× Stray Teeth + 100 Spirit",
                "reward_zh": "Ornate Bottle、解锁 Zobi 骰子小游戏",
                "reward_en": "Ornate Bottle, unlocks Game of Zobi",
                "reward_items": ["133800002", "101710007"],
                "steps_zh": "找帐篷外 NPC → 把 Stray Teeth 交给屋内 Talu'ren → 玩完 1 局 Zobi（输赢不论）→ 再对话即可。",
                "steps_en": "Talk to NPC outside tent → hand Stray Teeth to Talu'ren → finish one game of Zobi (win or lose) → speak to Talu'ren again.",
                "guanguan_url": "https://guanguangjo.notion.site/Opening-Bite-2504ff28b1e280dca72bc841dbf3d78a",
                "jayden_url": "https://www.youtube.com/watch?v=RKL0jec06ww&t=396s",
            },
            {
                "id": "just-one-more-thing",
                "name": "Just One More Thing",
                "zh": "已暂停 · Just One More Thing",
                "group": "disabled",
                "status": "disabled",
                "status_zh": "1.21.0 已禁用",
                "status_en": "Disabled 1.21.0",
                "req_zh": "—",
                "req_en": "—",
                "reward_zh": "官方已暂停（保留旧进度）",
                "reward_en": "Paused by team (progress preserved)",
                "reward_items": [],
                "steps_zh": "自 v1.21.0 起已官方禁用，等待后续重新启用公告；新玩家无需按旧视频满世界找 NPC。",
                "steps_en": "Disabled since v1.21.0 with existing progress preserved. Skip until officially re-enabled.",
                "guanguan_url": "https://guanguangjo.notion.site/Just-One-More-Thing-2504ff28b1e280c0862ee0b0b24d0cd8",
                "jayden_url": "https://www.youtube.com/watch?v=RKL0jec06ww&t=309s",
            },
        ],
    }


def export_mulcher() -> dict:
    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-28",
        "boss": {
            "name": "Mulcher",
            "level": 70,
            "element": "Grass",
            "hp": 120000,
            "max_shamans": 30,
            "respawn_minutes": 30,
            "daily_cap": 100,
            "ama_date": "2026-12-17",
            "ama_respawn_t": 93,
            "ama_drops_t": 2066,
        },
        "drops": [
            {"item": "Sunflare Seed ×3–5", "pct": 17.98, "highlight": False},
            {"item": "Moonbloom Seed ×3–5", "pct": 17.97, "highlight": False},
            {"item": "Vial of Water ×1–2", "pct": 11.20, "highlight": False},
            {"item": "Stray Teeth", "pct": 11.20, "highlight": False},
            {"item": "Frozen Scales", "pct": 11.20, "highlight": False},
            {"item": "Strange Cake", "pct": 11.20, "highlight": False},
            {"item": "Tickly Feather", "pct": 8.75, "highlight": False},
            {"item": "Crimsoncap Spore", "pct": 6.12, "highlight": False},
            {"item": "Vulcan's Coal", "pct": 1.75, "highlight": False},
            {"item": "Moku Egg", "pct": 1.00, "highlight": True},
            {"item": "Tentaflora Seed", "pct": 0.88, "highlight": False},
            {"item": "Mulch Pile (Summon)", "pct": 0.75, "highlight": True},
        ],
    }


def export_battle_sim(source_root: Path, zees_data: dict, items_data: dict) -> dict:
    """Export sanitized combat engine dataset for the interactive 3v3/5v5 Battle Simulator."""
    sim_dir = source_root / "develop/sprint-0/doc/SAGE/Zee通用战斗策略/普攻拟合/技能覆盖"
    gear_catalog_path = sim_dir / "gear_catalog.json"
    gear_1214_path = source_root / "develop/regression_cases/combat-v1/gear-1214.json"
    if not gear_catalog_path.is_file() or not gear_1214_path.is_file():
        raise SystemExit(f"Missing simulator source tables under {source_root}")

    raw_gear = json.loads(gear_catalog_path.read_text(encoding="utf-8"))
    items_by_id = {str(it["id"]): it for it in items_data["items"]}

    slot_map = {
        "mask": "mask",
        "shirt": "shirt",
        "pants": "pants",
        "rightHandItem": "weapon",
        "leftHandItem": "offhand",
        "ring": "ring",
        "neckless": "necklace",
    }
    stat_key_map = {
        "hitpoints": "hp",
        "damage": "dmg",
        "defense": "def",
        "critical": "crt",
        "speed": "spd",
    }

    zh_gear_names = {
        "100220042": "灵魂钉头锤",
        "100220040": "宝藏法杖",
        "100740004": "狐狸法杖",
        "100420029": "利爪",
        "100120010": "克莱因法杖",
        "100220041": "灵魂之盾",
        "100620000": "号角 (Nina Wach'a)",
        "100730004": "审判法杖",
        "100730005": "暗影礼仪盾",
        "100730006": "雕饰骨盾",
        "100220061": "天体面具",
        "100220062": "大脚怪面具",
        "100220063": "阿努纳奇面具",
        "100220085": "灵魂守望者面具",
        "100220086": "灵魂守望者上衣",
        "100220084": "灵魂守望者裤子",
        "100220029": "帕查面具（火）",
        "100220030": "帕查上衣（火）",
        "100220028": "帕查裤子（火）",
        "100220027": "乌瓦齐面具（水）",
        "100220025": "乌瓦齐上衣（水）",
        "100220026": "乌瓦齐裤子（水）",
        "100220032": "乌鲁米面具（草）",
        "100220033": "乌鲁米上衣（草）",
        "100220031": "乌鲁米裤子（草）",
        "100730001": "暗影面具",
        "100730002": "暗影上衣",
        "100730003": "暗影裤子",
        "100740001": "狐花面具",
        "100740002": "狐花上衣",
        "100740003": "狐花裤子",
        "100120008": "主机面具",
        "100120009": "主机上衣",
        "100120006": "主机裤子",
        "100420026": "鸟人面具",
        "100420027": "鸟人上衣",
        "100420028": "鸟人裤子",
        "100120011": "曲线羊驼面具",
        "103010009": "扭纹金戒",
        "103010010": "螺旋金链",
        "100220065": "苏帕伊面具",
        "100220036": "战士面具",
        "100220078": "骨甲护胸",
        "100220016": "冬日毛裤",
        "100220012": "战士护腿",
    }

    single_passives = {
        "100220085": [
            {
                "key": "more_heal",
                "value": 0.2,
                "overflow_shield": 0.5,
                "label_zh": "受疗+20% · 溢出50%转盾",
                "label_en": "+20% Heal · 50% Overheal Shield",
            }
        ],
        "100220086": [
            {
                "key": "more_shield",
                "value": 0.2,
                "label_zh": "护盾强度 +20%",
                "label_en": "+20% Shield Strength",
            }
        ],
        "100220084": [
            {
                "key": "round_cd_reset",
                "chance": 0.08,
                "label_zh": "换轮 8% 概率重置冷却",
                "label_en": "8% Chance to Reset CDs Each Round",
            }
        ],
        "100220061": [
            {
                "key": "lifesteal",
                "value": 0.2,
                "label_zh": "固定 20% 吸血",
                "label_en": "Flat 20% Lifesteal",
            }
        ],
        "100220063": [
            {
                "key": "max_hit_cap",
                "value": 0.4,
                "label_zh": "单手生命损失封顶 40%",
                "label_en": "Single-Turn HP Loss Capped at 40%",
            }
        ],
        "100220062": [
            {
                "key": "shield_shatter",
                "team_dmg_bonus": 0.2,
                "burst_ratio": 0.4,
                "max_stacks": 3,
                "label_zh": "破盾 40% 溅射爆炸 + 全队+20%攻(上限3层)",
                "label_en": "Shield Break: 40% AoE Burst + 20% Team DMG (max 3x)",
            }
        ],
        "100220042": [
            {
                "key": "low_hp_execute",
                "hp_pct": 0.5,
                "dmg_bonus": 0.6,
                "label_zh": "目标<50%HP时攻击+60%(含灼烧)",
                "label_en": "+60% ATK vs Targets Below 50% HP (incl. Burn)",
            }
        ],
        "100220040": [
            {
                "key": "basic_pierce",
                "value": 0.25,
                "label_zh": "普攻无视目标 25% 防御",
                "label_en": "Basic Attacks Ignore 25% DEF",
            }
        ],
        "100740004": [
            {
                "key": "spirit_bounce",
                "chance": 0.1,
                "primary_scale": 0.2,
                "secondary_scale": 0.22,
                "label_zh": "普攻 10% 触发 +20% 追击并弹射 22%",
                "label_en": "Basic 10% Proc: +20% Hit & 22% Bounce",
            }
        ],
        "100220041": [
            {
                "key": "no_dodge",
                "value": 1,
                "label_zh": "攻击必中（消除自然闪避）",
                "label_en": "Cannot Be Naturally Dodged",
            }
        ],
        "100620000": [
            {
                "key": "switch_stats",
                "dmg_pct": 0.25,
                "def_pct": 0.25,
                "label_zh": "每回合交替 +25% 攻 / +25% 防",
                "label_en": "Alternates +25% ATK / +25% DEF Each Round",
            }
        ],
        "100730004": [
            {
                "key": "hp_equalize",
                "value": 1,
                "label_zh": "每回合初均分存活全队血量比例",
                "label_en": "Equalizes Living Team HP% Each Round",
            }
        ],
        "100120008": [
            {
                "key": "round_atk",
                "value": 0.07,
                "max_rounds": 3,
                "label_zh": "每轮 +7% 攻（最高 3 层）",
                "label_en": "+7% ATK/Round (max 3x)",
            }
        ],
        "100120009": [
            {
                "key": "round_def",
                "value": 0.07,
                "max_rounds": 3,
                "label_zh": "每轮 +7% 防（最高 3 层）",
                "label_en": "+7% DEF/Round (max 3x)",
            }
        ],
        "100120006": [
            {
                "key": "round_spd",
                "value": 8,
                "max_rounds": 3,
                "label_zh": "每轮 +8 速（最高 3 层）",
                "label_en": "+8 SPD/Round (max 3x)",
            }
        ],
    }

    extra_gear = {
        "100120011": {
            "name": "Curve Llama Mask",
            "slot": "mask",
            "family": "",
            "attributes": [
                ["hitpoints", "int", -100],
                ["hitpoints", "percent", -0.25],
                ["damage", "int", 16],
                ["damage", "percent", 0.05],
                ["critical", "percent", 0.4],
            ],
        },
        "100220032": {
            "name": "Ullumi Set Mask",
            "slot": "mask",
            "family": "Ullumi",
            "attributes": [
                ["damage", "int", 24],
                ["damage", "percent", 0.1],
                ["hitpoints", "int", -50],
                ["hitpoints", "percent", -0.05],
            ],
        },
        "100740001": {
            "name": "Foxblossom Mask",
            "slot": "mask",
            "family": "Foxblossom",
            "attributes": [
                ["damage", "int", 8],
                ["damage", "percent", 0.03],
                ["defense", "int", -8],
                ["hitpoints", "int", 100],
                ["hitpoints", "percent", 0.02],
                ["speed", "int", 8],
            ],
        },
        "100420026": {
            "name": "Bird Person Mask",
            "slot": "mask",
            "family": "Bird Person",
            "attributes": [
                ["hitpoints", "int", 150],
                ["hitpoints", "percent", 0.05],
            ],
        },
        "100420027": {
            "name": "Bird Person Top",
            "slot": "shirt",
            "family": "Bird Person",
            "attributes": [
                ["defense", "int", 24],
                ["defense", "percent", 0.05],
            ],
        },
    }

    rarity_rank = {"Mythic": 0, "Legendary": 1, "Epic": 2, "Rare": 3, "Common": 4}
    equipment: list[dict] = []
    merged_gear = {**raw_gear, **extra_gear}
    for code, row in merged_gear.items():
        if code in ("101020002", "135200010", "135200011"):
            continue
        slot = slot_map.get(row["slot"], row["slot"])
        family = "Bird Person" if code == "100420028" else row.get("family", "")
        meta_item = items_by_id.get(code, {})
        rarity = meta_item.get("rarity", "Common")
        if code in ("103010009", "103010010"):
            rarity = "Rare"
        attrs = []
        for stat, kind, val in row.get("attributes", []):
            attrs.append([stat_key_map.get(stat, stat), "flat" if kind == "int" else "pct", val])
        equipment.append(
            {
                "id": code,
                "name_en": row["name"],
                "name_zh": zh_gear_names.get(code, row["name"]),
                "slot": slot,
                "rarity": rarity,
                "family": family,
                "stats": attrs,
                "passives": single_passives.get(code, []),
            }
        )
    equipment.sort(key=lambda x: (x["slot"], rarity_rank.get(x["rarity"], 9), 0 if x["passives"] or x["family"] else 1, x["name_en"]))

    sets = [
        {
            "family": "Soul Keeper",
            "name_zh": "灵魂守望者套",
            "name_en": "Soulkeeper Set",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "lethal_save", "heal": 0.1},
            "desc_zh": "全队共享 1 次濒死免死，晕 1 回合解控后恢复 10% 最大生命",
            "desc_en": "Team-wide once-per-battle lethal save; restores 10% max HP after 1-turn stun",
        },
        {
            "family": "Pacha",
            "name_zh": "帕查套（火）",
            "name_en": "Pacha Set (Fire)",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "element_hp_dmg", "element": "fire", "hp_needed": 0.8, "dmg_bonus": 0.4},
            "desc_zh": "火系 Zee 血量 > 80% 时攻击 +40%",
            "desc_en": "Fire Zees gain +40% ATK while above 80% HP",
        },
        {
            "family": "Uwatsi",
            "name_zh": "乌瓦齐套（水）",
            "name_en": "Uwatsi Set (Water)",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "element_hp_dmg", "element": "water", "hp_needed": 0.8, "dmg_bonus": 0.4},
            "desc_zh": "水系 Zee 血量 > 80% 时攻击 +40%",
            "desc_en": "Water Zees gain +40% ATK while above 80% HP",
        },
        {
            "family": "Ullumi",
            "name_zh": "乌鲁米套（草）",
            "name_en": "Ullumi Set (Grass)",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "element_hp_dmg", "element": "grass", "hp_needed": 0.8, "dmg_bonus": 0.4},
            "desc_zh": "草系 Zee 血量 > 80% 时攻击 +40%",
            "desc_en": "Grass Zees gain +40% ATK while above 80% HP",
        },
        {
            "family": "Umbra",
            "name_zh": "暗影套",
            "name_en": "Umbra Set",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "missing_hp_lifesteal", "step": 0.2, "rate_per_step": 0.05},
            "desc_zh": "按损失血量分档提供 5%–25% 吸血（与天体面具独立叠加）",
            "desc_en": "5%–25% Lifesteal scaling with missing HP (stacks with Celestial Mask)",
        },
        {
            "family": "Foxblossom",
            "name_zh": "狐花套",
            "name_en": "Foxblossom Set",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "ability_dodge", "chance": 0.1},
            "desc_zh": "己方全体 10% 概率闪避敌方技能",
            "desc_en": "10% chance for your Zees to dodge enemy abilities",
        },
        {
            "family": "Mainframe",
            "name_zh": "主机套",
            "name_en": "Mainframe Set",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "max_stack_pulse", "power": 15},
            "desc_zh": "叠满 3 层后每回合初释放一次全队脉冲群伤",
            "desc_en": "At 3 stacks, triggers team-wide Overload AoE pulse each round",
        },
        {
            "family": "Bird Person",
            "name_zh": "鸟人套",
            "name_en": "Bird Person Set",
            "required_slots": ["shirt", "pants"],
            "effect": {"key": "unique_elements_dmg", "dmg_bonus": 0.1},
            "desc_zh": "出战队伍无重复属性时全队攻击 +10%",
            "desc_en": "+10% ATK for the team when active Zees share no duplicate elements",
        },
    ]

    # Exact calibrated skill definitions across all 27 Zee species (48 skills)
    skills = {
        "direct_attack": {"name_en": "Direct Attack", "name_zh": "普通攻击", "cd": 0, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 95}}},
        "inti_action0": {"name_en": "Smite", "name_zh": "光辉惩击", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 144}, "stealBuffs": True}},
        "inti_action1": {"name_en": "The Beginning", "name_zh": "太初清场", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 69}, "dispel": True}},
        "yutu_action0": {"name_en": "North Star", "name_zh": "北辰弹星", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 65, "bounceModifier": -0.15}, "stun": {"turns": 1}, "firstStun": True}},
        "yutu_action1": {"name_en": "Cosmic Tempest", "name_zh": "星界风暴", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 52}, "burn": {"turns": 2, "value": 52}}},
        "karu_action0": {"name_en": "Devour", "name_zh": "虚空吞噬", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 86}, "bloodthirst": {"value": 0.5}}},
        "karu_action1": {"name_en": "The End", "name_zh": "终焉吸魂", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 43}, "bloodthirst": {"value": 0.5}}},
        "ronin_action_1": {"name_en": "Transcendence", "name_zh": "超凡嘲讽", "cd": 2, "target_team": "same", "target_type": "self", "data": {"taunt": {"turns": 1}, "reflect": {"turns": 1, "value": 0.5, "damageReduceValue": 0.5}}},
        "ronin_action_2": {"name_en": "Empyrean Echo", "name_zh": "天界回响", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 50}, "shieldModifier": {"value": 0.5}}},
        "lama_legendary_evo_1": {"name_en": "Shapeshifter", "name_zh": "幻形复制", "cd": 2, "target_team": "other", "target_type": "target", "data": {"copy": True}},
        "lama_legendary_evo_2": {"name_en": "Monty's Box", "name_zh": "三箱戏法", "cd": 2, "target_team": "same", "target_type": "self", "data": {"boxDamage": {"value": 74}}},
        "lama_basic_evo_1": {"name_en": "Shapeshifter", "name_zh": "幻形复制", "cd": 3, "target_team": "other", "target_type": "target", "data": {"copy": True}},
        "lama_basic_evo_2": {"name_en": "Monty's Box", "name_zh": "三箱戏法", "cd": 3, "target_team": "same", "target_type": "self", "data": {"boxDamage": {"value": 74}}},
        "niska_action0": {"name_en": "Egg-cite", "name_zh": "连蛋破防", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 65, "weight": [0.15, 0.7, 0.15]}, "defenceDebuff": {"value": -0.2, "turns": 1}}},
        "niska_action1": {"name_en": "Deluge-ional", "name_zh": "怒潮削攻", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 78}, "damageDebuff": {"value": -0.2, "turns": 1}}},
        "matoka_action0": {"name_en": "Seeing Red", "name_zh": "怒火冲撞", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 110}, "stun": {"turns": 1}}},
        "matoka_action1": {"name_en": "Rain Fire", "name_zh": "烈焰流星", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 58}, "burn": {"turns": 2, "value": 34}}},
        "tonga_action0": {"name_en": "Forest's Kiss", "name_zh": "林间连吮", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 67, "weight": [0.15, 0.7, 0.15]}, "bloodthirst": {"value": 0.5}}},
        "tonga_action1": {"name_en": "Amphibian Assault", "name_zh": "灵蛙群破", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 55}, "defenceDebuff": {"value": -0.2, "turns": 1}}},
        "fox_evo_1": {"name_en": "Multi-attack", "name_zh": "多重灵弹", "cd": 1, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 60, "weight": [0.15, 0.7, 0.15]}}},
        "fox_fire_evo_2": {"name_en": "Roasted", "name_zh": "炙烤炎球", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 89}, "burn": {"turns": 2, "value": 45}, "empowered": {"value": 0.2, "stun": {"turns": 1}}}},
        "fox_water_evo_2": {"name_en": "Bounce Back", "name_zh": "水弹沉寂", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 55, "bounceModifier": -0.15}, "empowered": {"value": 0.2, "silence": {"turns": 1}}}},
        "fox_grass_evo_2": {"name_en": "Roots Global", "name_zh": "缠根显形", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 62}, "empowered": {"value": 0.2, "reveal": True}}},
        "fox_radiant_evo_2": {"name_en": "Flash Bang", "name_zh": "闪光弹射", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 55, "bounceModifier": -0.15}, "empowered": {"value": 0.2, "blind": {"turns": 1}}}},
        "fox_dark_matter_evo_2": {"name_en": "Lights Out", "name_zh": "暗夜熄灯", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 48}, "empowered": {"value": 0.2, "healReduction": {"value": 0.5, "turns": 2}}}},
        "fox_astral_evo_2": {"name_en": "Comet", "name_zh": "星陨诅咒", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 89}, "burn": {"turns": 2, "value": 45}, "empowered": {"value": 0.2, "healToDamage": {"turns": 2}}}},
        "chomp_evo_1": {"name_en": "Fishy Business", "name_zh": "跃鱼弹晕", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 95, "bounceModifier": -0.15}, "stun": {"turns": 1}, "firstStun": True}},
        "chomp_evo_2": {"name_en": "Tricky Tooth", "name_zh": "潜影利齿", "cd": 3, "target_team": "same", "target_type": "self", "data": {"stealth": {"turns": 1}, "damageBuff": {"value": 0.5, "turns": 1}}},
        "gongo_evo_1": {"name_en": "Rejuvenating Spines", "name_zh": "复苏棘刺", "cd": 2, "target_team": "same", "target_type": "target", "data": {"damageBuff": {"value": 0.5, "turns": 1}, "healOvertime": {"value": 0.107, "turns": 2}}},
        "gongo_evo_2": {"name_en": "Groove Vibe", "name_zh": "荆棘反晕盾", "cd": 2, "target_team": "same", "target_type": "target", "data": {"shield": {"value": 0.11}, "thorns": 2}},
        "taka_evo_1": {"name_en": "Seeds of Destruction", "name_zh": "毁灭之种", "cd": 2, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 65}, "dispel": True}},
        "taka_evo_2": {"name_en": "Rock Whisperer", "name_zh": "磐岩护盾", "cd": 2, "target_team": "same", "target_type": "self", "data": {"shield": {"value": 0.265}, "shieldAttackBuff": 0.5}},
        "zoomba_evo_1": {"name_en": "Bee Positive!", "name_zh": "蜂群疗愈", "cd": 2, "target_team": "same", "target_type": "all", "data": {"heal": {"value": 0.107}, "cleanse": True}},
        "zoomba_evo_2": {"name_en": "Bee Gone!", "name_zh": "蜂蜜盲烧", "cd": 3, "target_team": "other", "target_type": "target", "data": {"blind": {"turns": 2}, "burn": {"turns": 2, "value": 123}}},
        "drax_evo_1": {"name_en": "Nature's Calling", "name_zh": "自然格挡", "cd": 2, "target_team": "same", "target_type": "self", "data": {"taunt": {"turns": 1}, "blockShield": {"value": 0.1}}},
        "drax_evo_2": {"name_en": "Tough Snake", "name_zh": "硬蛇爆盾", "cd": 3, "target_team": "same", "target_type": "self", "data": {"explosiveShield": {"value": 0.4, "turns": 2}}},
        "trumpy_evo_1": {"name_en": "Reverse Harm", "name_zh": "反噬嘲讽", "cd": 2, "target_team": "same", "target_type": "self", "data": {"taunt": {"turns": 1}, "reflect": {"turns": 1, "value": 0.4, "damageReduceValue": 0.4}}},
        "trumpy_evo_2": {"name_en": "Trunk Smooch", "name_zh": "蓄伤反击", "cd": 2, "target_team": "both", "target_type": "target", "data": {"absorb": {"maxValueModifier": 0.4, "modifier": 2.5}}},
        "squill_evo_1": {"name_en": "Bouncing Bubble", "name_zh": "弹跳泡泡", "cd": 2, "target_team": "same", "target_type": "target", "data": {"heal": {"value": 0.1}, "blockShield": {"value": 0}}},
        "squill_evo_2": {"name_en": "So Toxic!", "name_zh": "剧毒诅咒", "cd": 3, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 115}, "healToDamage": {"turns": 2}}},
        "hotpot_evo_1": {"name_en": "Pot-ector", "name_zh": "铁锅护嘲", "cd": 2, "target_team": "same", "target_type": "self", "data": {"taunt": {"turns": 1}, "shield": {"value": 0.265}}},
        "hotpot_evo_2": {"name_en": "Hot Plot", "name_zh": "沸锅转盾", "cd": 3, "target_team": "other", "target_type": "all", "data": {"damage": {"value": 50}, "damageToShield": 0.5}},
        "chaka_evo_1": {"name_en": "Flaming Breath", "name_zh": "烈焰吐息", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 105}, "burn": {"turns": 2, "value": 50}}},
        "chaka_evo_2": {"name_en": "Burn-e-rang", "name_zh": "焰棘反噬", "cd": 2, "target_team": "same", "target_type": "self", "data": {"reflect": {"turns": 1, "value": 0.3, "damageReduceValue": 0.3}, "bloodthirst": {"value": 0.5}, "damageBuff": {"value": 0.5, "turns": 1}}},
        "rako_evo_1": {"name_en": "Hex Shot", "name_zh": "咒影致盲", "cd": 2, "target_team": "other", "target_type": "target", "data": {"damage": {"value": 70}, "blind": {"turns": 1}}},
        "rako_evo_2": {"name_en": "Fade Out", "name_zh": "潜影群袭", "cd": 3, "target_team": "same", "target_type": "self", "data": {"stealth": {"turns": 1}, "targetAllBuff": {"turns": 1}}},
        "moku_evo_1": {"name_en": "Pile On", "name_zh": "落叶嘲讽", "cd": 2, "target_team": "same", "target_type": "self", "data": {"taunt": {"turns": 1}, "damageReduce": {"turns": 1, "value": 0.4}}},
        "moku_evo_2": {"name_en": "Fall Back", "name_zh": "落叶伏击", "cd": 3, "target_team": "same", "target_type": "self", "data": {"taunt": {"turns": 1}, "leafHide": {"turns": 1, "aoePower": 70, "canCrit": True}}},
    }

    # Cross-check overlapping archived combat configs against gear-1214.json
    archived_cfg = json.loads(gear_1214_path.read_text(encoding="utf-8")).get("cfg", {})
    for sk_id, acfg in archived_cfg.items():
        if sk_id not in skills:
            continue
        scfg = skills[sk_id]
        if acfg.get("cooldown") is not None and scfg["cd"] != acfg["cooldown"]:
            raise SystemExit(f"Skill CD mismatch vs gear-1214.json for {sk_id}: {scfg['cd']} != {acfg['cooldown']}")
        if acfg.get("targetTeam") and scfg["target_team"] != acfg["targetTeam"]:
            raise SystemExit(f"Skill targetTeam mismatch for {sk_id}")
        if acfg.get("targetType") and scfg["target_type"] != acfg["targetType"]:
            raise SystemExit(f"Skill targetType mismatch for {sk_id}")
        a_dmg = (acfg.get("data") or {}).get("damage", {}).get("value")
        s_dmg = (scfg.get("data") or {}).get("damage", {}).get("value")
        if a_dmg is not None and s_dmg != a_dmg:
            raise SystemExit(f"Skill damage power mismatch for {sk_id}: {s_dmg} != {a_dmg}")

    species_kits = {
        "inti": {"single_stage": True, "evo1": ["direct_attack", "inti_action0", "inti_action1"], "evo2": ["direct_attack", "inti_action0", "inti_action1"], "innate": []},
        "yutu": {"single_stage": True, "evo1": ["direct_attack", "yutu_action0", "yutu_action1"], "evo2": ["direct_attack", "yutu_action0", "yutu_action1"], "innate": []},
        "karu": {"single_stage": True, "evo1": ["direct_attack", "karu_action0", "karu_action1"], "evo2": ["direct_attack", "karu_action0", "karu_action1"], "innate": []},
        "sacred-inaji": {"single_stage": True, "evo1": ["direct_attack", "ronin_action_1", "ronin_action_2"], "evo2": ["direct_attack", "ronin_action_1", "ronin_action_2"], "innate": ["ronin_surge"]},
        "funky-curve-llama": {"single_stage": False, "evo1": ["direct_attack", "lama_legendary_evo_1"], "evo2": ["direct_attack", "lama_legendary_evo_1", "lama_legendary_evo_2"], "innate": []},
        "niska": {"single_stage": True, "evo1": ["direct_attack", "niska_action0", "niska_action1"], "evo2": ["direct_attack", "niska_action0", "niska_action1"], "innate": []},
        "matoka": {"single_stage": True, "evo1": ["direct_attack", "matoka_action0", "matoka_action1"], "evo2": ["direct_attack", "matoka_action0", "matoka_action1"], "innate": []},
        "shukti": {"single_stage": True, "evo1": ["direct_attack", "tonga_action0", "tonga_action1"], "evo2": ["direct_attack", "tonga_action0", "tonga_action1"], "innate": []},
        "inaji": {"single_stage": True, "evo1": ["direct_attack", "ronin_action_1", "ronin_action_2"], "evo2": ["direct_attack", "ronin_action_1", "ronin_action_2"], "innate": ["ronin_surge"]},
        "curve-llama": {"single_stage": False, "evo1": ["direct_attack", "lama_basic_evo_1"], "evo2": ["direct_attack", "lama_basic_evo_1", "lama_basic_evo_2"], "innate": []},
        "fipsa": {"single_stage": False, "evo1": ["direct_attack", "fox_evo_1"], "evo2": ["direct_attack", "fox_evo_1", "fox_fire_evo_2"], "innate": ["fox_charge"]},
        "wapsa": {"single_stage": False, "evo1": ["direct_attack", "fox_evo_1"], "evo2": ["direct_attack", "fox_evo_1", "fox_water_evo_2"], "innate": ["fox_charge"]},
        "grapsa": {"single_stage": False, "evo1": ["direct_attack", "fox_evo_1"], "evo2": ["direct_attack", "fox_evo_1", "fox_grass_evo_2"], "innate": ["fox_charge"]},
        "gaisma": {"single_stage": False, "evo1": ["direct_attack", "fox_evo_1"], "evo2": ["direct_attack", "fox_evo_1", "fox_radiant_evo_2"], "innate": ["fox_charge"]},
        "tumsa": {"single_stage": False, "evo1": ["direct_attack", "fox_evo_1"], "evo2": ["direct_attack", "fox_evo_1", "fox_dark_matter_evo_2"], "innate": ["fox_charge"]},
        "kosma": {"single_stage": False, "evo1": ["direct_attack", "fox_evo_1"], "evo2": ["direct_attack", "fox_evo_1", "fox_astral_evo_2"], "innate": ["fox_charge"]},
        "chomp": {"single_stage": False, "evo1": ["direct_attack", "chomp_evo_1"], "evo2": ["direct_attack", "chomp_evo_1", "chomp_evo_2"], "innate": []},
        "gongo": {"single_stage": False, "evo1": ["direct_attack", "gongo_evo_1"], "evo2": ["direct_attack", "gongo_evo_1", "gongo_evo_2"], "innate": []},
        "taka": {"single_stage": False, "evo1": ["direct_attack", "taka_evo_1"], "evo2": ["direct_attack", "taka_evo_1", "taka_evo_2"], "innate": []},
        "zoomba": {"single_stage": False, "evo1": ["direct_attack", "zoomba_evo_1"], "evo2": ["direct_attack", "zoomba_evo_1", "zoomba_evo_2"], "innate": []},
        "drax": {"single_stage": False, "evo1": ["direct_attack", "drax_evo_1"], "evo2": ["direct_attack", "drax_evo_1", "drax_evo_2"], "innate": []},
        "trumpy": {"single_stage": False, "evo1": ["direct_attack", "trumpy_evo_1"], "evo2": ["direct_attack", "trumpy_evo_1", "trumpy_evo_2"], "innate": ["injury_store"]},
        "squill": {"single_stage": False, "evo1": ["direct_attack", "squill_evo_1"], "evo2": ["direct_attack", "squill_evo_1", "squill_evo_2"], "innate": []},
        "hotpot": {"single_stage": False, "evo1": ["direct_attack", "hotpot_evo_1"], "evo2": ["direct_attack", "hotpot_evo_1", "hotpot_evo_2"], "innate": []},
        "chaka": {"single_stage": False, "evo1": ["direct_attack", "chaka_evo_1"], "evo2": ["direct_attack", "chaka_evo_1", "chaka_evo_2"], "innate": []},
        "rako": {"single_stage": False, "evo1": ["direct_attack", "rako_evo_1"], "evo2": ["direct_attack", "rako_evo_1", "rako_evo_2"], "innate": [], "est_lv1": {"dmg": 56, "def": 47, "crt": 0.15, "spd": 204}},
        "moku": {"single_stage": False, "evo1": ["direct_attack", "moku_evo_1"], "evo2": ["direct_attack", "moku_evo_1", "moku_evo_2"], "innate": []},
    }

    trait_levels = TRAIT_POWER_UP_CURVE

    gear_presets = [
        {"id": "soul_nina", "label_zh": "灵魂套 + 锤 + 号角", "label_en": "Soulkeeper + Mace + Nina", "slots": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"}},
        {"id": "soul_shield", "label_zh": "灵魂套 + 锤 + 灵魂盾", "label_en": "Soulkeeper + Mace + Shield", "slots": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"}},
        {"id": "sasquatch_nina", "label_zh": "大脚怪 + 灵魂衣裤 + 号角", "label_en": "Sasquatch + Soul + Nina", "slots": {"mask": "100220062", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"}},
        {"id": "umbra_fox", "label_zh": "暗影套 + 狐杖 + 审判", "label_en": "Umbra + Fox Staff + Judicator", "slots": {"mask": "100220061", "shirt": "100730002", "pants": "100730003", "weapon": "100740004", "offhand": "100730004", "ring": "103010009", "necklace": "103010010"}},
        {"id": "pacha_boss", "label_zh": "火帕查 + 锤 + 灵魂盾", "label_en": "Pacha Fire + Mace + Shield", "slots": {"mask": "100220061", "shirt": "100220030", "pants": "100220028", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"}},
        {"id": "uwatsi_water", "label_zh": "水乌瓦齐 + 宝藏 + 灵魂盾", "label_en": "Uwatsi Water + Treasure + Shield", "slots": {"mask": "100220027", "shirt": "100220025", "pants": "100220026", "weapon": "100220040", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"}},
        {"id": "fox_dodge", "label_zh": "狐花闪避 + 狐杖 + 灵魂盾", "label_en": "Foxblossom + Fox Staff + Shield", "slots": {"mask": "100220063", "shirt": "100740002", "pants": "100740003", "weapon": "100740004", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"}},
        {"id": "mid_umbra", "label_zh": "零传奇暗影自制套 + 利爪 + 礼仪盾", "label_en": "Zero-Leg Craftable Umbra + Claw + Ceremonial", "slots": {"mask": "100730001", "shirt": "100730002", "pants": "100730003", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"}},
        {"id": "budget_bird", "label_zh": "平民鸟人套 + 利爪 + 礼仪盾", "label_en": "Budget Bird + Claw + Ceremonial", "slots": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""}},
        {"id": "naked", "label_zh": "清空装备（裸装）", "label_en": "Unequip All (Naked)", "slots": {"mask": "", "shirt": "", "pants": "", "weapon": "", "offhand": "", "ring": "", "necklace": ""}},
    ]

    match_presets = [
        {
            "id": "heist_meta_3v3",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "3v3 Heist 攻防：双 Niska + Karu 破阵 vs 双 Matoka + Niska (号角守军)",
            "label_en": "3v3 Heist Raid: 2x Niska + Karu vs 2x Matoka + Niska (Nina Defense)",
            "sideA": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220062", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "niska", "level": 99}, {"id": "niska", "level": 99}, {"id": "karu", "level": 99}],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "matoka", "level": 99}, {"id": "matoka", "level": 99}, {"id": "niska", "level": 99}],
            },
        },
        {
            "id": "heist_ronin_3v3",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "3v3 经典铁桶：Yutu + Karu + Inti vs Zoomba + 双 Sacred Inaji (审判)",
            "label_en": "3v3 Genesis vs Tank: Yutu + Karu + Inti vs Zoomba + 2x Sacred Inaji",
            "sideA": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220062", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "yutu", "level": 99}, {"id": "karu", "level": 99}, {"id": "inti", "level": 99}],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100730004", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "zoomba", "level": 99}, {"id": "sacred-inaji", "level": 99}, {"id": "sacred-inaji", "level": 99}],
            },
        },
        {
            "id": "budget_3v3",
            "format": "3v3",
            "defender_bonus": False,
            "label_zh": "3v3 平民实战：Drax + Zoomba + Chomp (鸟人+利爪+礼仪盾) vs Hotpot + Taka + Squill",
            "label_en": "3v3 Budget F2P: Drax + Zoomba + Chomp (Bird+Claw+Ceremonial) vs Hotpot + Taka + Squill",
            "sideA": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [{"id": "drax", "level": 60}, {"id": "zoomba", "level": 60}, {"id": "chomp", "level": 60}],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [{"id": "hotpot", "level": 60}, {"id": "taka", "level": 60}, {"id": "squill", "level": 60}],
            },
        },
        {
            "id": "umbra_5v5",
            "format": "5v5",
            "defender_bonus": False,
            "label_zh": "5v5 暗影续航对决：Inaji + Zoomba + Gongo + Chomp + Taka vs 狐花五人队",
            "label_en": "5v5 Sustain Clash: Inaji + Zoomba + Gongo + Chomp + Taka vs Foxblossom 5v5",
            "sideA": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100730002", "pants": "100730003", "weapon": "100740004", "offhand": "100730004", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "inaji", "level": 99}, {"id": "zoomba", "level": 99}, {"id": "gongo", "level": 99}, {"id": "chomp", "level": 99}, {"id": "taka", "level": 99}],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220063", "shirt": "100740002", "pants": "100740003", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "drax", "level": 99}, {"id": "squill", "level": 99}, {"id": "fipsa", "level": 99}, {"id": "wapsa", "level": 99}, {"id": "tumsa", "level": 99}],
            },
        },
        {
            "id": "allstar_5v5",
            "format": "5v5",
            "defender_bonus": False,
            "label_zh": "5v5 顶配全明星：Inti + Yutu + Karu + Sacred Inaji + Zoomba vs 双 Matoka + 双 Niska + Moku",
            "label_en": "5v5 All-Stars: Inti + Yutu + Karu + Sacred Inaji + Zoomba vs 2x Matoka + 2x Niska + Moku",
            "sideA": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "inti", "level": 99}, {"id": "yutu", "level": 99}, {"id": "karu", "level": 99}, {"id": "sacred-inaji", "level": 99}, {"id": "zoomba", "level": 99}],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220062", "shirt": "100220086", "pants": "100220084", "weapon": "100740004", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"},
                "team": [{"id": "matoka", "level": 99}, {"id": "matoka", "level": 99}, {"id": "niska", "level": 99}, {"id": "niska", "level": 99}, {"id": "moku", "level": 99}],
            },
        },
        # ---- 9 Build-Page Presets (Smart Manual AI + Recommended 4-Trait Power Ups vs Auto) ----
        {
            "id": "build_dungeon_entry",
            "format": "3v3",
            "defender_bonus": False,
            "label_zh": "Build 推荐 · 地牢入门 3v3：Lv.50 Drax+Zoomba+Chomp (鸟人+Lv.5 词条·聪明手操) vs Lv.56 自动波次",
            "label_en": "Build · Dungeon Entry 3v3: Lv.50 Drax+Zoomba+Chomp (Bird+Lv.5 · Smart Manual) vs Lv.56 Auto",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "drax", "level": 50, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                    {"id": "zoomba", "level": 50, "traits": TRAIT_TEMPLATES["4hp_5"]["traits"]},
                    {"id": "chomp", "level": 50, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "", "shirt": "", "pants": "", "weapon": "", "offhand": "", "ring": "", "necklace": ""},
                "team": [{"id": "hotpot", "level": 56}, {"id": "taka", "level": 56}, {"id": "squill", "level": 56}],
            },
        },
        {
            "id": "build_dungeon_entry_speed",
            "format": "3v3",
            "defender_bonus": False,
            "label_zh": "Build 推荐 · 地牢入门速刷 3v3：Lv.50 Taka+Zoomba+Chomp (鸟人+Lv.5 词条·聪明手操) vs Lv.56 自动波次",
            "label_en": "Build · Dungeon Entry Speed 3v3: Lv.50 Taka+Zoomba+Chomp (Bird+Lv.5 · Smart Manual) vs Lv.56 Auto",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "taka", "level": 50, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                    {"id": "zoomba", "level": 50, "traits": TRAIT_TEMPLATES["4hp_5"]["traits"]},
                    {"id": "chomp", "level": 50, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "", "shirt": "", "pants": "", "weapon": "", "offhand": "", "ring": "", "necklace": ""},
                "team": [{"id": "hotpot", "level": 56}, {"id": "taka", "level": 56}, {"id": "squill", "level": 56}],
            },
        },
        {
            "id": "build_dungeon_mid",
            "format": "5v5",
            "defender_bonus": False,
            "label_zh": "Build 实测 · 暗影进阶 5v5（零传奇）：Lv.76 Drax+Zoomba+Rako+Chomp+Taka (暗影自制套+L10) vs Lv.82 精英",
            "label_en": "Build · Dungeon Mid 5v5 (Zero-Leg): Lv.76 Drax+Zoomba+Rako+Chomp+Taka (Craftable Umbra+L10) vs Lv.82",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100730001", "shirt": "100730002", "pants": "100730003", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "drax", "level": 76, "traits": TRAIT_TEMPLATES["2hp2def_10"]["traits"]},
                    {"id": "zoomba", "level": 76, "traits": TRAIT_TEMPLATES["4hp_10"]["traits"]},
                    {"id": "rako", "level": 76, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "chomp", "level": 76, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "taka", "level": 76, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "", "shirt": "", "pants": "", "weapon": "", "offhand": "", "ring": "", "necklace": ""},
                "team": [{"id": "drax", "level": 82}, {"id": "squill", "level": 82}, {"id": "chomp", "level": 82}, {"id": "taka", "level": 82}, {"id": "hotpot", "level": 82}],
            },
        },
        {
            "id": "build_dungeon_endgame",
            "format": "5v5",
            "defender_bonus": False,
            "label_zh": "Build 推荐 · 暗影高阶 5v5（零神话）：Lv.86 Inaji+Matoka+Niska+Shukti+Zoomba (Lv.20 词条·聪明手操) vs Lv.93 精英波次",
            "label_en": "Build · Endgame 5v5 (Zero-Mythic): Lv.86 Inaji+Matoka+Niska+Shukti+Zoomba (Lv.20 · Smart Manual) vs Lv.93 Elites",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "inaji", "level": 86, "traits": TRAIT_TEMPLATES["2hp2dmg_20"]["traits"]},
                    {"id": "matoka", "level": 86, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                    {"id": "niska", "level": 86, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                    {"id": "shukti", "level": 86, "traits": TRAIT_TEMPLATES["4dmg_20"]["traits"]},
                    {"id": "zoomba", "level": 86, "traits": TRAIT_TEMPLATES["4hp_20"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "", "shirt": "", "pants": "", "weapon": "", "offhand": "", "ring": "", "necklace": ""},
                "team": [{"id": "inaji", "level": 93}, {"id": "squill", "level": 93}, {"id": "gongo", "level": 93}, {"id": "matoka", "level": 93}, {"id": "niska", "level": 93}],
            },
        },
        {
            "id": "build_heist_atk_entry",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 进攻入门：Lv.75 Chomp+Zoomba+Drax (鸟人+Lv.5 词条·聪明手操) 破 +20% 守军",
            "label_en": "Build · Heist Attack Entry: Lv.75 Chomp+Zoomba+Drax (Bird+Lv.5 · Smart Manual) vs +20% Auto Vault",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "chomp", "level": 75, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                    {"id": "zoomba", "level": 75, "traits": TRAIT_TEMPLATES["4hp_5"]["traits"]},
                    {"id": "drax", "level": 75, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "drax", "level": 75, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                    {"id": "zoomba", "level": 75, "traits": TRAIT_TEMPLATES["4hp_5"]["traits"]},
                    {"id": "trumpy", "level": 75, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_atk_entry_fast",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 进攻入门速攻：Lv.75 Chomp+Zoomba+Taka (鸟人+Lv.5 词条·聪明手操) 破 +20% 守军",
            "label_en": "Build · Heist Attack Entry Fast: Lv.75 Chomp+Zoomba+Taka (Bird+Lv.5 · Smart Manual) vs +20% Auto Vault",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "chomp", "level": 75, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                    {"id": "zoomba", "level": 75, "traits": TRAIT_TEMPLATES["4hp_5"]["traits"]},
                    {"id": "taka", "level": 75, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "drax", "level": 75, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                    {"id": "zoomba", "level": 75, "traits": TRAIT_TEMPLATES["4hp_5"]["traits"]},
                    {"id": "trumpy", "level": 75, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_atk_mid",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 进攻进阶（纯蛋池）：Lv.99 Taka+Chomp+Zoomba (暗影自制套+Lv.10) 破 +20% 史诗守军",
            "label_en": "Build · Heist Attack Mid (Standard Pool): Lv.99 Taka+Chomp+Zoomba (Umbra+Lv.10) vs +20% Epic Auto Vault",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100730001", "shirt": "100730002", "pants": "100730003", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "taka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "chomp", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "zoomba", "level": 99, "traits": TRAIT_TEMPLATES["4hp_10"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "fipsa", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "wapsa", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "grapsa", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_atk_mid_ronin",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 进攻进阶（浪人零传奇）：Lv.99 Inaji+Zoomba+Taka (暗影自制套+Lv.10) 破 +20% 史诗守军",
            "label_en": "Build · Heist Attack Mid (Umbra Ronin): Lv.99 Inaji+Zoomba+Taka (Umbra+Lv.10) vs +20% Epic Auto Vault",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100730001", "shirt": "100730002", "pants": "100730003", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "inaji", "level": 99, "traits": TRAIT_TEMPLATES["2hp2dmg_10"]["traits"]},
                    {"id": "zoomba", "level": 99, "traits": TRAIT_TEMPLATES["4hp_10"]["traits"]},
                    {"id": "taka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "fipsa", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "wapsa", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "grapsa", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_atk_endgame",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 进攻高阶（零神话）：Lv.99 Zoomba+Niska+Inaji (Lv.20 词条·聪明手操) 破双 Matoka+Niska",
            "label_en": "Build · Heist Attack Endgame (Zero-Mythic): Lv.99 Zoomba+Niska+Inaji (Lv.20 · Smart Manual) vs 2xMatoka+Niska",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "zoomba", "level": 99, "traits": TRAIT_TEMPLATES["4hp_20"]["traits"]},
                    {"id": "niska", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                    {"id": "inaji", "level": 99, "traits": TRAIT_TEMPLATES["2hp2dmg_20"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "matoka", "level": 99, "traits": TRAIT_TEMPLATES["2dmg2spd_20"]["traits"]},
                    {"id": "matoka", "level": 99, "traits": TRAIT_TEMPLATES["2dmg2spd_20"]["traits"]},
                    {"id": "niska", "level": 99, "traits": TRAIT_TEMPLATES["4dmg_20"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_def_entry",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 防守入门：B 队自动 Chomp+Taka+Hotpot (鸟人+Lv.5 词条+20%) 抗聪明手操攻方",
            "label_en": "Build · Heist Defense Entry: Team B Auto Chomp+Taka+Hotpot (Lv.5 +20%) vs Smart Manual Raider",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "chomp", "level": 75, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                    {"id": "zoomba", "level": 75, "traits": TRAIT_TEMPLATES["4hp_5"]["traits"]},
                    {"id": "drax", "level": 75, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "", "necklace": ""},
                "team": [
                    {"id": "chomp", "level": 75, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                    {"id": "taka", "level": 75, "traits": TRAIT_TEMPLATES["3dmg1spd_5"]["traits"]},
                    {"id": "hotpot", "level": 75, "traits": TRAIT_TEMPLATES["2hp2def_5"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_def_mid_std",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 防守进阶（纯蛋池）：B 队自动 Chomp+Taka+Drax (暗影自制套+Lv.10+20%) 抗聪明手操攻方",
            "label_en": "Build · Heist Defense Mid (Standard Pool): Team B Auto Chomp+Taka+Drax (Umbra+Lv.10 +20%) vs Smart Manual Raider",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "chomp", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "taka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "zoomba", "level": 99, "traits": TRAIT_TEMPLATES["4hp_10"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100730001", "shirt": "100730002", "pants": "100730003", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "chomp", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "taka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "drax", "level": 99, "traits": TRAIT_TEMPLATES["2hp2def_10"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_def_mid",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 防守进阶（零传奇）：B 队自动 Inaji+Chomp+Taka (暗影自制套+Lv.10+20%) 抗聪明手操攻方",
            "label_en": "Build · Heist Defense Mid (Zero-Leg): Team B Auto Inaji+Chomp+Taka (Umbra+Lv.10 +20%) vs Smart Manual Raider",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100420026", "shirt": "100420027", "pants": "100420028", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "chomp", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "taka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "zoomba", "level": 99, "traits": TRAIT_TEMPLATES["4hp_10"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100730001", "shirt": "100730002", "pants": "100730003", "weapon": "100420029", "offhand": "100730005", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "inaji", "level": 99, "traits": TRAIT_TEMPLATES["2hp2dmg_10"]["traits"]},
                    {"id": "chomp", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                    {"id": "taka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_10"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_def_endgame_sustain",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 防守高阶（零神话盾阵）：B 队自动 Inaji+Matoka+Niska (灵魂盾+Lv.20+20%) 抗 Squill 破阵",
            "label_en": "Build · Heist Defense Endgame (Zero-Mythic Shield): Team B Auto Inaji+Matoka+Niska (Shield+Lv.20 +20%) vs Squill Raider",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "squill", "level": 99, "traits": TRAIT_TEMPLATES["4hp_20"]["traits"]},
                    {"id": "matoka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                    {"id": "inaji", "level": 99, "traits": TRAIT_TEMPLATES["2hp2dmg_20"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100220041", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "inaji", "level": 99, "traits": TRAIT_TEMPLATES["2hp2dmg_20"]["traits"]},
                    {"id": "matoka", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                    {"id": "niska", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                ],
            },
        },
        {
            "id": "build_heist_def_endgame",
            "format": "3v3",
            "defender_bonus": True,
            "label_zh": "Build 推荐 · Heist 防守高阶（零神话号角）：B 队自动双 Matoka+Niska 号角 (Lv.20 词条+20%) 抗聪明手操破阵",
            "label_en": "Build · Heist Defense Endgame (Zero-Mythic Nina): Team B Auto 2xMatoka+Niska Nina (Lv.20 +20%) vs Smart Manual Raider",
            "sideA": {
                "ai": "tactical",
                "nina_start": "dmg",
                "gear": {"mask": "100220062", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "niska", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                    {"id": "niska", "level": 99, "traits": TRAIT_TEMPLATES["3dmg1spd_20"]["traits"]},
                    {"id": "matoka", "level": 99, "traits": TRAIT_TEMPLATES["4dmg_20"]["traits"]},
                ],
            },
            "sideB": {
                "ai": "auto",
                "nina_start": "dmg",
                "gear": {"mask": "100220061", "shirt": "100220086", "pants": "100220084", "weapon": "100220042", "offhand": "100620000", "ring": "103010009", "necklace": "103010010"},
                "team": [
                    {"id": "matoka", "level": 99, "traits": TRAIT_TEMPLATES["2dmg2spd_20"]["traits"]},
                    {"id": "matoka", "level": 99, "traits": TRAIT_TEMPLATES["2dmg2spd_20"]["traits"]},
                    {"id": "niska", "level": 99, "traits": TRAIT_TEMPLATES["4dmg_20"]["traits"]},
                ],
            },
        },
    ]

    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-27",
        "element_factors": {"strong": 1.1435, "neutral": 1.0, "weak": 0.8819},
        "defender_bonus_pct": 0.2,
        "trait_levels": trait_levels,
        "slots": [
            {"id": "mask", "label_zh": "面具", "label_en": "Mask"},
            {"id": "shirt", "label_zh": "上衣", "label_en": "Top"},
            {"id": "pants", "label_zh": "裤子", "label_en": "Bottoms"},
            {"id": "weapon", "label_zh": "主手", "label_en": "Main Hand"},
            {"id": "offhand", "label_zh": "副手", "label_en": "Off-Hand"},
            {"id": "ring", "label_zh": "戒指", "label_en": "Ring"},
            {"id": "necklace", "label_zh": "项链", "label_en": "Necklace"},
        ],
        "equipment": equipment,
        "sets": sets,
        "skills": skills,
        "species_kits": species_kits,
        "gear_presets": gear_presets,
        "match_presets": match_presets,
    }


def audit_sanitization(payloads: dict[str, dict]) -> None:
    leaks: list[str] = []
    for name, data in payloads.items():
        text = json.dumps(data, ensure_ascii=False)
        for term in FORBIDDEN_LEAK_TERMS:
            if term.lower() in text.lower():
                leaks.append(f"{name}: matched forbidden internal term '{term}'")
    if leaks:
        raise SystemExit("SANITIZATION GATE FAILED:\n" + "\n".join(leaks))


STALE_PRE_121_ITEM_PATTERNS = (
    "40% more damage to enemies below 50%",
    "reduce all healing effects on the enemy team",
    "less than 60% of max hp",
    "50% more damage to shields",
    "heals 50% hp and resets all cooldowns",
    "+30% dmg and +30% def",
    "reduce one active cooldown by 1 turn",
    "atk -5%, def +10%",
    "def +8, hp +3%, atk +3%, def +3%",
    "stats: crit chance +10%.",
    "dealing 20% of your attack as aoe",
)


def audit_consistency(payloads: dict[str, dict]) -> None:
    errors: list[str] = []
    items_by_id = {it["id"]: it for it in payloads["items.json"]["items"]}
    zees_by_id = {z["id"]: z for z in payloads["zees.json"]["species"]}

    # 1. Zero stale pre-1.21.0 rules in items.json & structured stat integrity
    for it in items_by_id.values():
        low = " ".join(
            str(it.get(k) or "") for k in ("desc", "flavor", "special_en", "set_bonus_en")
        ).lower()
        for pat in STALE_PRE_121_ITEM_PATTERNS:
            if pat in low:
                errors.append(f"items.json #{it['id']} ({it['name']}): stale pre-1.21.0 text '{pat}'")
        if it.get("category") == "equipment" and not it.get("slot"):
            errors.append(f"items.json #{it['id']} ({it['name']}): equipment missing canonical slot")
        for st in it.get("stats") or []:
            if st.get("stat") not in ("hp", "dmg", "def", "spd", "crit") or st.get("unit") not in ("flat", "pct"):
                errors.append(f"items.json #{it['id']} ({it['name']}): invalid structured stat {st}")

    # 1b. AMA-disclosed drop-rate invariants (Ring of Fortune, Watcher's Crescent, Mulcher 100% table)
    rof = items_by_id.get("103010008")
    if not rof or rof.get("rarity") != "Legendary" or not rof.get("special_en") or not rof.get("drop_rates"):
        errors.append("items.json #103010008 (Ring of Fortune): must be Legendary with special_en and drop_rates")
    wc = items_by_id.get("100750004")
    if not wc or not wc.get("drop_rates") or "dungeon cosmetic" in str(wc.get("source_short_en") or "").lower():
        errors.append("items.json #100750004 (Watcher's Crescent): must carry Halloween 2026 drop_rates and not dungeon cosmetic label")
    if "mulcher.json" in payloads:
        norm_name = lambda s: re.sub(r"\s*[×(].*$", "", s.replace("’", "'")).strip().lower()
        for d in payloads["mulcher.json"].get("drops") or []:
            target = norm_name(d["item"])
            matched = [
                it for it in items_by_id.values()
                if norm_name(it["name"]) == target
                and any("mulcher" in str(r.get("source_en") or "").lower() for r in (it.get("drop_rates") or []))
            ]
            if not matched:
                errors.append(f"mulcher.json drop '{d['item']}': missing Mulcher drop_rates entry in items.json")

    # 2. All item_ids / zee_ids referenced in gear, builds, quests exist in canonical tables
    for s in payloads["gear.json"]["sets"]:
        for iid in s.get("item_ids") or []:
            if iid not in items_by_id:
                errors.append(f"gear.json set {s['name']}: unknown item_id {iid}")
    for g in payloads["gear.json"]["key_items"]:
        if g.get("item_id") and g["item_id"] not in items_by_id:
            errors.append(f"gear.json key item {g['name']}: unknown item_id {g['item_id']}")
    for q in payloads["quests.json"]["quests"]:
        for iid in q.get("reward_items") or []:
            if iid not in items_by_id:
                errors.append(f"quests.json {q['id']}: unknown reward item_id {iid}")
    unbuyable_mythic_zees = {"inti", "yutu", "karu", "sacred-inaji"}
    for b in payloads["builds.json"]["builds"]:
        for g in b.get("gear") or []:
            if g["id"] not in items_by_id:
                errors.append(f"builds.json {b['id']}: unknown gear item_id {g['id']}")
        for z in b.get("zees") or []:
            if z["id"] != "mulcher" and z["id"] not in zees_by_id:
                errors.append(f"builds.json {b['id']}: unknown zee_id {z['id']}")
            if z["id"] in unbuyable_mythic_zees:
                errors.append(f"builds.json {b['id']}: unbuyable Mythic Zee '{z['id']}' must not be in primary build roster")
        # 3. Any build explicitly equipping Bird Person Set must have 3 unique elements across its first 3 Zees
        gear_ids = {g["id"] for g in b.get("gear") or []}
        if gear_ids & {"100420026", "100420027", "100420028"}:
            top3_elems = [zees_by_id[z["id"]]["element"] for z in (b.get("zees") or [])[:3] if z["id"] in zees_by_id]
            if len(top3_elems) == 3 and len(set(top3_elems)) != 3:
                errors.append(f"builds.json {b['id']}: Bird Person Set first-3 Zees have duplicate elements {top3_elems}")
    # 3a. Every combat mode must provide 3 differentiated tiers (entry -> mid -> endgame) and valid sim_preset links
    preset_ids = {mp["id"] for mp in (payloads.get("battle_sim.json") or {}).get("match_presets", [])}
    tiers_by_mode: dict[str, set[str]] = {}
    for b in payloads["builds.json"]["builds"]:
        tiers_by_mode.setdefault(b["mode"], set()).add(b.get("tier", ""))
        sp = (b.get("evidence") or {}).get("sim_preset") or ""
        if sp and preset_ids and sp not in preset_ids:
            errors.append(f"builds.json {b['id']}: unknown sim_preset '{sp}'")
        for z in b.get("zees") or []:
            if z["id"] == "mulcher":
                continue
            tr = z.get("traits") or []
            if len(tr) != 4 or not z.get("traits_zh") or not z.get("traits_en"):
                errors.append(f"builds.json {b['id']} {z['id']}: missing 4-trait Power Up template")
            else:
                for slot in tr:
                    if slot.get("stat") not in ("hp", "dmg", "def", "crt", "spd", "none") or not (0 <= int(slot.get("level", -1)) <= 20):
                        errors.append(f"builds.json {b['id']} {z['id']}: invalid trait slot {slot}")
    for m in payloads["builds.json"]["modes"]:
        if tiers_by_mode.get(m["id"]) != {"entry", "mid", "endgame"}:
            errors.append(f"builds.json mode {m['id']}: expected tiers entry/mid/endgame, got {tiers_by_mode.get(m['id'])}")

    # 3b. Follower perks completeness & key integrity in zees.json
    valid_perk_keys = {p["key"] for p in payloads["zees.json"].get("follower_perks", [])}
    if len(valid_perk_keys) != 10:
        errors.append(f"zees.json follower_perks expected 10 keys, got {len(valid_perk_keys)}")
    perk_coverage: dict[str, int] = {k: 0 for k in valid_perk_keys}
    for zid, z in zees_by_id.items():
        fp = z.get("follower_perks")
        if not isinstance(fp, dict) or fp.get("mode") not in ("evo_split", "innate_dual", "mount"):
            errors.append(f"zees.json {zid}: missing or invalid follower_perks")
            continue
        p1, p2 = fp.get("evo1") or [], fp.get("evo2") or []
        for pk in p1 + p2:
            if pk not in valid_perk_keys:
                errors.append(f"zees.json {zid}: unknown follower perk {pk}")
            else:
                perk_coverage[pk] += 1
        if fp["mode"] == "evo_split" and (len(p1) != 1 or len(p2) != 1):
            errors.append(f"zees.json {zid}: evo_split expects 1 evo1 + 1 evo2 perk, got {p1} + {p2}")
        elif fp["mode"] == "innate_dual" and (len(p1) != 2 or len(p2) != 0):
            errors.append(f"zees.json {zid}: innate_dual expects 2 evo1 perks, got {p1} + {p2}")
        elif fp["mode"] == "mount" and (p1 or p2):
            errors.append(f"zees.json {zid}: mount must have 0 life-skill perks, got {p1} + {p2}")
    for pk, cnt in perk_coverage.items():
        if cnt < 2:
            errors.append(f"zees.json follower perk {pk}: unexpectedly low coverage ({cnt})")

    # 4. Battle simulator cross-reference checks
    if "battle_sim.json" in payloads:
        bs = payloads["battle_sim.json"]
        eq_by_id = {e["id"]: e for e in bs["equipment"]}
        skills_map = bs["skills"]
        if set(bs["species_kits"].keys()) != set(zees_by_id.keys()):
            errors.append(f"battle_sim.json species_kits mismatch vs zees.json: {set(zees_by_id) ^ set(bs['species_kits'])}")
        # 4a. Evo 3 ability flags match live species_kits vs legacy whitepaper entries
        for zid, z in zees_by_id.items():
            kit = bs["species_kits"].get(zid) or {}
            live_ids = [s for s in kit.get("evo2", kit.get("evo1", [])) if s != "direct_attack"]
            live_names_norm = {
                re.sub(r"[^a-z0-9]+", "", skills_map[s]["name_en"].lower())
                for s in live_ids if s in skills_map
            }
            evo3_idxs = z.get("evo3_ability_indices") or []
            abs_en = z.get("abilities") or []
            if len(abs_en) - len(evo3_idxs) != len(live_ids):
                errors.append(
                    f"zees.json {zid}: abilities({len(abs_en)}) - evo3({len(evo3_idxs)}) != live({len(live_ids)})"
                )
            for idx in evo3_idxs:
                if not (0 <= idx < len(abs_en)):
                    errors.append(f"zees.json {zid}: invalid evo3_ability_index {idx}")
                    continue
                ab_name = re.split(r"\s+[-–—]\s+", abs_en[idx], maxsplit=1)[0].strip()
                if re.sub(r"[^a-z0-9]+", "", ab_name.lower()) in live_names_norm:
                    errors.append(f"zees.json {zid}: ability '{ab_name}' marked evo3 but exists in live kit")
        for zid, kit in bs["species_kits"].items():
            for sk in kit["evo1"] + kit["evo2"]:
                if sk not in skills_map:
                    errors.append(f"battle_sim.json {zid}: unknown skill {sk}")
        for iid, eq in eq_by_id.items():
            if iid not in items_by_id:
                errors.append(f"battle_sim.json equipment {iid} ({eq['name_en']}): missing from items.json")
        for gp in bs["gear_presets"]:
            for slot, iid in gp["slots"].items():
                if iid and iid not in eq_by_id:
                    errors.append(f"battle_sim.json gear_preset {gp['id']} {slot}: unknown item {iid}")
        for mp in bs["match_presets"]:
            for side_key in ("sideA", "sideB"):
                side = mp[side_key]
                for slot, iid in side["gear"].items():
                    if iid and iid not in eq_by_id:
                        errors.append(f"battle_sim.json match_preset {mp['id']} {side_key} {slot}: unknown item {iid}")
                for u in side["team"]:
                    if u["id"] not in zees_by_id:
                        errors.append(f"battle_sim.json match_preset {mp['id']} {side_key}: unknown zee {u['id']}")

    # 5. Treasure Maps media existence & integrity checks
    if "treasure_maps.json" in payloads:
        tm = payloads["treasure_maps.json"]
        media_base = PROJECT / "assets"
        valid_regions = {r["id"] for r in tm.get("regions") or []}
        for sp in tm.get("spots") or []:
            if sp.get("region") not in valid_regions:
                errors.append(f"treasure_maps.json {sp.get('id')}: unknown region {sp.get('region')}")
            for role in ("map", "scene", "clue"):
                rel = (sp.get("images") or {}).get(role) or ""
                if not rel or not (media_base / rel).is_file():
                    errors.append(f"treasure_maps.json {sp.get('id')}: missing media file assets/{rel}")

    if errors:
        raise SystemExit("CONSISTENCY GATE FAILED:\n" + "\n".join(errors))


def export_treasure_maps() -> dict:
    regions = [
        {"id": "WAKATLAN", "en": "Wakatlan", "zh": "主城 WAKATLAN", "color": "#2f9e5b"},
        {"id": "RUINS", "en": "Ruins", "zh": "遗迹 RUINS", "color": "#8e6347"},
        {"id": "MEADOW", "en": "Meadow", "zh": "草甸 MEADOW", "color": "#c98b1e"},
        {"id": "JUNGLE", "en": "Jungle", "zh": "丛林 JUNGLE", "color": "#0d9488"},
        {"id": "WILDS", "en": "Wilds", "zh": "荒野 WILDS", "color": "#2b7de9"},
        {"id": "PEAK", "en": "Peak", "zh": "山峰 PEAK", "color": "#7c4dff"},
    ]
    spots = [
        {
            "id": "spot-01",
            "num": 1,
            "region": "MEADOW",
            "region_zh": "草甸 MEADOW",
            "title_zh": "草甸东北部 · 遗迹大门西南小路石台旁",
            "title_en": "NE Meadow · Ruined Pedestal Southwest of Sealed Gate",
            "clue_hint_zh": "弧形主干道向右下分岔，红叉紧贴道路北侧弯道边沿",
            "clue_hint_en": "Curved dirt road branching SE; red X sits right on the north bend edge",
            "route_zh": "传送至 MEADOW 北部传送门或从 WILDS 荒野据点向西跨界即达",
            "route_en": "Head SW from the NE Meadow portal or walk west across the Wilds border",
            "landmark_zh": "站在草甸主干道右侧（东侧）长满青苔的红砖石台旁，右上视野可见金色封印大门与双蓝喷泉",
            "landmark_en": "Stand on the grass just east of the dirt trail next to the mossy stone pedestal with red rubble; the golden gate & twin blue fountains sit to the NE",
            "images": {
                "map": "media/treasure/spot-01-map.webp",
                "scene": "media/treasure/spot-01-scene.webp",
                "clue": "media/treasure/spot-01-clue.webp",
            },
        },
        {
            "id": "spot-02",
            "num": 2,
            "region": "WAKATLAN",
            "region_zh": "主城 WAKATLAN",
            "title_zh": "主城中东环路 · 古石雕像前双青火柱旁",
            "title_en": "East-Central Wakatlan · Mossy Stone Statue & Teal Braziers",
            "clue_hint_zh": "横向木栅栏横贯线索中央，红叉位于栅栏中段正上方",
            "clue_hint_en": "Horizontal wooden fence crosses center; red X sits just above the middle fence line",
            "route_zh": "主城广场向东北沿环路直走，位于主城中央标志与东侧图腾/红顶屋之间",
            "route_en": "Walk NE from central Wakatlan square toward the eastern road fork & purple totem",
            "landmark_zh": "大型苔藓古石雕像正前方土路边，右下方可见两座燃烧青绿色火焰的石灯柱",
            "landmark_en": "Right in front of the tall mossy stone statue on the dirt path, just above the two glowing cyan-flame pillars",
            "images": {
                "map": "media/treasure/spot-02-map.webp",
                "scene": "media/treasure/spot-02-scene.webp",
                "clue": "media/treasure/spot-02-clue.webp",
            },
        },
        {
            "id": "spot-03",
            "num": 3,
            "region": "WAKATLAN",
            "region_zh": "主城 WAKATLAN",
            "title_zh": "主城西部入口 · 蓝水池与木栅栏间草坡",
            "title_en": "West Wakatlan · Grassy Patch Between Blue Pond & Gate",
            "clue_hint_zh": "左下角有海面云纹，环城道路绕行，红叉在北侧水洼与花朵标志旁",
            "clue_hint_en": "Cloud swirls bottom-left; red X sits by the western village entrance near a flower/pond",
            "route_zh": "主城传送图腾（Village Totem）向西南走几步即达西部城门草坪",
            "route_en": "A few steps SW from the Village Totem toward the western palisade entrance",
            "landmark_zh": "位于小型蓝色水潭正下方草坡，右侧即是主城木围栏与 NPC Luma",
            "landmark_en": "On the grassy trail between the small blue pond (north) and the wooden village palisade / NPC Luma (east)",
            "images": {
                "map": "media/treasure/spot-03-map.webp",
                "scene": "media/treasure/spot-03-scene.webp",
                "clue": "media/treasure/spot-03-clue.webp",
            },
        },
        {
            "id": "spot-04",
            "num": 4,
            "region": "RUINS",
            "region_zh": "遗迹 RUINS",
            "title_zh": "西北遗迹据点 · 左侧 Stash 仓库箱子旁",
            "title_en": "NW Ruins Enclave · Next to Field Stash Chest (West Side)",
            "clue_hint_zh": "遗迹最北角半岛轮廓，红叉在北侧营地左（西）边崖沿（注意与 #5 右侧区分）",
            "clue_hint_en": "Northern Ruins cliff headland; red X sits on the LEFT (west) rim below the plaza (compare with #5 on the right)",
            "route_zh": "前往西北 RUINS 野外补给据点（Stash + Sanctuary + Hoarder），走至西侧台阶下",
            "route_en": "Head to the NW RUINS field hub (Stash + Sanctuary + Hoarder) and step down to the western Stash chest",
            "landmark_zh": "紧贴 RUINS 野外据点 Stash 箱子与木箱堆旁，上方即为带红栏杆的高台庭院",
            "landmark_en": "Standing right beside the RUINS Enclave Stash chest and wooden crates, directly below the raised courtyard",
            "images": {
                "map": "media/treasure/spot-04-map.webp",
                "scene": "media/treasure/spot-04-scene.webp",
                "clue": "media/treasure/spot-04-clue.webp",
            },
        },
        {
            "id": "spot-05",
            "num": 5,
            "region": "RUINS",
            "region_zh": "遗迹 RUINS",
            "title_zh": "西北遗迹据点 · 东北悬崖石拱门残垣前",
            "title_en": "NW Ruins Enclave · Broken Stone Archway (East Side)",
            "clue_hint_zh": "与 #4 同一片遗迹北端地形，但红叉落在右（东）侧山脊小路旁",
            "clue_hint_en": "Same northern Ruins headland as #4, but the red X sits on the RIGHT (east) ridge edge",
            "route_zh": "从 RUINS 野外据点庇护所（红心图标）向东/东南走几步到悬崖边缘",
            "route_en": "Walk a few steps east/southeast from the RUINS Sanctuary heart icon to the cliff edge",
            "landmark_zh": "站在东北悬崖边残破灰石拱门与石台正前方土路上，左侧可见红边庇护所水池",
            "landmark_en": "Right in front of the broken grey stone archway & pedestal on the NE cliff rim, with the red-rimmed Sanctuary pool to the left",
            "images": {
                "map": "media/treasure/spot-05-map.webp",
                "scene": "media/treasure/spot-05-scene.webp",
                "clue": "media/treasure/spot-05-clue.webp",
            },
        },
        {
            "id": "spot-06",
            "num": 6,
            "region": "WILDS",
            "region_zh": "荒野 WILDS",
            "title_zh": "荒野北部据点 · Willaq 酿药棚与 Stash 西北角",
            "title_en": "Northern Wilds Outpost · NW Corner by Willaq & Stash",
            "clue_hint_zh": "右侧是方形木栅栏营地，红叉紧贴营地左上角围栏处",
            "clue_hint_en": "Rectangular fenced outpost on the right; red X marks the top-left corner of the fence",
            "route_zh": "经 Forest Totem 向东北进入 WILDS 野外据点（紧邻 Mulcher 刷新区东侧）",
            "route_en": "Take Forest Totem NE into the northern WILDS outpost (just east of Mulcher's spawn)",
            "landmark_zh": "站在 NPC Willaq 高木棚左侧苔藓石阶旁、WILDS 野外 Stash 箱子西北方几步处",
            "landmark_en": "On the mossy stone edge immediately west of Willaq's brewing tower and just NW of the WILDS Stash chest",
            "images": {
                "map": "media/treasure/spot-06-map.webp",
                "scene": "media/treasure/spot-06-scene.webp",
                "clue": "media/treasure/spot-06-clue.webp",
            },
        },
        {
            "id": "spot-07",
            "num": 7,
            "region": "PEAK",
            "region_zh": "山峰 PEAK",
            "title_zh": "山峰西侧峡谷 · 黄金遗迹大门西边灰岩坡",
            "title_en": "West-Central Peak · Grey Slope West of Golden Temple Ruins",
            "clue_hint_zh": "中央多层陡峭等高线环绕，红叉紧挨上方神庙遗迹建筑西侧",
            "clue_hint_en": "Steep cliff contour rings across center; red X sits right beside the upper-center temple ruins",
            "route_zh": "从主城正北爬上 PEAK 紫色山道，向西北行至矿点东侧的黄金神庙遗迹处",
            "route_en": "Climb north from Wakatlan into PEAK and head NW toward the golden temple ruins east of the ore cluster",
            "landmark_zh": "站在黄金色神庙大门与倒塌金柱正西侧的灰白岩石坡地上（面对台阶左侧）",
            "landmark_en": "On the grey rocky slope immediately west of the golden temple entrance & toppled golden columns",
            "images": {
                "map": "media/treasure/spot-07-map.webp",
                "scene": "media/treasure/spot-07-scene.webp",
                "clue": "media/treasure/spot-07-clue.webp",
            },
        },
        {
            "id": "spot-08",
            "num": 8,
            "region": "WAKATLAN",
            "region_zh": "主城 WAKATLAN",
            "title_zh": "主城西北码头 · 钓鱼 NPC Reel 正南方河岸",
            "title_en": "NW Wakatlan Dock · Waterfront Grass South of NPC Reel",
            "clue_hint_zh": "弯曲水湾与左下角云纹明显，红叉位于北岸码头的弯道草地旁",
            "clue_hint_en": "Curved bay shoreline with bottom-left cloud swirls; red X sits right beside the northern dock bend",
            "route_zh": "从主城广场直接向西北走到木码头（新手钓鱼任务起点的湖岸）",
            "route_en": "Walk NW from central Wakatlan square straight to the wooden fishing pier",
            "landmark_zh": "站在钓鱼导师 NPC Reel 正南方草地、木栈桥东侧、木制路牌正上方一步处",
            "landmark_en": "On the grass just south of fishing NPC Reel, east of the wooden pier, and just above the wooden signpost",
            "images": {
                "map": "media/treasure/spot-08-map.webp",
                "scene": "media/treasure/spot-08-scene.webp",
                "clue": "media/treasure/spot-08-clue.webp",
            },
        },
        {
            "id": "spot-09",
            "num": 9,
            "region": "WAKATLAN",
            "region_zh": "主城 WAKATLAN",
            "title_zh": "主城西南海岸 · 绿顶茅草屋后侧崖边草坪",
            "title_en": "SW Wakatlan Coast · Cliffside Behind Green-Roofed Hut",
            "clue_hint_zh": "斜向西南海岸线，下方是大片海面云纹，红叉卡在海岸悬崖边",
            "clue_hint_en": "Diagonal SW coastline with large ocean clouds below; red X sits right on the coastal bluff",
            "route_zh": "从主城西南出口沿海岸小路走向最西南端绿顶小屋后方",
            "route_en": "Follow the SW Wakatlan coastal path to the cliffside behind the green-roofed hut",
            "landmark_zh": "位于西南岸苔藓绿顶木屋左后方草地、临海木栅栏与迷雾崖壁旁",
            "landmark_en": "On the grassy cliffside just behind/west of the green-roofed wooden hut along the misty southwestern shore",
            "images": {
                "map": "media/treasure/spot-09-map.webp",
                "scene": "media/treasure/spot-09-scene.webp",
                "clue": "media/treasure/spot-09-clue.webp",
            },
        },
        {
            "id": "spot-10",
            "num": 10,
            "region": "RUINS",
            "region_zh": "遗迹 RUINS",
            "title_zh": "遗迹东侧山谷 · NPC Kurei 茅草屋前灰石空地",
            "title_en": "East Ruins Valley · Grey Stone Clearing by NPC Kurei's Hut",
            "clue_hint_zh": "马蹄形山谷北端有木屋轮廓，红叉紧贴木屋东南门前；右侧带螺旋盘山小路，底部横贯主干道",
            "clue_hint_en": "U-shaped valley with a hut on the NW rim and red X right outside its SE door; curly spiral path to the right above the main road",
            "route_zh": "从遗迹（RUINS）向东跨过峡谷，或由草甸（MEADOW）西侧农田与绿沙漏向西翻坡进入东遗迹山谷",
            "route_en": "Cross east from central RUINS across the gorge, or walk west over the ridge from western MEADOW farms",
            "landmark_zh": "站在绿色尖顶茅草屋大门正东侧、大片灰白碎石空地东北边缘（西南侧为 NPC Kurei，东侧游荡 Lv.25 野生 Drax；原老版火锅点位附近）",
            "landmark_en": "Stand on the NE edge of the grey stone clearing just outside the green-roofed thatched hut (NPC Kurei stands SW, Lv.25 wild Drax roam east; formerly the old Hotpot landmark)",
            "credit_zh": "线索提供：Spotlight（Discord: SNK [LABS]）",
            "credit_en": "Clue by Spotlight (Discord: SNK [LABS])",
            "images": {
                "map": "media/treasure/spot-10-map.webp",
                "scene": "media/treasure/spot-10-scene.webp",
                "clue": "media/treasure/spot-10-clue.webp",
            },
        },
        {
            "id": "spot-11",
            "num": 11,
            "region": "JUNGLE",
            "region_zh": "丛林 JUNGLE",
            "title_zh": "丛林中东林道 · 巨型板根大树旁 Lv.45 Chaka 岔路口",
            "title_en": "East-Central Jungle · Giant Tree Trail Fork by Lv.45 Chaka",
            "clue_hint_zh": "中央大片椭圆环山路（顶部突出方台），红叉落在东北角东来小路与环路的丁字岔口处，上方有弯曲河流",
            "clue_hint_en": "Large oval loop road (small square shrine at top) below a winding river; red X sits right at the NE T-junction where the east trail joins the loop",
            "route_zh": "从丛林中央灰色金字塔传送门向东直行，位于丛林东侧紫色传送门正北、北岸河流正南的林间小道",
            "route_en": "Walk east from the central Jungle grey pyramid portal—just north of the eastern purple portal and south of the northern river",
            "landmark_zh": "站在丛林土路弯道上、紧贴左侧巨型板根大树东南侧（前方竹林间有三根苔藓石柱，东侧游荡 Lv.45 野生 Chaka；原老版火狗雕像区域）",
            "landmark_en": "Stand on the jungle dirt trail bend right SE of the giant buttress-root tree (three mossy stone pillars sit among bamboo just south, with Lv.45 wild Chaka roaming east; formerly the old Fire-dog statue area)",
            "credit_zh": "线索提供：Spotlight（Discord: SNK [LABS]）",
            "credit_en": "Clue by Spotlight (Discord: SNK [LABS])",
            "images": {
                "map": "media/treasure/spot-11-map.webp",
                "scene": "media/treasure/spot-11-scene.webp",
                "clue": "media/treasure/spot-11-clue.webp",
            },
        },
        {
            "id": "spot-12",
            "num": 12,
            "region": "MEADOW",
            "region_zh": "草甸 MEADOW",
            "title_zh": "草甸北部 · 泥潭之井（Well of Mire）西侧草坡",
            "title_en": "Northern Meadow · Grassy Slope West of Well of Mire",
            "clue_hint_zh": "左下是石柱环绕的草人圆环，红叉落在东北方环状小路顶端（泥潭之井旁），上方为海岸悬崖",
            "clue_hint_en": "Stone-ringed Wicker circle bottom-left; red X sits at the top loop of the curved trail NE of it (by Well of Mire), below the northern cliff",
            "route_zh": "从草甸（MEADOW）中央草人/石柱环向东北沿黄色弯路直走，抵达泥潭之井（Well of Mire）即达",
            "route_en": "Follow the winding yellow path NE from the central Meadow Wicker stone ring straight to the Well of Mire",
            "landmark_zh": "站在泥潭之井（Well of Mire）棕紫色井口正西侧草地上（井口东侧即为 NPC Ashurak，西侧有金黄色白桦树丛）",
            "landmark_en": "Stand on the grass immediately west of the brown-and-purple Well of Mire (NPC Ashurak stands just east of the well, with golden birch trees to the west)",
            "credit_zh": "线索提供：Spotlight（Discord: SNK [LABS]）",
            "credit_en": "Clue by Spotlight (Discord: SNK [LABS])",
            "images": {
                "map": "media/treasure/spot-12-map.webp",
                "scene": "media/treasure/spot-12-scene.webp",
                "clue": "media/treasure/spot-12-clue.webp",
            },
        },
    ]
    return {
        "verified_patch": "1.21.2",
        "verified_date": "2026-12-29",
        "documented_count": len(spots),
        "total_spots_approx": 20,
        "source_notion_url": "https://highfalutin-tracker-018.notion.site/412491e0913580b1a864db55a52a7535",
        "shovel_item_id": "135300098",
        "contributors": [
            {
                "name": "Spotlight",
                "discord": "SNK [LABS]",
                "spots": [10, 11, 12],
                "note_zh": "在 Zeeverse 官方 Discord #中文交流 主动分享多张历史挖宝点位截图，并精准指认 #10（遗迹东谷 Kurei 茅草屋 / 原火锅点位）、#11（丛林中东巨树岔口 / 原火狗区域）与 #12（草甸北部泥潭之井）等线索。",
                "note_en": "Shared legacy dig-spot reference screenshots in official Discord #中文交流 and pinpointed clues for #10 (East Ruins Kurei's Hut / former Hotpot area), #11 (East-Central Jungle Giant Tree / former Fire-dog area), and #12 (Northern Meadow Well of Mire).",
            }
        ],
        "regions": regions,
        "spots": spots,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--out", type=Path, default=OUT_DIR)
    parser.add_argument(
        "--only",
        nargs="*",
        help="Optional subset of JSON filenames to write (e.g. items.json gear.json).",
    )
    args = parser.parse_args()

    source_root = args.source.resolve()
    if not (source_root / "data" / "npc_kb").is_dir():
        raise SystemExit(f"Source zeeverse repo not found at {source_root}")

    gear_data = export_gear()
    zees_data = export_zees(source_root)
    items_data = export_items(source_root, gear_data)
    payloads = {
        "zees.json": zees_data,
        "items.json": items_data,
        "gear.json": gear_data,
        "xp_curve.json": export_xp_curve(),
        "elements.json": export_elements(source_root),
        "mulcher.json": export_mulcher(),
        "builds.json": export_builds(),
        "quests.json": export_quests(),
        "battle_sim.json": export_battle_sim(source_root, zees_data, items_data),
        "treasure_maps.json": export_treasure_maps(),
    }
    audit_sanitization(payloads)
    audit_consistency(payloads)

    selected = set(args.only) if args.only else set(payloads.keys())
    args.out.mkdir(parents=True, exist_ok=True)
    for filename, data in payloads.items():
        if filename not in selected:
            continue
        target = args.out / filename
        target.write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
            newline="\n",
        )
        print(f"EXPORTED {target.name} ({target.stat().st_size:,} bytes)")
    print("SANITIZATION & CONSISTENCY GATES: PASSED (0 leaks, 0 stale pre-1.21.0 rules)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

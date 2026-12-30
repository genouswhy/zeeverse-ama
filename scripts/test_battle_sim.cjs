#!/usr/bin/env node
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { performance } = require("perf_hooks");

const ROOT = path.resolve(__dirname, "..");
const Engine = require(path.join(ROOT, "assets", "battle-sim-engine.js"));
const zeesData = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "zees.json"), "utf-8"));
const simData = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "battle_sim.json"), "utf-8"));
const elementsData = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "elements.json"), "utf-8"));
const zeesById = Object.fromEntries(zeesData.species.map((z) => [z.id, z]));
const presetsById = Object.fromEntries(simData.gear_presets.map((p) => [p.id, p]));

// 1. Exact Trait Power-Up Lv.0..20 parity with live Zeeverse scaling (incl. Lv.13 SPD = 18!)
assert.strictEqual(simData.trait_levels.spd[13], 18, "Lv.13 SPD must be 18 (banker's rounding of 18.5)");
assert.strictEqual(zeesData.trait_power_up.spd[13], 18, "zees.json Lv.13 SPD must be 18");
const t10 = Engine.evalTraitPowerUps([
  { stat: "hp", level: 10 }, { stat: "dmg", level: 10 }, { stat: "crt", level: 10 }, { stat: "spd", level: 10 },
], simData.trait_levels);
assert.strictEqual(t10.hpPct, 0.055);
assert.strictEqual(t10.dmgPct, 0.055);
assert.strictEqual(t10.crtPct, 0.1375);
assert.strictEqual(t10.spdFlat, 12);

// 2. P0-3 + P1-1: Exact vitality curve & round-half-even parity (incl. Inaji Lv.51 DEF=279)
assert.strictEqual(Engine.scaleCoreStat(63, 315, 99, 1 / 6), 818, "Sacred Inaji Lv.99 DEF must be 818");
assert.strictEqual(Engine.scaleCoreStat(47, 301, 99, 1 / 6), 763, "Trumpy Lv.99 DMG must be 763");
assert.strictEqual(Engine.scaleCoreStat(80, 381, 99, 1 / 6), 873, "Karu Lv.99 DMG must be 873");
assert.strictEqual(Engine.scaleCoreStat(35, 245, 51, 1 / 6), 279, "Inaji Lv.51 DEF must be 279 (roundHalfEven(10.5)=10)");
assert.strictEqual(Engine.scaleCoreStat(280, 1848, 20, 1), 660, "Taka Lv.20 HP must be 660");
assert.strictEqual(Engine.scaleCoreStat(320, 1936, 20, 1), 710, "Drax Lv.20 HP must be 710");
assert.strictEqual(Engine.scaleCoreStat(280, 1848, 80, 1), 3333, "Zoomba Lv.80 HP must be 3333");
assert.strictEqual(Engine.scaleCoreStat(340, 1980, 1, 1), 340, "Moku Lv.1 HP must be 340");
assert.strictEqual(Engine.scaleCoreStat(340, 1980, 51, 1), 1980, "Moku Lv.51 HP must be 1980");

// 3. ALL 9 Heist Lv.99 reference hits from tests/test_heist_damage.py via PRODUCTION Engine.computeUnitPanel + Engine.previewHit!
const leechShieldGear = Engine.evalEquipment(presetsById.soul_shield.slots, ["Neutral", "Neutral", "Fire"], simData);
const enemyFixedGear = {
  flat: { hp: 0, dmg: 40, def: 40, crt: 0, spd: 0 },
  pct: { hp: 0, dmg: 0.30, def: 0.35, crt: 0, spd: 0 },
  flags: { lowHpExecute: { hpPct: 0.5, dmgBonus: 0.6 }, basicPierce: 0, uniqueElemsDmg: 0, elemHpDmg: null, switchStats: null },
};
const unitPanels = {
  // Side 0 (test_heist_damage.py: ronin_mythic neutral, 2xHP L10 + 2xDMG L10; zoomba fire, 4xHP L10)
  ronin_mythic: Engine.computeUnitPanel(
    zeesById["sacred-inaji"], simData.species_kits["sacred-inaji"], 99,
    [{ stat: "hp", level: 10 }, { stat: "dmg", level: 10 }, { stat: "dmg", level: 10 }, { stat: "hp", level: 10 }],
    leechShieldGear, { traitCurve: simData.trait_levels }
  ),
  zoomba: Engine.computeUnitPanel(
    zeesById.zoomba, simData.species_kits.zoomba, 99,
    [{ stat: "hp", level: 10 }, { stat: "hp", level: 10 }, { stat: "hp", level: 10 }, { stat: "hp", level: 10 }],
    leechShieldGear, { traitCurve: simData.trait_levels }
  ),
  // Side 1 (test_heist_damage.py: karu dmg trait 0.80 = 4x L20, yutu dmg trait 0.30 = 2x L15 + 0x; use exact traitDelta via atkDelta or traits)
  karu: Engine.computeUnitPanel(
    zeesById.karu, simData.species_kits.karu, 99,
    [{ stat: "dmg", level: 20 }, { stat: "dmg", level: 20 }, { stat: "dmg", level: 20 }, { stat: "dmg", level: 20 }],
    enemyFixedGear, { traitCurve: simData.trait_levels }
  ),
  yutu: Engine.computeUnitPanel(
    zeesById.yutu, simData.species_kits.yutu, 99,
    [{ stat: "dmg", level: 20 }, { stat: "dmg", level: 15 }], // 0.20 + 0.10 = 0.30 exact
    enemyFixedGear, { traitCurve: simData.trait_levels }
  ),
};
assert.strictEqual(Math.round(unitPanels.yutu.traits.dmgPct * 10000), 3000, "Yutu trait dmgPct must be 0.30");

// All 9 parametrized Lv.99 Heist reference damage cases
const heistCases = [
  { name: "(3,0,0,False)", atk: "karu", aEl: "dark_matter", def: "ronin_mythic", dEl: "neutral", shatter: 0, low: false, expected: 2501 },
  { name: "(3,0,0.2,False)", atk: "karu", aEl: "dark_matter", def: "ronin_mythic", dEl: "neutral", shatter: 0.2, low: false, expected: 2816 },
  { name: "(3,0,0,True)", atk: "karu", aEl: "dark_matter", def: "ronin_mythic", dEl: "neutral", shatter: 0, low: true, expected: 3456 },
  { name: "(4,0,0,False)", atk: "yutu", aEl: "astral", def: "ronin_mythic", dEl: "neutral", shatter: 0, low: false, expected: 1707 },
  { name: "(4,0,0.2,False)", atk: "yutu", aEl: "astral", def: "ronin_mythic", dEl: "neutral", shatter: 0.2, low: false, expected: 2004 },
  { name: "(4,0,0.2,True)", atk: "yutu", aEl: "astral", def: "ronin_mythic", dEl: "neutral", shatter: 0.2, low: true, expected: 2929 },
  { name: "(0,3,0,False)", atk: "ronin_mythic", aEl: "neutral", def: "karu", dEl: "dark_matter", shatter: 0, low: false, expected: 1105 },
  { name: "(0,3,0,True)", atk: "ronin_mythic", aEl: "neutral", def: "karu", dEl: "dark_matter", shatter: 0, low: true, expected: 1950 },
  { name: "(2,4,0,True)", atk: "zoomba", aEl: "fire", def: "yutu", dEl: "astral", shatter: 0, low: true, expected: 1523 },
];

let heistPassed = 0;
for (const c of heistCases) {
  const hit = Engine.previewHit(unitPanels[c.atk], unitPanels[c.def], {
    power: 95,
    atkDelta: c.shatter,
    lowTarget: c.low,
    lowHpBonus: 0.6,
    attackerElement: c.aEl,
    defenderElement: c.dEl,
  }, simData, elementsData);
  assert(
    Math.abs(hit.normal - c.expected) <= 1,
    `Heist ref ${c.name}: expected ${c.expected} ±1, got ${hit.normal}`
  );
  assert.strictEqual(hit.critical, 2 * hit.normal, `Heist ref ${c.name}: crit must be 2x normal`);
  heistPassed += 1;
}

// Also verify Karu -> Sacred Inaji Devour (power 86, heist_ronin_3v3 real preset gears + defenderBonus=true) via production Engine
const presetRonin = simData.match_presets.find((p) => p.id === "heist_ronin_3v3");
const atkGearRonin = Engine.evalEquipment(presetRonin.sideA.gear, ["Astral", "Dark Matter", "Radiant"], simData);
const defGearRonin = Engine.evalEquipment(presetRonin.sideB.gear, ["Fire", "Radiant", "Radiant"], simData);
const karuPresetPanel = Engine.computeUnitPanel(zeesById.karu, simData.species_kits.karu, 99, [], atkGearRonin, { traitCurve: simData.trait_levels });
const inajiPresetPanel = Engine.computeUnitPanel(zeesById["sacred-inaji"], simData.species_kits["sacred-inaji"], 99, [], defGearRonin, { defenderBonus: true, defenderBonusPct: 0.2, traitCurve: simData.trait_levels });
const karuDevour = Engine.previewHit(karuPresetPanel, inajiPresetPanel, {
  power: 86,
  attackerElement: "dark_matter",
  defenderElement: "radiant",
}, simData, elementsData).normal;
assert(Math.abs(karuDevour - 758) <= 2, `Karu->Sacred Inaji Devour expected ~758, got ${karuDevour}`);

// 4. Deterministic Llama boxExplosion() runtime execution checks at Lv.51 (exact 199) and Lv.99 (exact 600)!
assert.strictEqual(simData.skills.lama_legendary_evo_2.cd, 2, "lama_legendary_evo_2 CD must be 2");
function countBoxExplosions(level, expectedDmg) {
  const nakedGear = presetsById.naked.slots;
  const cfg = {
    format: "3v3",
    defenderBonus: false,
    sideA: { ai: "auto", ninaStart: "dmg", gear: nakedGear, team: [{ id: "funky-curve-llama", level, traits: [] }] },
    sideB: { ai: "auto", ninaStart: "dmg", gear: nakedGear, team: [{ id: "inaji", level, traits: [] }] },
  };
  let observed = 0;
  let exactChecks = 0;
  for (let seed = 2020; seed < 2050; seed++) {
    const rep = Engine.simulateMatch(cfg, zeesData, simData, elementsData, { seed, recordLog: true });
    for (const step of rep.log) {
      for (const e of step.events || []) {
        if (e.type === "box_explode") {
          observed += 1;
          // Target is Inaji (idx 1) or Llama (idx 0); check unreflected Inaji hits match exact formula
          const before = rep.log[step.step - 1].snapshot[e.target];
          const hasReflect = before && (before.tags || []).some((t) => t.kind === "reflect");
          const isKill = before && before.hp + before.shield < expectedDmg;
          if (e.target === 1 && !hasReflect && !isKill) {
            assert.strictEqual(e.amount, expectedDmg, `Lv.${level} Llama box_explode on unreflected Inaji expected ${expectedDmg}, got ${e.amount} (seed ${seed})`);
            exactChecks += 1;
          }
        }
      }
    }
  }
  assert(observed >= 5, `Expected >=5 real box_explode events at Lv.${level}, got ${observed}`);
  assert(exactChecks >= 5, `Expected >=5 unreflected exact box_explode checks at Lv.${level}, got ${exactChecks}`);
  return { observed, exactChecks };
}
const boxLv51 = countBoxExplosions(51, 199);
const boxLv99 = countBoxExplosions(99, 600);

// 5. P0-1 + P0-2 + P0-4 + P0-5 + Victim-Matched Causal KO Order across all 5 presets x 50 seeds = 250 full logged matches!
let totalSteps = 0;
let totalKOs = 0;
let skillReflectNaturalDodges = 0;
let fullHpCurseDamages = 0;

function eventDamagesVictim(evt, victimIdx, units) {
  if (!evt) return false;
  if (evt.type === "hit" || evt.type === "burn_tick" || evt.type === "box_explode" || evt.type === "curse_damage") {
    return evt.target === victimIdx;
  }
  if (evt.type === "reflect") return evt.to === victimIdx;
  if (evt.type === "spirit_bounce") return evt.primary === victimIdx || evt.secondary === victimIdx;
  if (evt.type === "shatter") {
    return units && units[evt.brokenTarget] && units[victimIdx]
      ? units[evt.brokenTarget].side === units[victimIdx].side
      : true;
  }
  return false;
}

for (const preset of simData.match_presets) {
  const cfg = {
    format: preset.format,
    defenderBonus: Boolean(preset.defender_bonus),
    sideA: { ai: "auto", ninaStart: "dmg", gear: preset.sideA.gear, team: preset.sideA.team },
    sideB: { ai: "auto", ninaStart: "dmg", gear: preset.sideB.gear, team: preset.sideB.team },
  };
  const batch = Engine.runBatch(cfg, zeesData, simData, elementsData, 50, 2026);
  for (let mIdx = 0; mIdx < batch.matches.length; mIdx++) {
    const m = batch.matches[mIdx];
    const rep = Engine.simulateMatch(cfg, zeesData, simData, elementsData, { seed: m.seed, recordLog: true });
    assert.strictEqual(rep.winner, m.winner, `Determinism mismatch on ${preset.id} seed ${m.seed}`);
    assert.strictEqual(rep.turns, m.turns);
    assert.strictEqual(rep.rounds, m.rounds);

    for (let s = 1; s < rep.log.length; s++) {
      const entry = rep.log[s];
      const before = rep.log[s - 1].snapshot;
      totalSteps += 1;

      // P0-1: logged actor MUST belong to entry.side and MUST have been alive before the turn
      const actorMeta = rep.units[entry.actor];
      assert.strictEqual(actorMeta.side, entry.side, `P0-1 side mismatch on ${preset.id} seed ${m.seed} step ${s}`);
      assert.strictEqual(before[entry.actor].alive, true, `P0-1 dead actor logged on ${preset.id} seed ${m.seed} step ${s}`);
      if (entry.skill !== "pass" && entry.skill !== "direct_attack") {
        // P0-2: skill must NOT have been on cooldown before this action
        const prevCd = (before[entry.actor].cd && before[entry.actor].cd[entry.skill]) || 0;
        assert.strictEqual(prevCd, 0, `P0-2 skill ${entry.skill} fired while CD=${prevCd} on ${preset.id} seed ${m.seed} step ${s}`);
      }

      for (const e of entry.events || []) {
        if (e.type === "curse_damage") {
          const tgtBefore = before[e.target];
          const priorDmgToTgt = (entry.events || []).slice(0, entry.events.indexOf(e)).some((x) => eventDamagesVictim(x, e.target, rep.units));
          if (tgtBefore.hp === tgtBefore.maxHp && !priorDmgToTgt && e.amount > 0) {
            fullHpCurseDamages += 1;
          }
        }
        if (entry.skill !== "direct_attack" && entry.skill !== "pass" && e.type === "avoided" && e.reason === "dodge") {
          skillReflectNaturalDodges += 1;
        }
      }

      // Victim-matched causal KO order: every KO must have a preceding damage event targeting the SAME victim
      for (const list of [entry.events || [], entry.roundEvents || []]) {
        for (let i = 0; i < list.length; i++) {
          if (list[i].type === "ko") {
            totalKOs += 1;
            const victim = list[i].target;
            const prev = list.slice(0, i).reverse().find((x) => eventDamagesVictim(x, victim, rep.units));
            assert(prev, `KO for unit ${victim} without preceding damage targeting ${victim} on ${preset.id} seed ${m.seed} step ${s}`);
          }
        }
      }
    }
  }
}

assert.strictEqual(fullHpCurseDamages, 0, `P0-4 regression: ${fullHpCurseDamages} full-HP curse damages`);
assert.strictEqual(skillReflectNaturalDodges, 0, `P0-5 regression: ${skillReflectNaturalDodges} skill-context natural dodges`);

// 6. P2-2: Seed 0 and Seed 1 must produce distinct RNG streams
const r0 = Engine.createRng(0);
const r1 = Engine.createRng(1);
assert.notStrictEqual(r0.random(), r1.random(), "Seed 0 and Seed 1 must not collide");

// 7. Zeedex subjective Tier/Traits removal check
for (const z of zeesData.species) {
  assert.strictEqual(z.tier, undefined, `zees.json ${z.id} must not have tier`);
  assert.strictEqual(z.traits, undefined, `zees.json ${z.id} must not have traits recommendation`);
}

// 8. Mirror symmetry fairness + explicit speedTie modes + Tactical AI determinism & strength
const p0 = simData.match_presets[0];
const pDungeon = simData.match_presets.find((mp) => mp.id === "build_dungeon_entry");
const pUmbra = simData.match_presets.find((mp) => mp.id === "umbra_5v5");

// 8a. Explicit speedTie modes: sideA vs sideB exact opening queue check on identical mirror
const qSideA = Engine.simulateMatch({
  format: "3v3", defenderBonus: false, speedTie: "sideA",
  sideA: { ai: "tactical", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
  sideB: { ai: "tactical", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
}, zeesData, simData, elementsData, { seed: 2026, recordLog: true }).log[0].queue;
const qSideB = Engine.simulateMatch({
  format: "3v3", defenderBonus: false, speedTie: "sideB",
  sideA: { ai: "tactical", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
  sideB: { ai: "tactical", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
}, zeesData, simData, elementsData, { seed: 2026, recordLog: true }).log[0].queue;
assert.strictEqual(qSideA[0], 1, "speedTie=sideA must put A.zoomba (idx 1) first");
assert.strictEqual(qSideB[0], 4, "speedTie=sideB must put B.zoomba (idx 4) first");

// 8b. Mirror fairness gate (default speedTie="random"): identical sides must converge within 43%-57% over 300 matches
for (const mp of [pDungeon, p0, pUmbra]) {
  for (const ai of ["auto", "tactical"]) {
    const mir = Engine.runBatch({
      format: mp.format, defenderBonus: false, speedTie: "random",
      sideA: { ai, ninaStart: "dmg", gear: mp.sideA.gear, team: mp.sideA.team },
      sideB: { ai, ninaStart: "dmg", gear: mp.sideA.gear, team: mp.sideA.team },
    }, zeesData, simData, elementsData, 300, 2026);
    const diff = Math.abs(mir.winRateA - mir.winRateB);
    assert(diff <= 0.14, `Mirror bias on ${mp.id} (${ai}): A=${(mir.winRateA * 100).toFixed(1)}% vs B=${(mir.winRateB * 100).toFixed(1)}%`);
  }
}

// 8c. Tactical AI determinism & strength under fair randomized speed ties
const tacMirrorAuto = Engine.runBatch({
  format: p0.format, defenderBonus: false, speedTie: "random",
  sideA: { ai: "tactical", ninaStart: "dmg", gear: p0.sideA.gear, team: p0.sideA.team },
  sideB: { ai: "auto", ninaStart: "dmg", gear: p0.sideA.gear, team: p0.sideA.team },
}, zeesData, simData, elementsData, 100, 4000);
const tacMirrorAutoRepeat = Engine.runBatch({
  format: p0.format, defenderBonus: false, speedTie: "random",
  sideA: { ai: "tactical", ninaStart: "dmg", gear: p0.sideA.gear, team: p0.sideA.team },
  sideB: { ai: "auto", ninaStart: "dmg", gear: p0.sideA.gear, team: p0.sideA.team },
}, zeesData, simData, elementsData, 100, 4000);
assert.strictEqual(tacMirrorAuto.winsA, tacMirrorAutoRepeat.winsA, "Tactical AI must be deterministic");
assert(tacMirrorAuto.winRateA >= 0.85, `Tactical mirror vs Auto expected >=85%, got ${(tacMirrorAuto.winRateA * 100).toFixed(1)}%`);

const pMidAtk = simData.match_presets.find((mp) => mp.id === "build_heist_atk_mid");
const tacMidFocus = Engine.runBatch({
  format: pMidAtk.format, defenderBonus: false, speedTie: "random",
  sideA: { ai: "tactical", ninaStart: "dmg", gear: pMidAtk.sideA.gear, team: pMidAtk.sideA.team },
  sideB: { ai: "focus", ninaStart: "dmg", gear: pMidAtk.sideA.gear, team: pMidAtk.sideA.team },
}, zeesData, simData, elementsData, 100, 5000);
assert(tacMidFocus.winRateA >= 0.60, `Tactical heist_atk_mid mirror vs Focus expected >=60%, got ${(tacMidFocus.winRateA * 100).toFixed(1)}%`);

const tacDungeonFocus = Engine.runBatch({
  format: pDungeon.format, defenderBonus: false, speedTie: "random",
  sideA: { ai: "tactical", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
  sideB: { ai: "focus", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
}, zeesData, simData, elementsData, 100, 5000);
assert(tacDungeonFocus.winRateA >= 0.85, `Tactical dungeon mirror vs Focus expected >=85%, got ${(tacDungeonFocus.winRateA * 100).toFixed(1)}%`);

const tacUmbraFocus = Engine.runBatch({
  format: pUmbra.format, defenderBonus: false, speedTie: "random",
  sideA: { ai: "tactical", ninaStart: "dmg", gear: pUmbra.sideA.gear, team: pUmbra.sideA.team },
  sideB: { ai: "focus", ninaStart: "dmg", gear: pUmbra.sideA.gear, team: pUmbra.sideA.team },
}, zeesData, simData, elementsData, 100, 5000);
assert(tacUmbraFocus.winRateA >= 0.70, `Tactical umbra 5v5 mirror vs Focus expected >=70%, got ${(tacUmbraFocus.winRateA * 100).toFixed(1)}%`);

const buildsData = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "builds.json"), "utf-8"));
const expectedBuildPresets = buildsData.builds
  .map((b) => b.evidence && b.evidence.sim_preset)
  .filter(Boolean);
const buildPresets = simData.match_presets.filter((mp) => mp.id.startsWith("build_"));
assert.strictEqual(
  buildPresets.length,
  expectedBuildPresets.length,
  `Expected ${expectedBuildPresets.length} build_* presets matching builds.json, got ${buildPresets.length}`
);
const buildPresetIds = new Set(buildPresets.map((bp) => bp.id));
for (const pid of expectedBuildPresets) {
  assert(buildPresetIds.has(pid), `builds.json sim_preset "${pid}" missing from battle_sim.json`);
}
for (const bp of buildPresets) {
  assert.strictEqual(bp.sideA.ai, "tactical", `${bp.id} sideA.ai must be tactical`);
  for (const u of bp.sideA.team) {
    assert(Array.isArray(u.traits) && u.traits.length === 4, `${bp.id} sideA ${u.id} missing 4-trait template`);
  }
}

// 9. Speed benchmark: 300x 3v3 (auto) + 100x 3v3 (tactical)
const t0 = performance.now();
Engine.runBatch({
  format: p0.format, defenderBonus: p0.defender_bonus,
  sideA: { ai: "auto", ninaStart: "dmg", gear: p0.sideA.gear, team: p0.sideA.team },
  sideB: { ai: "auto", ninaStart: "dmg", gear: p0.sideB.gear, team: p0.sideB.team },
}, zeesData, simData, elementsData, 300, 10000);
const ms300 = performance.now() - t0;
assert(ms300 < 2000, `300x 3v3 too slow: ${ms300}ms`);

const t1 = performance.now();
Engine.runBatch({
  format: p0.format, defenderBonus: p0.defender_bonus,
  sideA: { ai: "tactical", ninaStart: "dmg", gear: p0.sideA.gear, team: p0.sideA.team },
  sideB: { ai: "auto", ninaStart: "dmg", gear: p0.sideB.gear, team: p0.sideB.team },
}, zeesData, simData, elementsData, 100, 12000);
const msTac100 = performance.now() - t1;
assert(msTac100 < 1500, `100x 3v3 tactical too slow: ${msTac100}ms`);

// 10. Gate 6a: Single-source-of-truth parity on Lv.51+ Moku (leaf_hide + taunt + BeginTurn power=75 leaf_ambush + damage_reduce),
//     gongo_evo_1, niska_action0, lama copy, and gearRounds.
const SearchCore = require(path.join(ROOT, "assets", "battle-sim-search.js"));
{
  const nakedGear = presetsById.naked.slots;
  const cfgMoku = {
    format: "3v3", defenderBonus: false, speedTie: "sideA",
    sideA: { ai: "expectimax", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "moku", level: 60, traits: [] },
      { id: "gongo", level: 60, traits: [] },
      { id: "funky-curve-llama", level: 60, traits: [] },
    ] },
    sideB: { ai: "auto", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "niska", level: 60, traits: [] },
      { id: "chomp", level: 60, traits: [] },
      { id: "zoomba", level: 60, traits: [] },
    ] },
  };
  const { ctx, initialBoard } = Engine.createMatchContext(cfgMoku, zeesData, simData, elementsData, Engine.createRng(777));
  const adapterA = Engine.createWebExpectimaxAdapter(ctx, initialBoard, false);

  // Force Moku (idx 0) to act first and cast moku_evo_2 (Leaf Hide: taunt + leaf_hide + BeginTurn power=75 AoE)
  const b0 = initialBoard.fork();
  b0.turn_order = [0, 3, 1, 4, 2, 5];
  b0.actor = 0;
  const rngSim = Engine.createRng(12345);
  const rngAdv = Engine.createRng(12345);
  const simAfterLeaf = b0.fork();
  const evts = [];
  Engine.stepTurn(ctx, simAfterLeaf, { skill: "moku_evo_2", target: 0 }, rngSim, null, evts, []);
  const advAfterLeaf = adapterA.advance(b0, ["moku_evo_2", 0], rngAdv);
  assert(SearchCore.boardEqual(simAfterLeaf, advAfterLeaf), "Moku leaf_hide stepTurn vs adapter.advance must match 1:1");
  assert(simAfterLeaf.units[0].tags.taunt && simAfterLeaf.units[0].tags.leaf_hide, "Moku must hold both taunt and leaf_hide");

  // Enemy Niska (idx 3) MUST be forced by Moku's taunt to target idx 0, and hit MUST be negated by leaf_hide!
  const niskaMoves = adapterA.candidates(advAfterLeaf);
  const niskaDirects = niskaMoves.filter(([sk]) => sk === "direct_attack");
  assert.deepStrictEqual(niskaDirects, [["direct_attack", 0]], "Enemy must be forced to target leaf_hide+taunt Moku");
  const hpBeforeHit = advAfterLeaf.units[0].hp;
  const afterNiskaHit = adapterA.advance(advAfterLeaf, ["direct_attack", 0], Engine.createRng(99));
  assert.strictEqual(afterNiskaHit.units[0].hp, hpBeforeHit, "leaf_hide must negate enemy attack");

  // Advance round back to Moku's turn -> Moku still holds leaf_hide and its only legal move is forced rise ("pass", 0)
  const bPreAmbush = simAfterLeaf.fork();
  bPreAmbush.actor = 5; // last actor in queue -> wraps to round 2 and Moku (idx 0)
  bPreAmbush.units[5].tags.stun = [1, 1];
  const rEvts = [];
  const afterWrap = bPreAmbush.fork();
  Engine.stepTurn(ctx, afterWrap, { skill: "pass", target: 5 }, Engine.createRng(55), null, [], rEvts);
  const advWrap = adapterA.advance(bPreAmbush, ["pass", 5], Engine.createRng(55));
  assert(SearchCore.boardEqual(afterWrap, advWrap), "Round wrap to Moku leaf_hide + gearRounds must match 1:1");
  assert.strictEqual(afterWrap.actor, 0, "Round wrap must land on Moku (idx 0)");
  assert.strictEqual(afterWrap.units[0].gear_rounds, 1, "gear_rounds must increment on round start");
  assert(afterWrap.units[0].tags.leaf_hide, "leaf_hide must remain active until Moku's own turn resolves");
  assert.deepStrictEqual(adapterA.candidates(afterWrap), [["pass", 0]], "leaf_hide must replace Moku's normal action with forced rise");

  // Resolve Moku's rise turn -> fires power=70 AoE leaf_ambush (can crit!), clears leaf_hide & taunt, ticks CD 3->2, advances turn!
  const riseEvts = [];
  const afterAmbush = afterWrap.fork();
  Engine.stepTurn(ctx, afterAmbush, { skill: "pass", target: 0 }, Engine.createRng(55), null, riseEvts, []);
  const advAmbush = adapterA.advance(afterWrap, ["pass", 0], Engine.createRng(55));
  assert(SearchCore.boardEqual(afterAmbush, advAmbush), "Moku leaf_hide rise stepTurn vs adapter.advance must match 1:1");
  assert(riseEvts.some((e) => e.type === "leaf_ambush"), "Moku rise turn must trigger leaf_ambush");
  assert(!afterAmbush.units[0].tags.leaf_hide, "leaf_hide must clear after leaf_ambush");
  assert(!afterAmbush.units[0].tags.taunt, "taunt must clear at end of Moku rise turn");
  assert.strictEqual(afterAmbush.units[0].cd.moku_evo_2, 2, "moku_evo_2 CD must tick 3 -> 2 on rise turn");
  assert.strictEqual(afterAmbush.actor, 3, "Rise turn must replace Moku's action and advance to next actor (idx 3)");
  assert(
    afterAmbush.units[3].hp < afterWrap.units[3].hp ||
    afterAmbush.units[4].hp < afterWrap.units[4].hp ||
    afterAmbush.units[5].hp < afterWrap.units[5].hp,
    "leaf_ambush power=70 AoE must damage opposing units"
  );

  // Verify moku_evo_1 (damage_reduce), gongo_evo_1 (+50% ATK), niska_action0 (DEF debuff), and lama copy parity
  for (const [actorIdx, sk, tgt, checkFn] of [
    [0, "moku_evo_1", 0, (b) => Boolean(b.units[0].tags.damage_reduce && b.units[0].tags.taunt)],
    [1, "gongo_evo_1", 0, (b) => Boolean(b.units[0].tags.attack && b.units[0].tags.hot)],
    [3, "niska_action0", 0, (b) => Boolean(b.units[0].tags.defense && b.units[0].tags.defense[1] < 0)],
    [2, "lama_legendary_evo_1", 3, (b) => b.units[2].copied === 3 && b.actor === 2],
  ]) {
    const startB = initialBoard.fork();
    startB.turn_order = [0, 1, 2, 3, 4, 5];
    startB.actor = actorIdx;
    const sB = startB.fork();
    Engine.stepTurn(ctx, sB, { skill: sk, target: tgt }, Engine.createRng(321), null, [], []);
    const aB = adapterA.advance(startB, [sk, tgt], Engine.createRng(321));
    assert(SearchCore.boardEqual(sB, aB), `${sk} parity mismatch`);
    if (sk !== "niska_action0" || sB.units[0].hp < startB.units[0].hp) {
      assert(checkFn(aB), `${sk} postcondition check failed`);
    }
  }
}

// 11. Gate 6b: Exact 16 vs 17 branch boundary + maxTransitions=2500 accounting (incl. discarded partials)
//     + Adversarial 41M-path Rako seed 2027 Turn 50 & 10-charge 5v5 Sacred Inaji (<200ms bounded!)
{
  let calls16 = 0;
  const dist16 = SearchCore.distribution(
    (b, a, rng) => { calls16 += 1; return rng.choice(Array.from({ length: 16 }, (_, i) => i)); },
    null, null, { cap: 16, sampledDraws: 6, seedTag: "bound16" }
  );
  assert.strictEqual(dist16.exact, true, "16 branches must stay exact");
  assert.strictEqual(dist16.edges.length, 16);
  assert.strictEqual(calls16, 16);

  let calls17 = 0;
  const dist17 = SearchCore.distribution(
    (b, a, rng) => { calls17 += 1; return rng.choice(Array.from({ length: 17 }, (_, i) => i)); },
    null, null, { cap: 16, sampledDraws: 6, seedTag: "bound17" }
  );
  assert.strictEqual(dist17.exact, false, "17 branches must discard partial exact tree and sample 6 complete draws");
  assert.strictEqual(dist17.edges.length, 6);
  assert.strictEqual(calls17, 1 + 6, "1 discarded partial + 6 fallback draws must all be counted");

  // Concrete adversarial 41,229,056-path board: REAL 5v5 Auto replay from seed 2027 to Turn 50
  // Team A: Lv.51 Rako + 2x Lv.99 Zoomba + 2x Lv.99 Squill (4x Lv.20 HP traits) w/ Fox Staff (100740004) + Soulkeeper Bottoms (100220084)
  // Team B: 3x Lv.99 Squill + 2x Lv.99 Zoomba (4x Lv.20 HP traits) w/ Soulkeeper Bottoms (100220084)
  const hpTraits = [
    { stat: "hp", level: 20 }, { stat: "hp", level: 20 },
    { stat: "hp", level: 20 }, { stat: "hp", level: 20 },
  ];
  const cfg41M = {
    format: "5v5", defenderBonus: false, speedTie: "random",
    sideA: { ai: "auto", ninaStart: "dmg", gear: { weapon: "100740004", pants: "100220084" }, team: [
      { id: "rako", level: 51, traits: [] },
      { id: "zoomba", level: 99, traits: hpTraits },
      { id: "squill", level: 99, traits: hpTraits },
      { id: "zoomba", level: 99, traits: hpTraits },
      { id: "squill", level: 99, traits: hpTraits },
    ] },
    sideB: { ai: "auto", ninaStart: "dmg", gear: { pants: "100220084" }, team: [
      { id: "squill", level: 99, traits: hpTraits },
      { id: "zoomba", level: 99, traits: hpTraits },
      { id: "squill", level: 99, traits: hpTraits },
      { id: "zoomba", level: 99, traits: hpTraits },
      { id: "squill", level: 99, traits: hpTraits },
    ] },
  };
  const rng41M = Engine.createRng(2027);
  const { ctx: ctx41M, initialBoard: b41MInit } = Engine.createMatchContext(cfg41M, zeesData, simData, elementsData, rng41M);
  // Prove real Fox Staff (100740004) spiritBounce and Soulkeeper Bottoms (100220084) roundCdReset actually parsed!
  assert(ctx41M.unitsMeta[0].gear.spiritBounce !== null, "Fox Staff 100740004 must enable spiritBounce on Team A");
  assert(ctx41M.unitsMeta[0].gear.roundCdReset > 0 && ctx41M.unitsMeta[5].gear.roundCdReset > 0, "Soulkeeper Bottoms 100220084 must enable roundCdReset on both sides");

  const b41M = b41MInit.fork();
  const aiHelper = require(path.join(ROOT, "assets", "battle-sim-ai.js"));
  let turn41M = 0;
  while (Engine.checkWinnerState(ctx41M, b41M) === null && turn41M < 50) {
    turn41M += 1;
    if (turn41M === 50) break;
    const actingIdx = b41M.actor;
    const moves = Engine.legalActionsState(ctx41M, b41M);
    const move = moves.length === 1 ? moves[0] : aiHelper.pickAction({
      actorIdx: actingIdx,
      policy: "auto",
      moves,
      units: b41M.units.map((u, i) => Object.assign({}, ctx41M.unitsMeta[i], {
        hp: u.hp, shield: u.shield, alive: u.hp > 0, cd: u.cd, tags: u.tags,
        charge: u.charge, stored: u.stored, copied: u.copied, gearRounds: u.gear_rounds,
      })),
      skills: ctx41M.skills,
      turnOrder: b41M.turn_order,
      round: b41M.round_num,
      sideGear: ctx41M.sideGear,
      rng: rng41M,
      computeRawHit: (a, j, p, ib) => Engine.computeRawHitState(ctx41M, b41M, a, j, p, ib),
      hasTag: (u, k) => Boolean(u.tags[k]),
      getTag: (u, k) => u.tags[k],
      sumTag: () => 0,
      liveSide: (s) => b41M.units.map((_, i) => i).filter((i) => b41M.units[i].hp > 0 && ctx41M.unitsMeta[i].side === s),
    });
    Engine.stepTurn(ctx41M, b41M, move, rng41M, null, null, null);
  }
  const alive41M = b41M.units.filter((u) => u.hp > 0).length;
  const cdResetEligible41M = b41M.units.filter((u, i) => u.hp > 0 && ctx41M.unitsMeta[i].gear.roundCdReset > 0 && Object.keys(u.cd).length > 0).length;
  const cursor41M = b41M.turn_order.indexOf(b41M.actor);
  const isLastInRound41M = b41M.turn_order.slice(cursor41M + 1).every((idx) => b41M.units[idx].hp <= 0);
  assert.strictEqual(turn41M, 50, "Real Seed 2027 Auto replay must reach Turn 50");
  assert.strictEqual(b41M.actor, 0, "Turn 50 actor must be Rako (idx 0)");
  assert.strictEqual(b41M.round_num, 5, "Turn 50 must occur at end of Round 5 before Round 6");
  assert.strictEqual(alive41M, 10, `Expected all 10 units alive at Turn 50, got ${alive41M}`);
  assert(cdResetEligible41M >= 8, `Expected >= 8 units with real CDs eligible for roundCdReset, got ${cdResetEligible41M}`);
  assert.strictEqual(isLastInRound41M, true, "Rako must be last living actor in Round 5 so attack triggers round-start cdReset");
  assert(Boolean(b41M.units[0].tags.splash), "Rako must hold real splash buff at Turn 50");

  const tAdv1 = performance.now();
  const res41M = Engine.pickExpectimaxAction(ctx41M, b41M, 2027, 50);
  const ms41M = performance.now() - tAdv1;
  assert(res41M.rows.length > 0, "41M-path adversarial move must return valid action");
  assert(res41M.rows[0].sampled > 0, "41M-path adversarial action must trigger bounded sampling (exact=false)");
  assert(res41M.rows[0].transitions_used <= Engine.WEB_MAX_TRANSITIONS, `41M-path transitions exceeded strict cap ${Engine.WEB_MAX_TRANSITIONS}: ${res41M.rows[0].transitions_used}`);
  assert(res41M.rows[0].completed_nodes >= 16, `41M-path expected completed_nodes>=16, got ${res41M.rows[0].completed_nodes}`);
  assert(ms41M < 200, `41M-path adversarial search exceeded 200ms: ${ms41M.toFixed(1)}ms`);

  // High-charge (10 stacks) 5v5 Sacred Inaji bounce adversarial test
  const cfgRonin10 = {
    format: "5v5", defenderBonus: false, speedTie: "sideA",
    sideA: { ai: "expectimax", ninaStart: "dmg", gear: presetsById.soul_shield.slots, team: [
      { id: "sacred-inaji", level: 99, traits: [] },
      { id: "zoomba", level: 99, traits: [] },
      { id: "squill", level: 99, traits: [] },
      { id: "matoka", level: 99, traits: [] },
      { id: "niska", level: 99, traits: [] },
    ] },
    sideB: { ai: "auto", ninaStart: "dmg", gear: presetsById.soul_shield.slots, team: [
      { id: "karu", level: 99, traits: [] },
      { id: "yutu", level: 99, traits: [] },
      { id: "zoomba", level: 99, traits: [] },
      { id: "squill", level: 99, traits: [] },
      { id: "trumpy", level: 99, traits: [] },
    ] },
  };
  const { ctx: ctxR10, initialBoard: bR10 } = Engine.createMatchContext(cfgRonin10, zeesData, simData, elementsData, Engine.createRng(3030));
  bR10.actor = 0;
  bR10.units[0].charge = 10;
  const tAdv2 = performance.now();
  const resR10 = Engine.pickExpectimaxAction(ctxR10, bR10, 3030, 12);
  const msR10 = performance.now() - tAdv2;
  assert(resR10.rows.length > 0 && resR10.rows[0].sampled > 0, "10-charge Ronin must trigger bounded sampling");
  assert(resR10.rows[0].transitions_used <= Engine.WEB_MAX_TRANSITIONS, `10-charge Ronin exceeded strict cap ${Engine.WEB_MAX_TRANSITIONS}: ${resR10.rows[0].transitions_used}`);
  assert(msR10 < 200, `10-charge 5v5 Ronin exceeded 200ms: ${msR10.toFixed(1)}ms`);
  console.log(`  Gate 6b adversarial caps verified: real 41M-path Rako Turn 50=${ms41M.toFixed(1)}ms (${res41M.rows[0].transitions_used} trans, nodes=${res41M.rows[0].completed_nodes}) | 10-charge 5v5 Ronin=${msR10.toFixed(1)}ms (${resR10.rows[0].transitions_used} trans)`);
}

// 12. Gate 6c: Complete Side-B Perspective Flip (4-state terminal null-guard, depth>=2, lethal, anti-blunder, symmetry, beats auto, batch==replay)
{
  const nakedGear = presetsById.naked.slots;
  const cfgSym = {
    format: "3v3", defenderBonus: false, speedTie: "sideA",
    sideA: { ai: "auto", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "karu", level: 99, traits: [] },
      { id: "yutu", level: 99, traits: [] },
      { id: "zoomba", level: 99, traits: [] },
    ] },
    sideB: { ai: "expectimax", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "karu", level: 99, traits: [] },
      { id: "yutu", level: 99, traits: [] },
      { id: "zoomba", level: 99, traits: [] },
    ] },
  };
  const { ctx, initialBoard } = Engine.createMatchContext(cfgSym, zeesData, simData, elementsData, Engine.createRng(888));
  const adA = Engine.createWebExpectimaxAdapter(ctx, initialBoard, false);
  const adB = Engine.createWebExpectimaxAdapter(ctx, initialBoard, true);

  // Exact 4-state terminal contract for BOTH perspectives (Round 4 P0-1 regression!)
  const bOngoing = initialBoard.fork();
  assert(Object.is(adA.terminal(bOngoing), null), "Side A ongoing must be strict null");
  assert(Object.is(adB.terminal(bOngoing), null), "Side B ongoing must be strict null (NEVER -0!)");

  const bDraw = initialBoard.fork();
  for (const u of bDraw.units) u.hp = 0;
  assert(Object.is(adA.terminal(bDraw), 0), "Side A draw must be 0");
  assert(Object.is(adB.terminal(bDraw), 0), "Side B draw must be +0");

  const bWinA = initialBoard.fork();
  for (let i = 3; i < 6; i++) bWinA.units[i].hp = 0;
  assert.strictEqual(adA.terminal(bWinA), 1);
  assert.strictEqual(adB.terminal(bWinA), -1);

  const bWinB = initialBoard.fork();
  for (let i = 0; i < 3; i++) bWinB.units[i].hp = 0;
  assert.strictEqual(adA.terminal(bWinB), -1);
  assert.strictEqual(adB.terminal(bWinB), 1);

  // Live non-terminal Side-B search must produce non-empty candidates, expand depth >= 2, and take exact 1-hit lethal!
  const bLethal = initialBoard.fork();
  bLethal.actor = 3; // Team B Karu
  bLethal.turn_order = [3, 0, 1, 2, 4, 5];
  bLethal.units[0].hp = 200; // 1-hit lethal target!
  bLethal.units[1].hp = 0;
  bLethal.units[2].hp = 0;
  bLethal.units[3].hp = 100; // If Side B doesn't kill idx 0 right now, idx 0 kills B!
  bLethal.units[4].hp = 0;
  bLethal.units[5].hp = 0;
  const pickB = Engine.pickExpectimaxAction(ctx, bLethal, 999, 1);
  assert(pickB.rows.length >= 2, "Side B live non-terminal board must produce multiple candidates");
  assert(pickB.move.target === 0 || pickB.move.target === -1, `Side B must pick lethal attack on idx 0, got ${JSON.stringify(pickB.move)}`);
  assert(pickB.rows[0].frontier_score > 0.7, `Side B lethal score should be high, got ${pickB.rows[0].frontier_score}`);

  // Non-lethal live Side-B board expands depth >= 2
  const bDepth = initialBoard.fork();
  bDepth.actor = 3;
  const resDepthB = Engine.pickExpectimaxAction(ctx, bDepth, 1001, 1);
  assert(resDepthB.rows.length > 0 && resDepthB.rows[0].metrics.deepest >= 2, `Side B must expand depth >= 2, got ${JSON.stringify(resDepthB.rows[0].metrics)}`);

  // Side-B forced-loss anti-blunder: Side B Zoomba (idx 5) at low HP facing Side A Karu (idx 0) who threatens 1-hit KO next turn.
  // Self-heal/cleanse (zoomba_evo_1) or lethal finish beats non-lethal blunder; verify Side B picks the strictly higher-value survival/kill line!
  const bBlunder = initialBoard.fork();
  bBlunder.actor = 5; // Side B Zoomba
  bBlunder.turn_order = [5, 0, 1, 2, 3, 4];
  bBlunder.units[1].hp = 0; bBlunder.units[2].hp = 0;
  bBlunder.units[3].hp = 0; bBlunder.units[4].hp = 0;
  bBlunder.units[0].hp = 180; // 1-hit killable by direct_attack/zoomba_evo_2, NOT by zoomba_evo_1 (heal)!
  bBlunder.units[5].hp = 150; // If Side B wastes turn on zoomba_evo_1 (self-heal ~700 HP still loses to Karu), Karu kills Side B!
  const pickBlunder = Engine.pickExpectimaxAction(ctx, bBlunder, 1002, 1);
  const healRow = pickBlunder.rows.find((r) => r.action[0] === "zoomba_evo_1");
  const topRow = pickBlunder.rows[0];
  assert(topRow.action[0] !== "zoomba_evo_1", `Side B blundered into heal instead of avoiding forced loss: ${JSON.stringify(topRow.action)}`);
  assert(healRow && topRow.frontier_score > healRow.frontier_score + 0.3, `Side B must strongly penalize forced-loss blunder (${topRow.frontier_score} vs ${healRow && healRow.frontier_score})`);

  // Side-B vs Side-A tactical parity: blind, cleanse_stun, prefer_heal, and taunt rotation (guard_due / guard_fragile)
  const cfgTac = {
    format: "3v3", defenderBonus: false, speedTie: "sideA",
    sideA: { ai: "expectimax", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "zoomba", level: 99, traits: [] },
      { id: "trumpy", level: 99, traits: [] },
      { id: "drax", level: 99, traits: [] },
    ] },
    sideB: { ai: "expectimax", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "zoomba", level: 99, traits: [] },
      { id: "trumpy", level: 99, traits: [] },
      { id: "drax", level: 99, traits: [] },
    ] },
  };
  const { ctx: ctxTac, initialBoard: bTacInit } = Engine.createMatchContext(cfgTac, zeesData, simData, elementsData, Engine.createRng(889));
  const tacAdA = Engine.createWebExpectimaxAdapter(ctxTac, bTacInit, false);
  const tacAdB = Engine.createWebExpectimaxAdapter(ctxTac, bTacInit, true);

  // (a) blind parity (Side A idx 0 vs Side B idx 3 Zoomba: drops damaging skill zoomba_evo_2 while preserving basic + non-attack zoomba_evo_1)
  for (const [ad, idx, label] of [[tacAdA, 0, "A"], [tacAdB, 3, "B"]]) {
    const bb = bTacInit.fork();
    bb.actor = idx;
    bb.units[idx].tags.blind = [1, 1];
    const trace = [];
    const kept = SearchCore.tacticalActions(ad, bb, ad.candidates(bb), trace);
    assert(trace.includes("blind"), `Side ${label} blind tactic did not fire: ${JSON.stringify(trace)}`);
    assert(kept.every(([sk]) => sk !== "zoomba_evo_2"), `Side ${label} blind must drop damaging skill zoomba_evo_2, got ${JSON.stringify(kept)}`);
    assert(kept.some(([sk]) => sk === "zoomba_evo_1"), `Side ${label} blind must keep non-attack zoomba_evo_1, got ${JSON.stringify(kept)}`);
  }
  // (b) cleanse_stun parity (Side A idx 0 cleanses stunned idx 1 vs Side B idx 3 cleanses stunned idx 4 via AoE zoomba_evo_1)
  for (const [ad, idx, allyIdx, label] of [[tacAdA, 0, 1, "A"], [tacAdB, 3, 4, "B"]]) {
    const bc = bTacInit.fork();
    bc.actor = idx;
    bc.units[allyIdx].tags.stun = [1, 1];
    const trace = [];
    const kept = SearchCore.tacticalActions(ad, bc, ad.candidates(bc), trace);
    assert(trace.includes("cleanse_stun"), `Side ${label} cleanse_stun tactic did not fire: ${JSON.stringify(trace)}`);
    assert.deepStrictEqual(kept, [["zoomba_evo_1", -1]], `Side ${label} cleanse_stun must select AoE cleanse zoomba_evo_1`);
  }
  // (c) taunt rotation parity: healthy Trumpy triggers guard_due; fragile Trumpy triggers guard_fragile on BOTH sides
  for (const [ad, tIdx, dIdx, order, label] of [
    [tacAdA, 1, 2, [1, 2, 0, 3, 4, 5], "A"],
    [tacAdB, 4, 5, [4, 5, 3, 0, 1, 2], "B"],
  ]) {
    const bg = bTacInit.fork();
    bg.turn_order = order;
    bg.actor = tIdx;
    bg.units[dIdx].cd.drax_evo_1 = 1;
    const tDue = [];
    const keptDue = SearchCore.tacticalActions(ad, bg, ad.candidates(bg), tDue);
    assert(tDue.includes("guard_due"), `Side ${label} healthy Trumpy must trigger guard_due: ${JSON.stringify(tDue)}`);
    assert.deepStrictEqual(keptDue, [["trumpy_evo_1", tIdx]]);

    const bf = bg.fork();
    bf.units[tIdx].hp = 400;
    bf.units[tIdx].stored = 2000;
    const tFrag = [];
    const keptFrag = SearchCore.tacticalActions(ad, bf, ad.candidates(bf), tFrag);
    assert(tFrag.includes("guard_fragile"), `Side ${label} fragile Trumpy must trigger guard_fragile: ${JSON.stringify(tFrag)}`);
    assert(keptFrag.some(([sk]) => sk === "trumpy_evo_2"), `Side ${label} guard_fragile must retain self-heal trumpy_evo_2`);
  }
  // (d) prefer_heal parity on BOTH Side A (idx 1) and Side B (idx 4)
  for (const [ad, tIdx, foeIdx, label] of [[tacAdA, 1, 3, "A"], [tacAdB, 4, 0, "B"]]) {
    const bh = bTacInit.fork();
    bh.actor = tIdx;
    bh.units[tIdx].hp = Math.floor(ctxTac.unitsMeta[tIdx].maxHp * 0.55);
    bh.units[tIdx].stored = 2000;
    const mockRows = [
      { action: ["direct_attack", foeIdx], frontier_score: 0.60, terminal_mass: 0.0 },
      { action: ["trumpy_evo_2", tIdx], frontier_score: 0.59, terminal_mass: 0.0 },
    ];
    const reordered = SearchCore.preferHeal(ad, bh, mockRows);
    assert.strictEqual(reordered[0].action[0], "trumpy_evo_2", `Side ${label} preferHeal must promote trumpy_evo_2 within 0.025 margin`);
  }

  // Batch vs Replay bit-for-bit determinism + Expectimax beats Auto from BOTH Side A and Side B!
  const expAvsAuto = Engine.runBatch({
    format: "3v3", defenderBonus: false, speedTie: "random",
    sideA: { ai: "expectimax", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
    sideB: { ai: "auto", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
  }, zeesData, simData, elementsData, 16, 7000);
  assert(expAvsAuto.winRateA >= 0.75, `Side A Expectimax vs Auto expected >=75%, got ${(expAvsAuto.winRateA * 100).toFixed(1)}%`);

  const expBvsAuto = Engine.runBatch({
    format: "3v3", defenderBonus: false, speedTie: "random",
    sideA: { ai: "auto", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
    sideB: { ai: "expectimax", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
  }, zeesData, simData, elementsData, 16, 7000);
  assert(expBvsAuto.winRateB >= 0.75, `Side B Expectimax vs Auto expected >=75%, got ${(expBvsAuto.winRateB * 100).toFixed(1)}%`);

  // Verify full batch summary === single logged replay (winner, turns, rounds, teamStats, highlights, log)
  const sampleM = expBvsAuto.matches[0];
  const sampleRep = Engine.simulateMatch({
    format: "3v3", defenderBonus: false, speedTie: "random",
    sideA: { ai: "auto", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
    sideB: { ai: "expectimax", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
  }, zeesData, simData, elementsData, { seed: sampleM.seed, recordLog: true });
  assert.strictEqual(sampleRep.winner, sampleM.winner, "Expectimax batch vs replay winner mismatch");
  assert.strictEqual(sampleRep.turns, sampleM.turns, "Expectimax batch vs replay turns mismatch");
  assert.strictEqual(sampleRep.rounds, sampleM.rounds, "Expectimax batch vs replay rounds mismatch");
  assert.strictEqual(sampleRep.teamStats[0].alive, sampleM.aAlive, "Expectimax batch vs replay teamStats[0].alive mismatch");
  assert.strictEqual(sampleRep.teamStats[0].total, sampleM.aTotal, "Expectimax batch vs replay teamStats[0].total mismatch");
  assert.strictEqual(sampleRep.teamStats[0].hpPct, sampleM.aHpPct, "Expectimax batch vs replay teamStats[0].hpPct mismatch");
  assert.strictEqual(sampleRep.teamStats[1].alive, sampleM.bAlive, "Expectimax batch vs replay teamStats[1].alive mismatch");
  assert.strictEqual(sampleRep.teamStats[1].total, sampleM.bTotal, "Expectimax batch vs replay teamStats[1].total mismatch");
  assert.strictEqual(sampleRep.teamStats[1].hpPct, sampleM.bHpPct, "Expectimax batch vs replay teamStats[1].hpPct mismatch");
  assert.deepStrictEqual(sampleRep.highlights, sampleM.highlights, "Expectimax batch vs replay highlights mismatch");
  assert.strictEqual(sampleRep.log.filter((e) => e.kind === "turn").length, sampleM.turns, "Replay turn log count must match turns");

  // Mirror Expectimax vs Expectimax symmetry (20 matches -> balanced within [25%, 75%])
  const expMirror = Engine.runBatch({
    format: "3v3", defenderBonus: false, speedTie: "random",
    sideA: { ai: "expectimax", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
    sideB: { ai: "expectimax", ninaStart: "dmg", gear: pDungeon.sideA.gear, team: pDungeon.sideA.team },
  }, zeesData, simData, elementsData, 20, 7500);
  assert(expMirror.winRateA >= 0.25 && expMirror.winRateA <= 0.75,
    `Expectimax mirror bias: A=${(expMirror.winRateA * 100).toFixed(1)}% B=${(expMirror.winRateB * 100).toFixed(1)}%`);
  console.log(`  Gate 6c Side-A/Side-B Expectimax verified: A vs auto=${(expAvsAuto.winRateA * 100).toFixed(0)}%, B vs auto=${(expBvsAuto.winRateB * 100).toFixed(0)}%, mirror A=${(expMirror.winRateA * 100).toFixed(0)}%`);
}

// 13. Gate 8: Public hygiene, 10-float weight whitelist, byte-identical search core & versioned assets
{
  const wKeys = Object.keys(SearchCore.DEFAULT_WEIGHTS).sort();
  assert.deepStrictEqual(wKeys, [
    "alive", "capacity", "health", "initiative", "level",
    "pressure", "ready", "reserve", "shield", "tempo",
  ], "DEFAULT_WEIGHTS must contain ONLY the 10 whitelisted public keys");
  for (const k of wKeys) {
    assert(typeof SearchCore.DEFAULT_WEIGHTS[k] === "number" && Number.isFinite(SearchCore.DEFAULT_WEIGHTS[k]));
  }

  const forbidden = [
    ["room", "-0"].join(""),
    ["LOCAL", "APPDATA"].join(""),
    ["qq", ".com"].join(""),
    ["5991", "08838"].join(""),
    ["auth", "_dict"].join(""),
    ["tdk", "_token"].join(""),
    ["E:\\", "develop\\zeeverse"].join(""),
  ];
  const scanFiles = [
    path.join(ROOT, "assets", "battle-sim-search.js"),
    path.join(ROOT, "assets", "battle-sim-engine.js"),
    path.join(ROOT, "assets", "battle-sim-ai.js"),
    path.join(ROOT, "assets", "battle-sim-worker.js"),
    path.join(ROOT, "assets", "battle-sim-ui.js"),
    path.join(ROOT, "scripts", "test_battle_sim.cjs"),
    path.join(ROOT, "build_zeeverse_site.py"),
  ];
  for (const fp of scanFiles) {
    const txt = fs.readFileSync(fp, "utf-8");
    for (const needle of forbidden) {
      assert(!txt.includes(needle), `Public hygiene violation: found forbidden token "${needle}" in ${path.basename(fp)}`);
    }
  }

  const distDir = path.join(ROOT, "dist", "zeeverse-ama-site");
  const distSearch = path.join(distDir, "battle-sim-search.js");
  if (fs.existsSync(distSearch)) {
    const srcBuf = fs.readFileSync(path.join(ROOT, "assets", "battle-sim-search.js"));
    const distBuf = fs.readFileSync(distSearch);
    assert(srcBuf.equals(distBuf), "assets/battle-sim-search.js and dist/zeeverse-ama-site/battle-sim-search.js must be byte-identical");
    const simHtml = fs.readFileSync(path.join(distDir, "zh", "tools", "battle-simulator.html"), "utf-8");
    assert(/battle-sim-search\.js\?v=[0-9a-f]{12}/.test(simHtml), "Built HTML missing versioned battle-sim-search.js");
    assert(/battle-sim-engine\.js\?v=[0-9a-f]{12}/.test(simHtml), "Built HTML missing versioned battle-sim-engine.js");
    assert(/battle-sim-ai\.js\?v=[0-9a-f]{12}/.test(simHtml), "Built HTML missing versioned battle-sim-ai.js");
    assert(/battle-sim-ui\.js\?v=[0-9a-f]{12}/.test(simHtml), "Built HTML missing versioned battle-sim-ui.js");
    assert(/battle-sim-worker\.js\?v=[0-9a-f]{12}&search=[0-9a-f]{12}&engine=[0-9a-f]{12}&ai=[0-9a-f]{12}/.test(simHtml), "Built HTML missing versioned worker + dependency hashes");
  }
}

// 14. Gate 9: Moku (Molko) Fall Back (LeafPile) & Pile On verified mechanics
{
  assert.strictEqual(simData.skills.moku_evo_2.cd, 3, "moku_evo_2 CD must be 3");
  assert.strictEqual(simData.skills.moku_evo_2.data.leafHide.aoePower, 70, "moku_evo_2 rise power must be 70");
  assert.strictEqual(simData.skills.moku_evo_2.data.leafHide.canCrit, true, "moku_evo_2 rise must allow crits");

  const nakedGear = presetsById.naked.slots;
  const mokuCfg = {
    format: "3v3",
    defenderBonus: false,
    sideA: { ai: "auto", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "moku", level: 51, traits: [{ stat: "crt", level: 20 }, { stat: "crt", level: 20 }] },
    ] },
    sideB: { ai: "auto", ninaStart: "dmg", gear: nakedGear, team: [
      { id: "taka", level: 51, traits: [] },
      { id: "gongo", level: 51, traits: [] },
      { id: "drax", level: 51, traits: [] },
    ] },
  };
  let leafAmbushTurns = 0;
  let leafAmbushHits = 0;
  let leafAmbushCrits = 0;
  let leafHideBlocked = 0;
  for (let seed = 9001; seed < 9061; seed++) {
    const rep = Engine.simulateMatch(mokuCfg, zeesData, simData, elementsData, { seed, recordLog: true });
    for (let s = 1; s < rep.log.length; s++) {
      const entry = rep.log[s];
      const before = rep.log[s - 1].snapshot;
      const mokuBefore = before[0];
      const hasLeafHideBefore = (mokuBefore.tags || []).some((t) => t.kind === "leaf_hide");
      if (entry.actor === 0 && hasLeafHideBefore) {
        // Rise turn MUST replace Moku's normal action (skill === "pass", fires leaf_ambush, never casts another skill)
        assert.strictEqual(entry.skill, "pass", `Moku rise turn must replace normal action (seed ${seed} step ${s}, got ${entry.skill})`);
        const ambushEv = (entry.events || []).find((e) => e.type === "leaf_ambush");
        assert(ambushEv, `Moku rise turn missing leaf_ambush event (seed ${seed} step ${s})`);
        leafAmbushTurns += 1;
        for (const e of entry.events || []) {
          if (e.type === "hit" && e.attacker === 0) {
            leafAmbushHits += 1;
            if (e.crit) leafAmbushCrits += 1;
          }
        }
      }
      if (entry.actor !== 0 && hasLeafHideBefore) {
        // While hidden in LeafPile, Moku must take 0 damage from enemy attacks
        for (const e of entry.events || []) {
          if (e.type === "avoided" && e.target === 0 && e.reason === "protected") {
            leafHideBlocked += 1;
          }
          if (e.type === "hit" && e.target === 0) {
            assert.fail(`Moku took hit while in leaf_hide (seed ${seed} step ${s})`);
          }
        }
      }
    }
  }
  assert(leafAmbushTurns >= 10, `Expected >=10 Moku rise turns, got ${leafAmbushTurns}`);
  assert(leafAmbushCrits >= 3, `Expected Moku Fall Back rise AoE to crit (got ${leafAmbushCrits}/${leafAmbushHits})`);
  assert(leafHideBlocked >= 10, `Expected >=10 blocked hits during leaf_hide, got ${leafHideBlocked}`);
  console.log(`  Gate 9 Moku Fall Back verified: ${leafAmbushTurns} rises (all replaced normal turn), ${leafAmbushCrits}/${leafAmbushHits} crits, ${leafHideBlocked} blocked hits`);
}

// 15. Gate 10: previewExpectedHit() single-source crit + dodge + pierce + execute parity
{
  const nakedGear = Engine.evalEquipment(presetsById.naked.slots, ["Fire", "Neutral", "Water"], simData);
  const noDodgeGear = Engine.evalEquipment(presetsById.soul_shield.slots, ["Fire", "Neutral", "Water"], simData);
  const foxblossomGear = Engine.evalEquipment({
    mask: "100220061", shirt: "100740002", pants: "100740003", weapon: "100220042", offhand: "100620000", ring: "", necklace: "",
  }, ["Fire", "Neutral", "Water"], simData);
  assert.strictEqual(foxblossomGear.flags.abilityDodge, 0.1, "Foxblossom set must grant 10% abilityDodge");
  assert.strictEqual(noDodgeGear.flags.noDodge, true, "Soul Shield preset must enable noDodge");

  // Synthetic symmetric A=B=1000, atk CRT=20%, def CRT=15% -> exact 950 / 1900 / EV 969 (noDodge -> 1140)
  const synAtk = {
    final: { crt: 0.2 },
    elemOpeningPct: 0, ninaOpenDmg: 0, ninaOpenDef: 0,
    pools: { dmgBaseFlat: 1000, dmgStaticPct: 0, defBaseFlat: 1000, defStaticPct: 0 },
  };
  const synDef = {
    final: { crt: 0.15 },
    elemOpeningPct: 0, ninaOpenDmg: 0, ninaOpenDef: 0,
    pools: { dmgBaseFlat: 1000, dmgStaticPct: 0, defBaseFlat: 1000, defStaticPct: 0 },
  };
  const basicDodge = Engine.previewExpectedHit(synAtk, synDef, {
    skillId: "direct_attack", power: 95, isBasic: true,
    attackerElement: "neutral", defenderElement: "neutral",
    attackerFlags: nakedGear.flags, defenderFlags: nakedGear.flags,
  }, simData, elementsData);
  assert.strictEqual(basicDodge.normal, 950);
  assert.strictEqual(basicDodge.critical, 1900);
  assert(Math.abs(basicDodge.expectedPerTurn - 969) < 1e-6, `Expected 969, got ${basicDodge.expectedPerTurn}`);
  assert.strictEqual(basicDodge.dodgeReason, "basic_crt");

  const basicNoDodge = Engine.previewExpectedHit(synAtk, synDef, {
    skillId: "direct_attack", power: 95, isBasic: true,
    attackerElement: "neutral", defenderElement: "neutral",
    attackerFlags: noDodgeGear.flags, defenderFlags: nakedGear.flags,
  }, simData, elementsData);
  assert.strictEqual(basicNoDodge.dodgeRate, 0);
  assert(Math.abs(basicNoDodge.expectedPerTurn - 1140) < 1e-6, `Expected 1140 with NoDodge, got ${basicNoDodge.expectedPerTurn}`);

  // Active skill: no crit, Foxblossom 10% ability dodge
  const skillVsFox = Engine.previewExpectedHit(synAtk, synDef, {
    skillId: "matoka_action0", power: 110, isBasic: false, canCrit: false,
    attackerElement: "neutral", defenderElement: "neutral",
    attackerFlags: nakedGear.flags, defenderFlags: foxblossomGear.flags,
  }, simData, elementsData);
  assert.strictEqual(skillVsFox.canCrit, false);
  assert.strictEqual(skillVsFox.normal, 1100);
  assert.strictEqual(skillVsFox.critical, 1100);
  assert.strictEqual(skillVsFox.dodgeRate, 0.1);
  assert(Math.abs(skillVsFox.expectedPerTurn - 990) < 1e-6, `Expected 990 vs Foxblossom, got ${skillVsFox.expectedPerTurn}`);

  // Blind overrides NoDodge to 50% miss
  const blindHit = Engine.previewExpectedHit(synAtk, synDef, {
    skillId: "direct_attack", power: 95, isBasic: true, blind: true,
    attackerElement: "neutral", defenderElement: "neutral",
    attackerFlags: noDodgeGear.flags, defenderFlags: nakedGear.flags,
  }, simData, elementsData);
  assert.strictEqual(blindHit.dodgeRate, 0.5);
  assert.strictEqual(blindHit.dodgeReason, "blind");
  assert(Math.abs(blindHit.expectedPerTurn - 570) < 1e-6, `Expected 570 when blinded, got ${blindHit.expectedPerTurn}`);

  console.log(`  Gate 10 previewExpectedHit verified: A=B=1000 basic EV=${basicDodge.expectedPerTurn} (NoDodge=${basicNoDodge.expectedPerTurn}), Foxblossom skill EV=${skillVsFox.expectedPerTurn}, Blind EV=${blindHit.expectedPerTurn}`);
}

// 16. Gate 11: Solo World Boss (Mulcher) exact live-calibrated hit parity, 1-5 Zee relay, cadence & loadout ordering
{
  const wb = simData.world_boss;
  assert.strictEqual(wb.hp, 120000);
  assert.strictEqual(wb.atk, 850);
  assert.strictEqual(wb.def, 300);
  assert.strictEqual(wb.moves.fall_season.power, 50);
  assert.strictEqual(wb.moves.flatten.power, 300);

  // Exact 0-HP parity against 7 independent live neutral World Boss hits (Lv.73/91/99)
  assert.strictEqual(Engine.calcPowerDamage(1061.3, wb.def, 95, "neutral", simData.element_factors).normal, 1573, "Taka L91 -> Mulcher exact 1573");
  assert.strictEqual(Engine.calcPowerDamage(2322.2, wb.def, 95, "neutral", simData.element_factors).normal, 3908, "Taka L99 -> Mulcher exact 3908");
  assert.strictEqual(Engine.calcPowerDamage(wb.atk, 582.8, 50, "neutral", simData.element_factors).normal, 505, "Mulcher Fall Season -> B=582.8 exact 505");
  assert.strictEqual(Engine.calcPowerDamage(wb.atk, 761.5, 50, "neutral", simData.element_factors).normal, 449, "Mulcher Fall Season -> B=761.5 exact 449");
  assert.strictEqual(Engine.calcPowerDamage(wb.atk, 851.4, 50, "neutral", simData.element_factors).normal, 425, "Mulcher Fall Season -> B=851.4 exact 425");
  assert.strictEqual(Engine.calcPowerDamage(wb.atk, 761.5, 300, "neutral", simData.element_factors).normal, 2691, "Mulcher Flatten -> B=761.5 exact 2691");
  assert.strictEqual(Engine.calcPowerDamage(wb.atk, 851.4, 300, "neutral", simData.element_factors).normal, 2548, "Mulcher Flatten -> B=851.4 exact 2548");

  // Verify 1..5 team sizes, deterministic round % 3 cadence, 0 boss crits, and endgame > compare ordering
  const pEnd = wb.presets.find((p) => p.id === "wb_pacha_endgame");
  const pCmp = wb.presets.find((p) => p.id === "wb_fox_nina");
  const pOne = wb.presets.find((p) => p.id === "wb_solo_1");
  for (const [sz, p] of [[1, pOne], [3, wb.presets.find((x) => x.id === "wb_budget_3")], [5, pEnd]]) {
    const rep = Engine.simulateWorldBossMatch({
      format: "world_boss", tamingPct: p.taming_pct, wbSwapPolicy: p.swap_policy,
      sideA: { ai: p.ai, ninaStart: p.nina_start, gear: p.gear, team: p.team },
    }, zeesData, simData, elementsData, { seed: 2026, recordLog: true });
    assert.strictEqual(rep.teamSize, sz, `Expected teamSize ${sz}`);
    assert(rep.log.length > 1, "World Boss replay must record turns");
    for (const entry of rep.log) {
      if (entry.kind !== "turn") continue;
      if (entry.bossMove) {
        const expectedMove = entry.round % 3 === 0 ? "flatten" : "fall_season";
        assert.strictEqual(entry.bossMove, expectedMove, `Cadence violation at R${entry.round}`);
      }
      for (const ev of entry.events || []) {
        if (ev.type === "hit" && ev.attacker === sz) {
          assert.strictEqual(ev.crit, false, "Mulcher must never crit");
        }
      }
    }
  }

  const bEnd = Engine.runWorldBossBatch({
    format: "world_boss", tamingPct: pEnd.taming_pct, wbSwapPolicy: pEnd.swap_policy,
    sideA: { ai: pEnd.ai, ninaStart: pEnd.nina_start, gear: pEnd.gear, team: pEnd.team },
  }, zeesData, simData, elementsData, 50, 3000);
  const bCmp = Engine.runWorldBossBatch({
    format: "world_boss", tamingPct: pCmp.taming_pct, wbSwapPolicy: pCmp.swap_policy,
    sideA: { ai: pCmp.ai, ninaStart: pCmp.nina_start, gear: pCmp.gear, team: pCmp.team },
  }, zeesData, simData, elementsData, 50, 3000);
  assert(bEnd.clearRate >= 0.95, `Endgame Pacha+Mace+SoulShield should clear >=95%, got ${(bEnd.clearRate * 100).toFixed(1)}%`);
  assert(bEnd.avgDpsPerRound > bCmp.avgDpsPerRound, `Endgame DPS (${bEnd.avgDpsPerRound}) must beat Fox+Nina (${bCmp.avgDpsPerRound})`);
  console.log(`  Gate 11 World Boss Mulcher verified: 7/7 live hits exact 0-HP error | Endgame clear=${(bEnd.clearRate * 100).toFixed(0)}% (${bEnd.avgClearRounds.toFixed(1)}R, ${bEnd.avgDpsPerRound}/R) vs Fox+Nina (${(bCmp.clearRate * 100).toFixed(0)}%, ${bCmp.avgDpsPerRound}/R)`);
}

console.log(`ALL BATTLE SIMULATOR REGRESSION TESTS PASSED!`);
console.log(`  Verified ${totalSteps} logged turns & ${totalKOs} victim-matched KOs across 250 full matches (0 P0-1/P0-2/P0-4/P0-5 violations)`);
console.log(`  Production Engine Heist Lv.99 refs: ${heistPassed}/${heistCases.length} within ±1 | Karu->Sacred Inaji Devour=${karuDevour}`);
console.log(`  Tactical AI verified (fair random ties): vs auto=${(tacMirrorAuto.winRateA * 100).toFixed(0)}%, vs focus dungeon=${(tacDungeonFocus.winRateA * 100).toFixed(0)}% / mid=${(tacMidFocus.winRateA * 100).toFixed(0)}% / umbra=${(tacUmbraFocus.winRateA * 100).toFixed(0)}% | 100x tactical=${msTac100.toFixed(1)} ms`);
console.log(`  Runtime box_explode verified: ${boxLv51.observed} Lv.51 (${boxLv51.exactChecks} exact=199) + ${boxLv99.observed} Lv.99 (${boxLv99.exactChecks} exact=600) | 300x 3v3=${ms300.toFixed(1)} ms`);

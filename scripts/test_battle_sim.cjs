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

// All 9 parametrized cases from E:\develop\zeeverse\tests\test_heist_damage.py:32-34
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

const buildPresets = simData.match_presets.filter((mp) => mp.id.startsWith("build_"));
assert.strictEqual(buildPresets.length, 9, `Expected 9 build_* presets, got ${buildPresets.length}`);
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

console.log(`ALL BATTLE SIMULATOR REGRESSION TESTS PASSED!`);
console.log(`  Verified ${totalSteps} logged turns & ${totalKOs} victim-matched KOs across 250 full matches (0 P0-1/P0-2/P0-4/P0-5 violations)`);
console.log(`  Production Engine Heist Lv.99 refs: ${heistPassed}/${heistCases.length} within ±1 | Karu->Sacred Inaji Devour=${karuDevour}`);
console.log(`  Tactical AI verified (fair random ties): vs auto=${(tacMirrorAuto.winRateA * 100).toFixed(0)}%, vs focus dungeon=${(tacDungeonFocus.winRateA * 100).toFixed(0)}% / mid=${(tacMidFocus.winRateA * 100).toFixed(0)}% / umbra=${(tacUmbraFocus.winRateA * 100).toFixed(0)}% | 100x tactical=${msTac100.toFixed(1)} ms`);
console.log(`  Runtime box_explode verified: ${boxLv51.observed} Lv.51 (${boxLv51.exactChecks} exact=199) + ${boxLv99.observed} Lv.99 (${boxLv99.exactChecks} exact=600) | 300x 3v3=${ms300.toFixed(1)} ms`);

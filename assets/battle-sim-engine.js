/* Zeeverse 3v3 / 5v5 Battle Simulation Engine (browser + Node.js UMD, zero dependencies).
 * Implements v1.21.2 live combat rules, 20-level stat curve, Lv.0-20 Trait Power-Ups,
 * 7-slot team equipment & set passives, deterministic seeded replay logging, and
 * explicit-state single-source-of-truth stepping shared with bounded Expectimax search.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ZeeBattleEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_ACTIONS = 260;
  const STACKABLE_TAGS = new Set(["hot", "burn", "leech", "attack", "bomb"]);
  const WEB_DISTRIBUTION_CAP = 16;
  const WEB_SAMPLED_DRAWS = 6;
  const WEB_MAX_TRANSITIONS = 2500;
  const WEB_EXPECTIMAX_NODES = 16;
  const WEB_EXPECTIMAX_MAX_STEPS = 18;

  /* ---------- Deterministic Seeded PRNG (sfc32) ---------- */
  function createRng(seedInput) {
    let s = Number(seedInput);
    if (!Number.isFinite(s)) {
      const str = String(seedInput || "zeeverse");
      s = 2166136261;
      for (let i = 0; i < str.length; i++) {
        s ^= str.charCodeAt(i);
        s = Math.imul(s, 16777619);
      }
    }
    let a = ((s ^ 0x6d2b79f5) >>> 0) || 1;
    let b = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) >>> 0) || 2;
    let c = (Math.imul(b ^ 0xc2b2ae35, 0x27d4eb2d) >>> 0) || 3;
    let d = ((s + 0x9e3779b9) >>> 0) || 4;
    function next() {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    }
    for (let i = 0; i < 12; i++) next();
    const rng = {
      random: next,
      chance(p) {
        return p > 0 && (p >= 1 || next() < p);
      },
      bernoulli(p) {
        return p > 0 && (p >= 1 || next() < p);
      },
      choice(arr) {
        return arr[Math.floor(next() * arr.length)];
      },
      weighted(items, weights) {
        let total = 0;
        for (let i = 0; i < weights.length; i++) total += weights[i];
        let r = next() * total;
        for (let i = 0; i < items.length; i++) {
          r -= weights[i];
          if (r <= 0) return items[i];
        }
        return items[items.length - 1];
      },
      choices(items, weights) {
        return [this.weighted(items, weights)];
      },
    };
    return rng;
  }

  /* ---------- Exact Vitality Stat Curve (level_panel + Lv.99 scaling) ---------- */
  function roundHalfEven(x) {
    const f = Math.floor(x);
    const d = x - f;
    if (Math.abs(d - 0.5) < 1e-12) return f % 2 === 0 ? f : f + 1;
    return Math.round(x);
  }

  function vitality(points) {
    let inc = 0;
    const knots = [34, 54, 74, 94];
    for (let i = 0; i < knots.length; i++) {
      if (points > knots[i]) inc += points - knots[i];
    }
    return 20 * points + 10 * inc;
  }

  function scaleCoreStat(v1, v51, level, unit) {
    if (v1 == null && v51 == null) return null;
    if (level <= 1) return v1 != null ? Math.round(v1) : null;
    if (v1 == null) return v51 != null ? Math.round(v51) : null;
    const scale = Math.round(1 / unit);
    const pts = roundHalfEven((v1 * scale) / 20);
    const evo = level >= 51 ? 1.1 : 1.0;
    const raw = (vitality(pts + level - 1) * evo) / scale;
    if (level === 99 && scale === 6 && pts >= 14 && pts <= 28) {
      return Math.ceil(raw - 1e-9);
    }
    return Math.floor(raw + 0.50000001);
  }

  function getBaseStats(zee, kitInfo, rawLevel) {
    const lv = Math.max(1, Math.min(99, Math.round(Number(rawLevel) || 1)));
    const a = Object.assign({}, zee.lv1 || {});
    const b = Object.assign({}, zee.lv51 || {});
    let estimated = false;
    if (kitInfo && kitInfo.est_lv1) {
      if (a.dmg == null) { a.dmg = kitInfo.est_lv1.dmg; estimated = true; }
      if (a.def == null) { a.def = kitInfo.est_lv1.def; estimated = true; }
      if (a.crit == null) { a.crit = kitInfo.est_lv1.crt; estimated = true; }
      if (a.spd == null) { a.spd = kitInfo.est_lv1.spd; estimated = true; }
    }
    return {
      level: lv,
      stage: lv >= 51 ? "evo2" : "evo1",
      estimated,
      hp: scaleCoreStat(a.hp, b.hp, lv, 1) || 300,
      dmg: scaleCoreStat(a.dmg, b.dmg, lv, 1 / 6) || 50,
      def: scaleCoreStat(a.def, b.def, lv, 1 / 6) || 47,
      crt: lv >= 51 ? (b.crit != null ? b.crit : (a.crit != null ? a.crit : 0.15))
                    : (a.crit != null ? a.crit : (b.crit != null ? b.crit : 0.15)),
      spd: lv >= 51 ? (b.spd != null ? b.spd : (a.spd != null ? a.spd : 200))
                    : (a.spd != null ? a.spd : (b.spd != null ? b.spd : 200)),
    };
  }

  function evalTraitPowerUps(traits, curve) {
    const out = { hpPct: 0, dmgPct: 0, defPct: 0, crtPct: 0, spdFlat: 0 };
    if (!Array.isArray(traits) || !curve) return out;
    const maxLv = curve.max_level || 20;
    for (let i = 0; i < Math.min(4, traits.length); i++) {
      const t = traits[i];
      if (!t || !t.stat || t.stat === "none") continue;
      const lv = Math.max(0, Math.min(maxLv, Math.round(Number(t.level) || 0)));
      if (lv <= 0) continue;
      if (t.stat === "hp") out.hpPct += curve.pct[lv] || 0;
      else if (t.stat === "dmg") out.dmgPct += curve.pct[lv] || 0;
      else if (t.stat === "def") out.defPct += curve.pct[lv] || 0;
      else if (t.stat === "crt") out.crtPct += curve.crt[lv] || 0;
      else if (t.stat === "spd") out.spdFlat += curve.spd[lv] || 0;
    }
    return out;
  }

  function normElement(elName) {
    return String(elName || "neutral").trim().toLowerCase().replace(/\s+/g, "_");
  }

  /* ---------- 7-Slot Equipment & Set Evaluation ---------- */
  function evalEquipment(slots, teamElements, simData) {
    const eqById = {};
    for (let i = 0; i < simData.equipment.length; i++) {
      eqById[simData.equipment[i].id] = simData.equipment[i];
    }
    const flat = { hp: 0, dmg: 0, def: 0, crt: 0, spd: 0 };
    const pct = { hp: 0, dmg: 0, def: 0, crt: 0, spd: 0 };
    const wornItems = [];
    const passives = [];
    const familySlots = {};

    const slotOrder = ["mask", "shirt", "pants", "weapon", "offhand", "ring", "necklace"];
    for (let s = 0; s < slotOrder.length; s++) {
      const slot = slotOrder[s];
      const iid = slots && slots[slot];
      if (!iid || !eqById[iid]) continue;
      const item = eqById[iid];
      wornItems.push(item);
      for (let j = 0; j < item.stats.length; j++) {
        const [stat, kind, val] = item.stats[j];
        if (kind === "flat") flat[stat] = (flat[stat] || 0) + val;
        else pct[stat] = (pct[stat] || 0) + val;
      }
      for (let j = 0; j < item.passives.length; j++) {
        passives.push(Object.assign({ itemId: item.id }, item.passives[j]));
      }
      if (item.family) {
        if (!familySlots[item.family]) familySlots[item.family] = {};
        familySlots[item.family][slot] = true;
      }
    }

    const activeSets = [];
    const setWarnings = [];
    const normElems = (teamElements || []).map(normElement);
    const uniqueElems = new Set(normElems).size === normElems.length;

    for (let i = 0; i < simData.sets.length; i++) {
      const setRule = simData.sets[i];
      const fSlots = familySlots[setRule.family];
      if (!fSlots) continue;
      let ok = true;
      for (let r = 0; r < setRule.required_slots.length; r++) {
        if (!fSlots[setRule.required_slots[r]]) { ok = false; break; }
      }
      if (!ok) continue;
      if (setRule.effect.key === "unique_elements_dmg") {
        if (uniqueElems && normElems.length > 0) {
          activeSets.push(setRule);
          passives.push(Object.assign({ fromSet: setRule.family }, setRule.effect));
        } else {
          setWarnings.push({
            family: setRule.family,
            zh: "鸟人套未激活：当前阵容存在重复属性（需全队无重复属性才加 +10% 攻）",
            en: "Bird Person inactive: duplicate elements in lineup (requires all unique elements for +10% ATK)",
          });
        }
      } else {
        activeSets.push(setRule);
        passives.push(Object.assign({ fromSet: setRule.family }, setRule.effect));
      }
    }

    const flags = {
      lifesteal: 0,
      maxHitCap: 0,
      shatter: null,
      moreHeal: 0,
      overflowShield: 0,
      moreShield: 0,
      roundCdReset: 0,
      lowHpExecute: null,
      basicPierce: 0,
      spiritBounce: null,
      noDodge: false,
      switchStats: null,
      hpEqualize: false,
      roundGrowth: [],
      lethalSave: 0,
      elemHpDmg: null,
      missingHpLifesteal: null,
      abilityDodge: 0,
      maxStackPulse: 0,
      uniqueElemsDmg: 0,
    };

    for (let i = 0; i < passives.length; i++) {
      const p = passives[i];
      switch (p.key) {
        case "lifesteal": flags.lifesteal += p.value; break;
        case "max_hit_cap": flags.maxHitCap = p.value; break;
        case "shield_shatter": flags.shatter = { teamDmgBonus: p.team_dmg_bonus, burstRatio: p.burst_ratio, maxStacks: p.max_stacks }; break;
        case "more_heal": flags.moreHeal += p.value; flags.overflowShield = Math.max(flags.overflowShield, p.overflow_shield || 0); break;
        case "more_shield": flags.moreShield += p.value; break;
        case "round_cd_reset": flags.roundCdReset = Math.max(flags.roundCdReset, p.chance); break;
        case "low_hp_execute": flags.lowHpExecute = { hpPct: p.hp_pct, dmgBonus: p.dmg_bonus }; break;
        case "basic_pierce": flags.basicPierce = Math.max(flags.basicPierce, p.value); break;
        case "spirit_bounce": flags.spiritBounce = { chance: p.chance, primaryScale: p.primary_scale, secondaryScale: p.secondary_scale }; break;
        case "no_dodge": flags.noDodge = true; break;
        case "switch_stats": flags.switchStats = { dmgPct: p.dmg_pct, defPct: p.def_pct }; break;
        case "hp_equalize": flags.hpEqualize = true; break;
        case "round_atk": flags.roundGrowth.push({ kind: "dmg", value: p.value, maxRounds: p.max_rounds }); break;
        case "round_def": flags.roundGrowth.push({ kind: "def", value: p.value, maxRounds: p.max_rounds }); break;
        case "round_spd": flags.roundGrowth.push({ kind: "spd", value: p.value, maxRounds: p.max_rounds }); break;
        case "lethal_save": flags.lethalSave = Math.max(flags.lethalSave, p.heal); break;
        case "element_hp_dmg": flags.elemHpDmg = { element: p.element, hpNeeded: p.hp_needed, dmgBonus: p.dmg_bonus }; break;
        case "missing_hp_lifesteal": flags.missingHpLifesteal = { step: p.step, ratePerStep: p.rate_per_step }; break;
        case "ability_dodge": flags.abilityDodge = Math.max(flags.abilityDodge, p.chance); break;
        case "max_stack_pulse": flags.maxStackPulse = Math.max(flags.maxStackPulse, p.power); break;
        case "unique_elements_dmg": flags.uniqueElemsDmg += p.dmg_bonus; break;
      }
    }

    return { flat, pct, wornItems, passives, activeSets, setWarnings, flags };
  }

  /* ---------- Live Equipped Panel Calculation (UI + Engine Single Source) ---------- */
  function computeUnitPanel(zee, kitInfo, level, traits, gearEval, opts) {
    const o = opts || {};
    const defenderPct = o.defenderBonus ? (o.defenderBonusPct != null ? o.defenderBonusPct : 0.2) : 0;
    const tamingPct = Math.max(0, Number(o.tamingPct) || 0);
    const ninaStart = o.ninaStart || "dmg";
    const base = getBaseStats(zee, kitInfo, level);
    const tr = evalTraitPowerUps(traits, o.traitCurve);
    const gf = gearEval.flat;
    const gp = gearEval.pct;
    const fl = gearEval.flags;
    const elem = normElement(zee.element);

    const elemBonusActive = Boolean(fl.elemHpDmg && fl.elemHpDmg.element === elem);
    const birdPct = fl.uniqueElemsDmg || 0;
    const elemOpeningPct = elemBonusActive ? fl.elemHpDmg.dmgBonus : 0;
    const ninaOpenDmg = fl.switchStats && ninaStart === "dmg" ? fl.switchStats.dmgPct : 0;
    const ninaOpenDef = fl.switchStats && ninaStart === "def" ? fl.switchStats.defPct : 0;

    const hpMult = Math.max(0.05, 1 + tr.hpPct + gp.hp + defenderPct + tamingPct);
    const dmgBaseMult = Math.max(0.05, 1 + tr.dmgPct + gp.dmg + defenderPct + tamingPct + birdPct);
    const dmgOpenMult = Math.max(0.05, 1 + tr.dmgPct + gp.dmg + defenderPct + tamingPct + birdPct + elemOpeningPct + ninaOpenDmg);
    const defBaseMult = Math.max(0.05, 1 + tr.defPct + gp.def + defenderPct + tamingPct);
    const defOpenMult = Math.max(0.05, 1 + tr.defPct + gp.def + defenderPct + tamingPct + ninaOpenDef);
    const spdMult = Math.max(0.05, 1 + gp.spd + defenderPct);

    const finalHp = Math.max(1, Math.round((base.hp + gf.hp) * hpMult));
    const finalDmg = Math.max(1, Math.round((base.dmg + gf.dmg) * dmgBaseMult));
    const openingDmg = Math.max(1, Math.round((base.dmg + gf.dmg) * dmgOpenMult));
    const finalDef = Math.max(1, Math.round((base.def + gf.def) * defBaseMult));
    const openingDef = Math.max(1, Math.round((base.def + gf.def) * defOpenMult));
    const finalCrt = Math.max(0, Math.min(1, (base.crt + gf.crt) * (1 + tr.crtPct) * Math.max(0.05, 1 + gp.crt + defenderPct)));
    const finalSpd = Math.round(((base.spd + tr.spdFlat + gf.spd) * spdMult) * 10) / 10;

    let executeDmg = null;
    if (fl.lowHpExecute) {
      const execMult = Math.max(0.05, 1 + tr.dmgPct + gp.dmg + defenderPct + tamingPct + birdPct + elemOpeningPct + ninaOpenDmg + fl.lowHpExecute.dmgBonus);
      executeDmg = Math.max(1, Math.round((base.dmg + gf.dmg) * execMult));
    }

    return {
      base,
      traits: tr,
      gearFlat: gf,
      gearPct: gp,
      defenderPct,
      tamingPct,
      birdPct,
      elemBonusActive,
      elemOpeningPct,
      ninaOpenDmg,
      ninaOpenDef,
      final: {
        hp: finalHp,
        dmg: finalDmg,
        openingDmg,
        def: finalDef,
        openingDef,
        crt: finalCrt,
        spd: finalSpd,
        executeDmg,
      },
      pools: {
        dmgBaseFlat: base.dmg + gf.dmg,
        dmgStaticPct: tr.dmgPct + gp.dmg + defenderPct + tamingPct + birdPct,
        defBaseFlat: base.def + gf.def,
        defStaticPct: tr.defPct + gp.def + defenderPct + tamingPct,
        spdBaseFlat: base.spd + tr.spdFlat + gf.spd,
        spdStaticMult: spdMult,
      },
    };
  }

  /* ---------- Element Matchup Resolver ---------- */
  function buildElementTable(elementsData) {
    const strong = (elementsData && elementsData.strong_against) || {
      fire: ["grass"], grass: ["water"], water: ["fire"],
      dark_matter: ["astral", "fire"], astral: ["grass", "radiant"],
      radiant: ["dark_matter", "water"], neutral: [],
    };
    const map = {};
    const keys = Object.keys(strong);
    for (let i = 0; i < keys.length; i++) {
      const a = keys[i];
      for (let j = 0; j < keys.length; j++) {
        const b = keys[j];
        if ((strong[a] || []).indexOf(b) >= 0) map[a + "/" + b] = "strong";
        else if ((strong[b] || []).indexOf(a) >= 0) map[a + "/" + b] = "weak";
        else map[a + "/" + b] = "neutral";
      }
    }
    return map;
  }

  /* ---------- Shared Power-Hit Damage Formula (Engine + Preview Single Source) ---------- */
  function calcPowerDamage(A, B, power, match, elemFactors) {
    const factor = (elemFactors && elemFactors[match]) || 1.0;
    const raw = (power / 50) * (A * A) / Math.max(1, A + B) * factor;
    const normal = Math.ceil(raw);
    return { raw, normal, critical: 2 * normal, match, factor };
  }

  function previewHit(attackerPanel, defenderPanel, opts, simData, elementsData) {
    const o = opts || {};
    const power = o.power != null ? o.power : 95;
    const atkDelta = (o.atkDelta || 0) + (o.lowTarget && o.lowHpBonus ? o.lowHpBonus : 0);
    const defDelta = o.defDelta || 0;
    const pierce = o.pierce || 0;
    const atkMult = Math.max(0.05, 1 + attackerPanel.pools.dmgStaticPct + atkDelta);
    const defMult = Math.max(0.05, 1 + defenderPanel.pools.defStaticPct + defDelta);
    const A = attackerPanel.pools.dmgBaseFlat * atkMult;
    const B = defenderPanel.pools.defBaseFlat * defMult * (1 - pierce);
    const elemTable = buildElementTable(elementsData);
    const aElem = normElement(o.attackerElement || "neutral");
    const dElem = normElement(o.defenderElement || "neutral");
    const match = elemTable[aElem + "/" + dElem] || "neutral";
    const elemFactors = (simData && simData.element_factors) || { strong: 1.1435, neutral: 1.0, weak: 0.8819 };
    const hit = calcPowerDamage(A, B, power, match, elemFactors);
    return Object.assign(hit, {
      A,
      B,
      atkBaseFlat: attackerPanel.pools.dmgBaseFlat,
      defBaseFlat: defenderPanel.pools.defBaseFlat,
      atkMult,
      defMult,
      pierce,
      power,
    });
  }

  function previewExpectedHit(attackerPanel, defenderPanel, opts, simData, elementsData) {
    const o = opts || {};
    const isBasic = o.isBasic !== undefined ? Boolean(o.isBasic) : (o.power == null || o.skillId === "direct_attack");
    const canCrit = Boolean(isBasic || o.canCrit);
    const attackerFlags = o.attackerFlags || {};
    const defenderFlags = o.defenderFlags || {};
    const pierce = o.pierce != null ? o.pierce : (isBasic ? (attackerFlags.basicPierce || 0) : 0);
    const lowHpBonus = o.lowHpBonus != null
      ? o.lowHpBonus
      : (attackerFlags.lowHpExecute ? attackerFlags.lowHpExecute.dmgBonus : 0);
    const openingAtkDelta = (o.includeOpening !== false ? ((attackerPanel.elemOpeningPct || 0) + (attackerPanel.ninaOpenDmg || 0)) : 0);
    const openingDefDelta = (o.includeOpening !== false ? (defenderPanel.ninaOpenDef || 0) : 0);
    const hit = previewHit(attackerPanel, defenderPanel, {
      power: o.power != null ? o.power : 95,
      atkDelta: openingAtkDelta + (o.atkDelta || 0),
      defDelta: openingDefDelta + (o.defDelta || 0),
      lowTarget: Boolean(o.lowTarget),
      lowHpBonus,
      pierce,
      attackerElement: o.attackerElement || "neutral",
      defenderElement: o.defenderElement || "neutral",
    }, simData, elementsData);

    const critRate = canCrit ? Math.max(0, Math.min(1, attackerPanel.final.crt || 0)) : 0;
    const blind = Boolean(o.blind);
    const noDodge = Boolean(attackerFlags.noDodge);
    let dodgeRate = 0;
    let dodgeReason = "skill_sure";
    if (blind) {
      dodgeRate = 0.5;
      dodgeReason = "blind";
    } else if (noDodge) {
      dodgeRate = 0;
      dodgeReason = "no_dodge";
    } else if (isBasic) {
      dodgeRate = Math.max(0, Math.min(1, defenderPanel.final.crt || 0));
      dodgeReason = "basic_crt";
    } else {
      dodgeRate = Math.max(0, Math.min(1, defenderFlags.abilityDodge || 0));
      dodgeReason = dodgeRate > 0 ? "ability_dodge" : "skill_sure";
    }
    const hitRate = Math.max(0, 1 - dodgeRate);
    const expectedOnHit = hit.normal * (1 + critRate);
    const expectedPerTurn = expectedOnHit * hitRate;
    const rawExpectedPerTurn = hit.raw * (1 + critRate) * hitRate;

    return Object.assign(hit, {
      isBasic,
      canCrit,
      critical: canCrit ? hit.critical : hit.normal,
      critRate,
      dodgeRate,
      dodgeReason,
      hitRate,
      expectedOnHit,
      expectedPerTurn,
      rawExpectedPerTurn,
      lowHpApplied: Boolean(o.lowTarget && lowHpBonus > 0),
      lowHpBonusApplied: (o.lowTarget && lowHpBonus > 0) ? lowHpBonus : 0,
    });
  }

  /* ---------- Explicit Fork-Safe Combat State (Single Source of Truth) ---------- */
  function tagKind(key) {
    const idx = key.indexOf("\0");
    return idx >= 0 ? key.slice(0, idx) : key;
  }

  class SimUnit {
    constructor(maxHp, storesInjuries) {
      this.hp = maxHp;
      this.shield = 0;
      this.tags = {};
      this.cd = {};
      this.charge = 0;
      this.stored = 0;
      this.copied = -1;
      this.shield_buffs = 0;
      this.effect_serial = 0;
      this.boxes_left = 0;
      this.stores_injuries = Boolean(storesInjuries);
      this.injury_limit = null;
      this.removed_healing_modifier = 0;
      this.gear_rounds = 0;
      this.damage_this_turn = 0;
      this.shatter_bonus = 0.0;
    }

    fork() {
      const c = Object.create(SimUnit.prototype);
      c.hp = this.hp;
      c.shield = this.shield;
      c.tags = Object.assign({}, this.tags);
      c.cd = Object.assign({}, this.cd);
      c.charge = this.charge;
      c.stored = this.stored;
      c.copied = this.copied;
      c.shield_buffs = this.shield_buffs;
      c.effect_serial = this.effect_serial;
      c.boxes_left = this.boxes_left;
      c.stores_injuries = this.stores_injuries;
      c.injury_limit = this.injury_limit;
      c.removed_healing_modifier = this.removed_healing_modifier;
      c.gear_rounds = this.gear_rounds;
      c.damage_this_turn = this.damage_this_turn;
      c.shatter_bonus = this.shatter_bonus;
      return c;
    }
  }

  class SimBoard {
    constructor(units, actor, turnOrder, roundNum) {
      this.units = units;
      this.actor = actor;
      this.turn_order = turnOrder;
      this.round_num = roundNum || 1;
    }

    fork() {
      const cloned = new Array(this.units.length);
      for (let i = 0; i < this.units.length; i++) cloned[i] = this.units[i].fork();
      return new SimBoard(cloned, this.actor, this.turn_order, this.round_num);
    }
  }

  // Pure tag helpers operating on SimUnit.tags ({ [key]: [turns, val] })
  function hasTag(u, kind) {
    if (Object.prototype.hasOwnProperty.call(u.tags, kind)) return true;
    if (!STACKABLE_TAGS.has(kind)) return false;
    const keys = Object.keys(u.tags);
    const prefix = kind + "\0";
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].indexOf(prefix) === 0) return true;
    }
    return false;
  }

  function getTagTuple(u, kind) {
    if (Object.prototype.hasOwnProperty.call(u.tags, kind)) return u.tags[kind];
    if (!STACKABLE_TAGS.has(kind)) return null;
    const keys = Object.keys(u.tags);
    const prefix = kind + "\0";
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].indexOf(prefix) === 0) return u.tags[keys[i]];
    }
    return null;
  }

  function sumTag(u, kind) {
    let s = 0;
    const keys = Object.keys(u.tags);
    for (let i = 0; i < keys.length; i++) {
      if (tagKind(keys[i]) === kind) s += Number(u.tags[keys[i]][1]) || 0;
    }
    return s;
  }

  function clearTag(u, kind) {
    if (!STACKABLE_TAGS.has(kind)) {
      delete u.tags[kind];
      return;
    }
    const keys = Object.keys(u.tags);
    for (let i = 0; i < keys.length; i++) {
      if (tagKind(keys[i]) === kind) delete u.tags[keys[i]];
    }
  }

  function addTag(u, kind, turns, value) {
    const val = value !== undefined ? value : 1;
    let key = kind;
    if (STACKABLE_TAGS.has(kind)) {
      if (Object.prototype.hasOwnProperty.call(u.tags, kind)) {
        u.effect_serial += 1;
        key = kind + "\0" + u.effect_serial;
      }
    } else {
      delete u.tags[kind];
    }
    u.tags[key] = [turns, val];
  }

  /* ---------- Build Static Match Context + Opening SimBoard ---------- */
  function buildCfgMap(skills) {
    const cfg = {};
    const keys = Object.keys(skills);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const s = skills[k];
      const d = Object.assign({}, s.data || {});
      if (d.blockShield && !d.shield) {
        d.shield = d.blockShield;
      }
      cfg[k] = {
        id: k,
        targetTeam: s.target_team,
        targetType: s.target_type,
        cooldown: s.cd || 0,
        data: d,
      };
    }
    return cfg;
  }

  function createMatchContext(config, zeesData, simData, elementsData, rng) {
    const zeesById = {};
    for (let i = 0; i < zeesData.species.length; i++) {
      zeesById[zeesData.species[i].id] = zeesData.species[i];
    }
    const elemTable = buildElementTable(elementsData);
    const elemFactors = simData.element_factors || { strong: 1.1435, neutral: 1.0, weak: 0.8819 };
    const skills = simData.skills;
    const formatSize = config.format === "5v5" ? 5 : 3;

    const sideConfigs = [config.sideA, config.sideB];
    const sideGear = [null, null];
    const unitsMeta = [];
    const initUnits = [];

    for (let side = 0; side < 2; side++) {
      const sc = sideConfigs[side];
      const roster = (sc.team || []).slice(0, formatSize);
      const teamElems = roster.map((u) => (zeesById[u.id] ? zeesById[u.id].element : "Neutral"));
      const gearEval = evalEquipment(sc.gear || {}, teamElems, simData);
      sideGear[side] = gearEval;

      const nameCounts = {};
      for (let r = 0; r < roster.length; r++) {
        const id = roster[r].id;
        nameCounts[id] = (nameCounts[id] || 0) + 1;
      }
      const seenCount = {};

      for (let r = 0; r < roster.length; r++) {
        const slotSpec = roster[r];
        const zee = zeesById[slotSpec.id];
        const kitInfo = simData.species_kits[slotSpec.id];
        if (!zee || !kitInfo) continue;

        const lv = Math.max(1, Math.min(99, Math.round(Number(slotSpec.level) || 99)));
        const panel = computeUnitPanel(zee, kitInfo, lv, slotSpec.traits || [], gearEval, {
          defenderBonus: side === 1 && Boolean(config.defenderBonus),
          defenderBonusPct: simData.defender_bonus_pct || 0.2,
          ninaStart: sc.ninaStart || "dmg",
          traitCurve: simData.trait_levels,
        });

        seenCount[slotSpec.id] = (seenCount[slotSpec.id] || 0) + 1;
        const suffix = nameCounts[slotSpec.id] > 1 ? " " + String.fromCharCode(64 + seenCount[slotSpec.id]) : "";
        const displayName = (lv >= 51 && zee.evo2 && zee.evo2 !== zee.name ? zee.evo2 : zee.name) + suffix;
        const kit = (lv >= 51 || kitInfo.single_stage) ? kitInfo.evo2.slice() : kitInfo.evo1.slice();
        const innate = kitInfo.innate || [];

        const meta = {
          idx: unitsMeta.length,
          side,
          slotInTeam: r,
          id: slotSpec.id,
          name: displayName,
          baseName: zee.name,
          evo2Name: zee.evo2 || zee.name,
          stage: panel.base.stage,
          level: lv,
          element: normElement(zee.element),
          role: zee.role,
          kit,
          innate,
          panel,
          gear: gearEval.flags,
          ninaStart: sc.ninaStart || "dmg",
          maxHp: panel.final.hp,
          crt: panel.final.crt,
          baseSpd: panel.final.spd,
        };
        unitsMeta.push(meta);

        const su = new SimUnit(panel.final.hp, innate.indexOf("injury_store") >= 0);
        if (gearEval.flags.lifesteal > 0) addTag(su, "leech", -1, gearEval.flags.lifesteal);
        if (gearEval.flags.lethalSave > 0) addTag(su, "kill_shield", -1, gearEval.flags.lethalSave);
        initUnits.push(su);
      }
    }

    const hasSpeedGrowth = unitsMeta.some((m) => m.gear.roundGrowth.some((g) => g.kind === "spd"));
    const tieMode = config.speedTie || "random";
    const tieKeys = (tieMode === "random" && rng) ? unitsMeta.map(() => rng.random()) : null;
    const initOrder = unitsMeta.map((_, i) => i).sort((a, b) => {
      const diff = unitsMeta[b].baseSpd - unitsMeta[a].baseSpd;
      return Math.abs(diff) > 1e-9
        ? diff
        : (tieKeys ? tieKeys[a] - tieKeys[b] : (tieMode === "sideB" ? (unitsMeta[b].side - unitsMeta[a].side) || (a - b) : a - b));
    });

    const ctx = {
      config,
      sideConfigs,
      sideGear,
      skills,
      cfgMap: buildCfgMap(skills),
      elemTable,
      elemFactors,
      unitsMeta,
      hasSpeedGrowth,
    };
    const initialBoard = new SimBoard(initUnits, initOrder.length ? initOrder[0] : 0, initOrder, 1);
    return { ctx, initialBoard };
  }

  /* ---------- Pure State Rules (Shared 1:1 by Settlement & Expectimax) ---------- */
  function liveSideState(ctx, board, side) {
    const res = [];
    for (let i = 0; i < board.units.length; i++) {
      if (ctx.unitsMeta[i].side === side && board.units[i].hp > 0) res.push(i);
    }
    return res;
  }

  function checkWinnerState(ctx, board) {
    let aAlive = false;
    let bAlive = false;
    for (let i = 0; i < board.units.length; i++) {
      if (board.units[i].hp > 0) {
        if (ctx.unitsMeta[i].side === 0) aAlive = true;
        else bAlive = true;
        if (aAlive && bAlive) return null;
      }
    }
    if (!aAlive && !bAlive) return 0;
    return aAlive ? 1 : -1;
  }

  function effectiveFormState(ctx, board, i) {
    const c = board.units[i].copied;
    return ctx.unitsMeta[c >= 0 ? c : i].id;
  }

  function effectiveKitState(ctx, board, i) {
    const c = board.units[i].copied;
    return ctx.unitsMeta[c >= 0 ? c : i].kit;
  }

  function isRoninState(ctx, board, i) {
    const f = effectiveFormState(ctx, board, i);
    return f === "sacred-inaji" || f === "inaji";
  }

  function currentSpeedState(ctx, board, i) {
    const meta = ctx.unitsMeta[i];
    const u = board.units[i];
    let spdExtra = 0;
    for (let k = 0; k < meta.gear.roundGrowth.length; k++) {
      const g = meta.gear.roundGrowth[k];
      if (g.kind === "spd") spdExtra += g.value * Math.min(u.gear_rounds, g.maxRounds);
    }
    return meta.baseSpd + spdExtra * meta.panel.pools.spdStaticMult;
  }

  function dynamicAtkState(ctx, board, attackerIdx, targetIdx, isAliveCaster) {
    const meta = ctx.unitsMeta[attackerIdx];
    const u = board.units[attackerIdx];
    const fl = meta.gear;
    let delta = sumTag(u, "attack") + sumTag(u, "weaken") + 0.5 * Math.min(u.shield_buffs, 12) + u.shatter_bonus;
    if (fl.elemHpDmg && fl.elemHpDmg.element === meta.element && u.hp > fl.elemHpDmg.hpNeeded * meta.maxHp) {
      delta += fl.elemHpDmg.dmgBonus;
    }
    if (fl.switchStats) {
      const isDmgRound = (u.gear_rounds + (meta.ninaStart === "def" ? 1 : 0)) % 2 === 0;
      if (isDmgRound) delta += fl.switchStats.dmgPct;
    }
    for (let i = 0; i < fl.roundGrowth.length; i++) {
      const g = fl.roundGrowth[i];
      if (g.kind === "dmg") delta += g.value * Math.min(u.gear_rounds, g.maxRounds);
    }
    if (isAliveCaster && fl.lowHpExecute && targetIdx >= 0) {
      const tMeta = ctx.unitsMeta[targetIdx];
      const t = board.units[targetIdx];
      if (t.hp < fl.lowHpExecute.hpPct * tMeta.maxHp) {
        delta += fl.lowHpExecute.dmgBonus;
      }
    }
    return meta.panel.pools.dmgBaseFlat * Math.max(0.05, 1 + meta.panel.pools.dmgStaticPct + delta);
  }

  function dynamicDefState(ctx, board, targetIdx, pierce) {
    const meta = ctx.unitsMeta[targetIdx];
    const u = board.units[targetIdx];
    const fl = meta.gear;
    let delta = sumTag(u, "defense");
    if (fl.switchStats) {
      const isDefRound = (u.gear_rounds + (meta.ninaStart === "def" ? 1 : 0)) % 2 === 1;
      if (isDefRound) delta += fl.switchStats.defPct;
    }
    for (let i = 0; i < fl.roundGrowth.length; i++) {
      const g = fl.roundGrowth[i];
      if (g.kind === "def") delta += g.value * Math.min(u.gear_rounds, g.maxRounds);
    }
    return meta.panel.pools.defBaseFlat * Math.max(0.05, 1 + meta.panel.pools.defStaticPct + delta) * (1 - (pierce || 0));
  }

  function computeRawHitState(ctx, board, attackerIdx, targetIdx, power, isBasic) {
    const aMeta = ctx.unitsMeta[attackerIdx];
    const tMeta = ctx.unitsMeta[targetIdx];
    const pierce = isBasic ? aMeta.gear.basicPierce : 0;
    const A = dynamicAtkState(ctx, board, attackerIdx, targetIdx, board.units[attackerIdx].hp > 0);
    const B = dynamicDefState(ctx, board, targetIdx, pierce);
    const match = ctx.elemTable[aMeta.element + "/" + tMeta.element] || "neutral";
    const calc = calcPowerDamage(A, B, power, match, ctx.elemFactors);
    return { raw: calc.raw, normal: calc.normal, match: calc.match, pierce };
  }

  function legalActionsState(ctx, board) {
    const actorIdx = board.actor;
    const u = board.units[actorIdx];
    if (checkWinnerState(ctx, board) !== null) return [];
    if (hasTag(u, "stun") || hasTag(u, "leaf_hide")) return [{ skill: "pass", target: actorIdx }];
    const side = ctx.unitsMeta[actorIdx].side;
    const friends = liveSideState(ctx, board, side);
    const foes = liveSideState(ctx, board, 1 - side);
    const visible = foes.filter((j) => !hasTag(board.units[j], "stealth"));
    const boxes = visible.filter((j) => hasTag(board.units[j], "box"));
    const taunts = visible.filter((j) => hasTag(board.units[j], "taunt"));
    const forced = boxes.length ? boxes : (taunts.length ? taunts : foes);

    const moves = [];
    const kit = effectiveKitState(ctx, board, actorIdx);
    const silenced = hasTag(u, "silence");
    const splash = hasTag(u, "splash");

    for (let i = 0; i < kit.length; i++) {
      const sk = kit[i];
      if ((u.cd[sk] || 0) > 0 || (silenced && sk !== "direct_attack")) continue;
      const cfg = ctx.skills[sk];
      if (!cfg) continue;
      let targets = [];
      if (cfg.target_type === "self") {
        targets = [actorIdx];
      } else if (cfg.target_type === "all" || (splash && (sk === "direct_attack" || sk === "rako_evo_1"))) {
        targets = (cfg.target_team === "other" && visible.length !== foes.length) ? forced : [-1];
      } else if (cfg.target_team === "same") {
        targets = friends;
      } else if (cfg.target_team === "other") {
        targets = forced;
      } else if (cfg.target_team === "both") {
        targets = friends.concat(forced);
      }
      if (sk === "zoomba_evo_2") {
        targets = targets.filter((j) => j < 0 || !hasTag(board.units[j], "box"));
      }
      for (let t = 0; t < targets.length; t++) {
        moves.push({ skill: sk, target: targets[t] });
      }
    }
    return moves.length ? moves : [{ skill: "pass", target: actorIdx }];
  }

  function healingAmountState(ctx, board, targetIdx, rawAmount) {
    const meta = ctx.unitsMeta[targetIdx];
    const u = board.units[targetIdx];
    const wound = getTagTuple(u, "wound");
    const woundVal = wound ? wound[1] : 0;
    return Math.ceil(rawAmount * (1 + meta.gear.moreHeal) * Math.max(0, 1 - woundVal));
  }

  function cleanseUnitState(ctx, board, targetIdx, rt) {
    const u = board.units[targetIdx];
    const debuffs = ["burn", "stun", "blind", "curse", "silence", "weaken", "wound"];
    const removed = [];
    const keys = Object.keys(u.tags);
    for (let i = keys.length - 1; i >= 0; i--) {
      const k = keys[i];
      const kind = tagKind(k);
      if (debuffs.indexOf(kind) >= 0 || (kind === "defense" && u.tags[k][1] < 0)) {
        removed.push(kind);
        delete u.tags[k];
      }
    }
    releaseProtectionState(ctx, board, targetIdx, rt);
    if (removed.length && rt && rt.events) rt.events.push({ type: "cleanse", target: targetIdx, removed });
  }

  function addShieldState(ctx, board, targetIdx, rawAmount, sourceName, rt) {
    const u = board.units[targetIdx];
    const meta = ctx.unitsMeta[targetIdx];
    if (u.hp <= 0 || rawAmount <= 0) return 0;
    const amount = Math.ceil(rawAmount * (1 + meta.gear.moreShield) - 1e-9);
    if (amount <= 0) return 0;
    u.shield += amount;
    if (rt && rt.stats) rt.stats[targetIdx].shieldGained += amount;
    if (rt && rt.events) rt.events.push({ type: "shield", target: targetIdx, amount, source: sourceName || "" });
    return amount;
  }

  function releaseProtectionState(ctx, board, targetIdx, rt) {
    const u = board.units[targetIdx];
    const prot = u.tags.protected;
    if (!prot) return;
    delete u.tags.protected;
    if (prot[1] > 0) {
      doHealState(ctx, board, targetIdx, ctx.unitsMeta[targetIdx].maxHp * prot[1], targetIdx, true, "lethal_save_heal", rt);
    }
  }

  function applyLeechState(ctx, board, attackerIdx, damage, rt) {
    if (attackerIdx == null || damage <= 0) return;
    const u = board.units[attackerIdx];
    const meta = ctx.unitsMeta[attackerIdx];
    if (u.hp <= 0) return;
    const rates = [];
    const keys = Object.keys(u.tags);
    for (let i = 0; i < keys.length; i++) {
      if (tagKind(keys[i]) === "leech") rates.push(u.tags[keys[i]][1]);
    }
    if (meta.gear.missingHpLifesteal) {
      const frac = u.hp / meta.maxHp;
      if (frac > 0 && frac < 1) {
        const band = Math.min(4, Math.floor((1 - frac) / meta.gear.missingHpLifesteal.step));
        const rate = (band + 1) * meta.gear.missingHpLifesteal.ratePerStep;
        if (rate > 0) rates.push(rate);
      }
    }
    for (let i = 0; i < rates.length; i++) {
      if (u.hp > 0) doHealState(ctx, board, attackerIdx, damage * rates[i], attackerIdx, false, "leech", rt);
    }
  }

  function doHealState(ctx, board, targetIdx, rawAmount, sourceIdx, allowLeech, reason, rt) {
    const u = board.units[targetIdx];
    const meta = ctx.unitsMeta[targetIdx];
    if (u.hp <= 0 || rawAmount <= 0) return 0;
    const amount = healingAmountState(ctx, board, targetIdx, rawAmount);
    if (amount <= 0) return 0;

    const missing = Math.max(0, meta.maxHp - u.hp);
    const overflow = Math.max(0, amount - missing);
    const effective = Math.min(missing, amount);

    const curse = u.tags.curse;
    if (curse) {
      if (effective <= 0) return 0;
      const refl = u.tags.reflect;
      const reflRate = refl ? refl[1] : 0;
      const curseSource = Array.isArray(curse[1]) ? curse[1][1] : null;
      const dmgToSelf = Math.ceil(effective * (1 - reflRate));
      if (curseSource != null && reflRate > 0) {
        applyDamageState(ctx, board, curseSource, Math.ceil(effective * reflRate), {
          sourceIdx: targetIdx,
          kind: "reflect",
          hitLog: { type: "reflect", from: targetIdx },
        }, rt);
      }
      if (curseSource != null && allowLeech !== false) {
        applyLeechState(ctx, board, curseSource, dmgToSelf, rt);
      }
      if (rt && rt.events) rt.events.push({ type: "curse_damage", target: targetIdx, amount: dmgToSelf, source: curseSource });
      applyDamageState(ctx, board, targetIdx, dmgToSelf, { sourceIdx: curseSource, kind: "curse" }, rt);
      return 0;
    }

    u.hp = Math.min(meta.maxHp, u.hp + effective);
    if (rt && rt.stats) {
      const owner = (sourceIdx != null && rt.stats[sourceIdx]) ? sourceIdx : targetIdx;
      rt.stats[owner].healingDone += effective;
    }

    let overShield = 0;
    if (overflow > 0 && meta.gear.overflowShield > 0) {
      overShield = addShieldState(ctx, board, targetIdx, Math.floor(overflow * meta.gear.overflowShield), "overheal", rt);
    }
    if (isRoninState(ctx, board, targetIdx)) {
      u.charge = Math.min(10, u.charge + 1);
    }
    if ((effective > 0 || overShield > 0) && rt && rt.events) {
      rt.events.push({ type: "heal", target: targetIdx, amount: effective, overflowShield: overShield, reason: reason || "heal" });
    }
    return effective;
  }

  function dispelUnitState(ctx, board, targetIdx, receiverIdx, rt) {
    const u = board.units[targetIdx];
    const r = receiverIdx != null ? board.units[receiverIdx] : null;
    const buffs = ["attack", "taunt", "block", "reflect", "leech", "splash", "hot", "damage_reduce"];
    const removed = [];
    if (u.shield_buffs > 0) {
      if (r) r.shield_buffs += u.shield_buffs;
      u.shield_buffs = 0;
      removed.push("shield_attack");
    }
    const keys = Object.keys(u.tags);
    for (let i = keys.length - 1; i >= 0; i--) {
      const k = keys[i];
      const kind = tagKind(k);
      if (buffs.indexOf(kind) < 0) continue;
      const [turns, val] = u.tags[k];
      if (kind === "leech" && turns < 0) continue;
      delete u.tags[k];
      removed.push(kind);
      if (r) addTag(r, kind, turns, val);
    }
    if (removed.length && rt && rt.events) {
      rt.events.push({ type: r ? "steal_buff" : "dispel", target: targetIdx, receiver: receiverIdx, removed });
    }
  }

  function checkAvoidedState(ctx, board, attackerIdx, targetIdx, optsAv, rt) {
    const o = optsAv || {};
    const a = board.units[attackerIdx];
    const t = board.units[targetIdx];
    const aMeta = ctx.unitsMeta[attackerIdx];
    const tMeta = ctx.unitsMeta[targetIdx];
    if (hasTag(t, "protected") || hasTag(t, "leaf_hide")) {
      if (rt && rt.events) rt.events.push({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: "protected" });
      return true;
    }
    const block = t.tags.block;
    if (block) {
      delete t.tags.block;
      let followShield = 0;
      if (block[1] > 0) followShield = addShieldState(ctx, board, targetIdx, tMeta.maxHp * block[1], "block_shield", rt);
      if (rt && rt.events) rt.events.push({ type: "blocked", attacker: attackerIdx, target: targetIdx, followShield });
      return true;
    }
    if (o.dodge !== false && o.aimed !== false && hasTag(t, "stealth")) {
      if (rt && rt.events) rt.events.push({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: "stealth" });
      return true;
    }
    if (o.dodge === false || aMeta.side === tMeta.side) return false;
    if (hasTag(a, "blind")) {
      if (rt.rng.chance(0.5)) {
        if (rt.stats) rt.stats[targetIdx].dodges += 1;
        if (rt.events) rt.events.push({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: "blind" });
        return true;
      }
      return false;
    }
    if (aMeta.gear.noDodge) return false;
    const useSkillDodge = o.isSkill !== undefined ? o.isSkill : rt.inSkillCast;
    const dodgeProb = useSkillDodge ? tMeta.gear.abilityDodge : tMeta.crt;
    if (dodgeProb > 0 && rt.rng.chance(dodgeProb)) {
      if (rt.stats) rt.stats[targetIdx].dodges += 1;
      if (rt.events) rt.events.push({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: useSkillDodge ? "ability_dodge" : "dodge" });
      return true;
    }
    return false;
  }

  function resolveReflectState(ctx, board, attackerIdx, defenderIdx, raw, storedMode, rt) {
    const t = board.units[defenderIdx];
    const tMeta = ctx.unitsMeta[defenderIdx];
    const refl = t.tags.reflect;
    if (!refl) return raw;
    const rate = refl[1];
    const reflAmt = storedMode ? Math.ceil(raw * rate) : Math.round(raw * rate);
    if (reflAmt > 0 && !checkAvoidedState(ctx, board, defenderIdx, attackerIdx, { dodge: true, aimed: false }, rt)) {
      const res = applyDamageState(ctx, board, attackerIdx, reflAmt, {
        sourceIdx: defenderIdx,
        leechFrom: defenderIdx,
        kind: "reflect",
        hitLog: { type: "reflect", from: defenderIdx },
      }, rt);
      const dealt = res && res.totalInflicted ? res.totalInflicted : 0;
      if (dealt > 0) {
        if (t.stores_injuries || effectiveFormState(ctx, board, defenderIdx) === "trumpy") {
          const limit = Math.round(0.4 * tMeta.maxHp);
          t.stored = Math.min(limit, t.stored + Math.ceil(dealt * 2.5));
        }
        if (isRoninState(ctx, board, defenderIdx)) {
          t.charge = Math.min(10, t.charge + 1);
        }
      }
    }
    return raw * (1 - rate);
  }

  function triggerShieldShatterState(ctx, board, sourceIdx, brokenTargetIdx, triggeringDamage, rt) {
    if (sourceIdx == null) return;
    const srcMeta = ctx.unitsMeta[sourceIdx];
    const tgtMeta = ctx.unitsMeta[brokenTargetIdx];
    if (!srcMeta || srcMeta.side === tgtMeta.side || !srcMeta.gear.shatter) return;
    const { teamDmgBonus, burstRatio, maxStacks } = srcMeta.gear.shatter;
    const allies = liveSideState(ctx, board, srcMeta.side);
    for (let i = 0; i < allies.length; i++) {
      const ally = board.units[allies[i]];
      ally.shatter_bonus = Math.min(maxStacks * teamDmgBonus, ally.shatter_bonus + teamDmgBonus);
    }
    if (rt && rt.stats) rt.stats[sourceIdx].shatters += 1;
    const burst = Math.round(triggeringDamage * burstRatio);
    if (rt && rt.events) {
      rt.events.push({ type: "shatter", source: sourceIdx, brokenTarget: brokenTargetIdx, burst, stackBonus: board.units[sourceIdx].shatter_bonus });
    }
    if (burst > 0) {
      const foes = liveSideState(ctx, board, tgtMeta.side).sort((a, b) => (a === brokenTargetIdx ? 1 : b === brokenTargetIdx ? -1 : a - b));
      for (let i = 0; i < foes.length; i++) {
        const j = foes[i];
        if (board.units[j].hp <= 0) continue;
        let amt = burst;
        if (hasTag(board.units[j], "reflect") && !hasTag(board.units[j], "protected")) {
          amt = Math.ceil(resolveReflectState(ctx, board, sourceIdx, j, burst, true, rt));
        }
        applyDamageState(ctx, board, j, amt, { sourceIdx, kind: "shatter" }, rt);
      }
    }
  }

  function applyDamageState(ctx, board, targetIdx, rawAmount, optsDmg, rt) {
    const o = optsDmg || {};
    const u = board.units[targetIdx];
    const meta = ctx.unitsMeta[targetIdx];
    if (u.hp <= 0 || hasTag(u, "protected") || hasTag(u, "leaf_hide")) return 0;

    let amount = Math.max(0, Math.round(rawAmount));
    if (meta.gear.maxHitCap > 0) {
      const cap = Math.floor(meta.maxHp * meta.gear.maxHitCap);
      const capped = u.shield + Math.max(0, cap - u.damage_this_turn);
      if (amount > capped) amount = capped;
    }

    const killShield = u.tags.kill_shield;
    if (killShield && amount >= u.hp + u.shield) {
      const healRate = killShield[1];
      const allies = liveSideState(ctx, board, meta.side);
      for (let i = 0; i < allies.length; i++) delete board.units[allies[i]].tags.kill_shield;
      addTag(u, "protected", -1, healRate);
      addTag(u, "stun", 1, 1);
      if (rt && rt.stats) rt.stats[targetIdx].lethalSaves += 1;
      if (rt && rt.events) rt.events.push({ type: "lethal_save", target: targetIdx, healRate });
      return 0;
    }

    if (o.leechFrom != null) applyLeechState(ctx, board, o.leechFrom, amount, rt);

    const hadShield = u.shield > 0;
    const blockedByShield = Math.min(u.shield, amount);
    u.shield -= blockedByShield;
    const hpLoss = Math.min(u.hp, amount - blockedByShield);
    u.hp -= hpLoss;
    if (meta.gear.maxHitCap > 0) u.damage_this_turn += hpLoss;

    if (u.shield <= 0) {
      u.shield = 0;
      u.shield_buffs = 0;
      clearTag(u, "thorns");
      clearTag(u, "bomb");
    }

    const totalInflicted = blockedByShield + hpLoss;
    const dmgOwner = o.sourceIdx != null ? o.sourceIdx : o.leechFrom;
    if (rt && rt.stats) {
      rt.stats[targetIdx].dmgTaken += totalInflicted;
      if (dmgOwner != null && ctx.unitsMeta[dmgOwner] && ctx.unitsMeta[dmgOwner].side !== meta.side) {
        rt.stats[dmgOwner].dmgDealt += totalInflicted;
      }
    }

    if (o.hitLog && rt && rt.events) {
      if (o.hitLog.type === "box_explode") {
        rt.events.push({ type: "box_explode", target: targetIdx, amount: totalInflicted, shieldAbsorbed: blockedByShield });
      } else if (o.hitLog.type === "burn_tick") {
        rt.events.push({ type: "burn_tick", target: targetIdx, source: o.hitLog.source, damage: totalInflicted, shieldAbsorbed: blockedByShield });
      } else if (o.hitLog.type === "reflect") {
        if (totalInflicted > 0) rt.events.push({ type: "reflect", from: o.hitLog.from, to: targetIdx, amount: totalInflicted });
      } else {
        rt.events.push({
          type: "hit",
          attacker: o.hitLog.attacker,
          target: targetIdx,
          damage: totalInflicted,
          hpLoss,
          shieldAbsorbed: blockedByShield,
          crit: Boolean(o.hitLog.crit),
          match: o.hitLog.match || "neutral",
        });
      }
    }

    if (u.hp <= 0) {
      u.hp = 0;
      if (rt && rt.stats && dmgOwner != null && ctx.unitsMeta[dmgOwner] && ctx.unitsMeta[dmgOwner].side !== meta.side) {
        rt.stats[dmgOwner].kills += 1;
      }
      if (rt && rt.events) rt.events.push({ type: "ko", target: targetIdx, killer: dmgOwner });
    }

    if (hadShield && u.shield <= 0) {
      triggerShieldShatterState(ctx, board, dmgOwner, targetIdx, amount, rt);
    }
    return { hpLoss, blockedByShield, totalInflicted };
  }

  function boxExplosionState(ctx, board, victimIdx, boxPower, boxOwnerIdx, rt) {
    const victim = board.units[victimIdx];
    const vMeta = ctx.unitsMeta[victimIdx];
    if (victim.hp <= 0) return;
    if (checkAvoidedState(ctx, board, victimIdx, victimIdx, { dodge: false }, rt)) return;
    let raw = vMeta.level === 99
      ? (boxPower * 600) / 74
      : (boxPower * 1560) / (300 + Math.max(0, dynamicDefState(ctx, board, victimIdx, 0)));
    const refl = victim.tags.reflect;
    if (refl) raw *= (1 - refl[1]);
    const dmg = Math.round(raw);
    applyDamageState(ctx, board, victimIdx, dmg, { sourceIdx: boxOwnerIdx, kind: "box", hitLog: { type: "box_explode" } }, rt);
  }

  function reduceCopyCdState(ctx, board, ownerIdx) {
    const u = board.units[ownerIdx];
    const kit = ctx.unitsMeta[ownerIdx].kit;
    for (let i = 0; i < kit.length; i++) {
      const k = kit[i];
      if (k.indexOf("lama_") === 0 && k.indexOf("evo_1") > 0 && u.cd[k] > 0) {
        u.cd[k] -= 1;
        if (u.cd[k] <= 0) delete u.cd[k];
      }
    }
  }

  function settleHitState(ctx, board, attackerIdx, targetIdx, power, optsHit, rt) {
    const o = optsHit || {};
    const a = board.units[attackerIdx];
    const t = board.units[targetIdx];
    const aMeta = ctx.unitsMeta[attackerIdx];
    if (a.hp <= 0 || t.hp <= 0) return null;

    const box = t.tags.box;
    if (box) {
      const remaining = t.boxes_left || 3;
      const correct = rt.rng.chance(1 / remaining);
      t.boxes_left = remaining - 1;
      if (correct || t.boxes_left <= 1) {
        delete t.tags.box;
        t.boxes_left = 0;
      }
      const victim = correct ? targetIdx : attackerIdx;
      const blasts = correct ? remaining - 1 : 1;
      if (rt.events) rt.events.push({ type: "box_guess", attacker: attackerIdx, owner: targetIdx, correct, blasts });
      for (let b = 0; b < blasts; b++) {
        if (board.units[victim].hp > 0) boxExplosionState(ctx, board, victim, box[1], targetIdx, rt);
      }
      if (!correct) reduceCopyCdState(ctx, board, targetIdx);
      return null;
    }

    if (checkAvoidedState(ctx, board, attackerIdx, targetIdx, { dodge: true, aimed: o.aimed, isSkill: !o.basic }, rt)) {
      return null;
    }

    const calc = computeRawHitState(ctx, board, attackerIdx, targetIdx, power, o.basic);
    const isCrit = (o.basic || Boolean(o.canCrit)) && rt.rng.chance(aMeta.crt);
    if (isCrit && rt.stats) rt.stats[attackerIdx].crits += 1;
    let raw = calc.normal * (isCrit ? 2 : 1);

    const dmgRed = t.tags.damage_reduce;
    if (dmgRed) raw = Math.ceil(raw * Math.max(0, 1 - dmgRed[1]) - 1e-9);

    const thorns = t.tags.thorns;
    const afterReflect = Math.round(resolveReflectState(ctx, board, attackerIdx, targetIdx, raw, false, rt));

    if (o.basic && aMeta.gear.spiritBounce && rt.rng.chance(aMeta.gear.spiritBounce.chance)) {
      const { primaryScale, secondaryScale } = aMeta.gear.spiritBounce;
      const extra1 = Math.ceil(afterReflect * primaryScale);
      const others = liveSideState(ctx, board, 1 - aMeta.side).filter((x) => x !== targetIdx);
      let bounceTarget = null;
      let extra2 = 0;
      if (others.length >= 2) {
        bounceTarget = rt.rng.choice(others);
        extra2 = Math.ceil(afterReflect * secondaryScale);
      }
      if (rt.events) {
        rt.events.push({ type: "spirit_bounce", attacker: attackerIdx, primary: targetIdx, extra1, secondary: bounceTarget, extra2 });
      }
      applyDamageState(ctx, board, targetIdx, extra1, { sourceIdx: attackerIdx, leechFrom: attackerIdx, kind: "spirit_bounce" }, rt);
      if (bounceTarget != null && extra2 > 0) {
        applyDamageState(ctx, board, bounceTarget, extra2, { sourceIdx: attackerIdx, leechFrom: attackerIdx, kind: "spirit_bounce" }, rt);
      }
    }

    const shieldBefore = t.shield;
    applyDamageState(ctx, board, targetIdx, afterReflect, {
      sourceIdx: attackerIdx,
      leechFrom: attackerIdx,
      kind: o.basic ? "basic" : "skill",
      hitLog: { attacker: attackerIdx, crit: isCrit, match: calc.match },
    }, rt);

    if (hasTag(t, "protected")) {
      if (shieldBefore > 0 && t.shield <= 0) return afterReflect;
      return null;
    }

    if (thorns && a.hp > 0) {
      addTag(a, "stun", 1, 1);
      if (rt.events) rt.events.push({ type: "status", target: attackerIdx, kind: "stun", turns: 1, reason: "thorns" });
      if (thorns[1] > 1 && t.shield > 0) t.tags.thorns = [-1, thorns[1] - 1];
      else delete t.tags.thorns;
    }

    return afterReflect;
  }

  function tickUnitState(ctx, board, uIdx, phase, oldSnapshot, rt) {
    const u = board.units[uIdx];
    const uMeta = ctx.unitsMeta[uIdx];
    if (u.hp <= 0) return;
    const old = oldSnapshot || Object.assign({}, u.tags);
    const entries = Object.keys(old);
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const prior = old[entry];
      const [turns, val] = prior;
      if (u.tags[entry] !== prior || turns < 0 || u.hp <= 0) continue;
      const kind = tagKind(entry);
      const timing = (kind === "hot" || kind === "burn") ? "round"
        : (kind === "box" || kind === "bomb") ? "begin"
        : "end";
      if (timing !== phase) continue;

      if (kind === "hot") {
        const srcIdx = Array.isArray(val) ? val[0] : uIdx;
        const healVal = Array.isArray(val) ? val[1] : val;
        doHealState(ctx, board, uIdx, healVal, srcIdx, true, "hot", rt);
      } else if (kind === "burn") {
        const srcIdx = Array.isArray(val) ? val[0] : uIdx;
        const power = Array.isArray(val) ? val[2] : val;
        const calc = computeRawHitState(ctx, board, srcIdx, uIdx, power, false);
        let amt = calc.normal;
        if (!checkAvoidedState(ctx, board, srcIdx, uIdx, { dodge: false }, rt)) {
          if (ctx.unitsMeta[srcIdx].side !== uMeta.side) {
            amt = resolveReflectState(ctx, board, srcIdx, uIdx, amt, false, rt);
          }
          applyDamageState(ctx, board, uIdx, Math.round(amt), {
            sourceIdx: srcIdx,
            leechFrom: srcIdx !== uIdx ? srcIdx : null,
            kind: "burn",
            hitLog: { type: "burn_tick", source: srcIdx },
          }, rt);
        }
      }

      if (turns <= 1) {
        if (kind === "copy") u.copied = -1;
        if (kind === "box") {
          const extraBoxes = Math.max(0, u.boxes_left - 1);
          for (let b = 0; b < extraBoxes; b++) {
            const foes = liveSideState(ctx, board, 1 - uMeta.side);
            if (!foes.length) break;
            boxExplosionState(ctx, board, rt.rng.choice(foes), val, uIdx, rt);
            reduceCopyCdState(ctx, board, uIdx);
          }
          u.boxes_left = 0;
        }
        if (kind === "bomb" && u.shield > 0) {
          const foes = liveSideState(ctx, board, 1 - uMeta.side);
          const pool = u.shield;
          u.shield = 0;
          u.shield_buffs = 0;
          clearTag(u, "thorns");
          clearTag(u, "bomb");
          if (foes.length) {
            const each = Math.ceil(pool / foes.length);
            if (rt.events) rt.events.push({ type: "bomb_explode", source: uIdx, total: pool, each });
            for (let f = 0; f < foes.length; f++) {
              if (!checkAvoidedState(ctx, board, uIdx, foes[f], { dodge: true, aimed: false }, rt)) {
                applyDamageState(ctx, board, foes[f], each, {
                  sourceIdx: uIdx,
                  leechFrom: uIdx,
                  kind: "bomb",
                  hitLog: { attacker: uIdx, crit: false, match: "neutral" },
                }, rt);
              }
            }
          }
        }
        delete u.tags[entry];
        if (kind === "stun") releaseProtectionState(ctx, board, uIdx, rt);
      } else {
        u.tags[entry] = [turns - 1, val];
      }
    }
  }

  function runRoundStartState(ctx, board, rt) {
    for (let i = 0; i < board.units.length; i++) {
      if (board.units[i].hp > 0) board.units[i].gear_rounds += 1;
    }

    for (let i = 0; i < board.units.length; i++) {
      const u = board.units[i];
      const meta = ctx.unitsMeta[i];
      if (u.hp > 0 && meta.gear.roundCdReset > 0 && Object.keys(u.cd).length > 0) {
        if (rt.rng.chance(meta.gear.roundCdReset)) {
          u.cd = {};
          if (rt.events) rt.events.push({ type: "cd_reset", target: i });
        }
      }
    }

    for (let side = 0; side < 2; side++) {
      const team = liveSideState(ctx, board, side);
      if (team.length && ctx.sideGear[side].flags.switchStats) {
        const u0 = board.units[team[0]];
        const m0 = ctx.unitsMeta[team[0]];
        const isDmg = (u0.gear_rounds + (m0.ninaStart === "def" ? 1 : 0)) % 2 === 0;
        if (rt.events) rt.events.push({ type: "nina_switch", side, stance: isDmg ? "dmg" : "def" });
      }
    }

    for (let side = 0; side < 2; side++) {
      const team = liveSideState(ctx, board, side);
      if (team.length >= 2 && ctx.sideGear[side].flags.hpEqualize) {
        let ratioSum = 0;
        for (let i = 0; i < team.length; i++) {
          ratioSum += board.units[team[i]].hp / ctx.unitsMeta[team[i]].maxHp;
        }
        const avg = ratioSum / team.length;
        for (let i = 0; i < team.length; i++) {
          board.units[team[i]].hp = Math.max(1, Math.round(ctx.unitsMeta[team[i]].maxHp * avg));
        }
        if (rt.events) rt.events.push({ type: "hp_equalize", side, pct: Math.round(avg * 1000) / 10 });
      }
    }

    for (let side = 0; side < 2; side++) {
      const team = liveSideState(ctx, board, side);
      const fl = ctx.sideGear[side].flags;
      if (team.length && fl.maxStackPulse > 0 && fl.roundGrowth.length > 0) {
        const ready = team.filter((idx) => fl.roundGrowth.every((g) => board.units[idx].gear_rounds >= g.maxRounds));
        if (ready.length) {
          const sourceIdx = ready.reduce((best, cur) => (ctx.unitsMeta[cur].level > ctx.unitsMeta[best].level ? cur : best), ready[0]);
          const foes = liveSideState(ctx, board, 1 - side);
          if (rt.events) rt.events.push({ type: "mainframe_pulse", side, source: sourceIdx });
          for (let f = 0; f < foes.length; f++) {
            const calc = computeRawHitState(ctx, board, sourceIdx, foes[f], fl.maxStackPulse, false);
            if (!checkAvoidedState(ctx, board, sourceIdx, foes[f], { dodge: false }, rt)) {
              applyDamageState(ctx, board, foes[f], calc.normal, {
                sourceIdx,
                leechFrom: sourceIdx,
                kind: "pulse",
                hitLog: { attacker: sourceIdx, crit: false, match: calc.match },
              }, rt);
            }
          }
        }
      }
    }

    if (ctx.hasSpeedGrowth) {
      const oldOrder = board.turn_order;
      board.turn_order = oldOrder.slice().sort((a, b) => {
        const diff = currentSpeedState(ctx, board, b) - currentSpeedState(ctx, board, a);
        return Math.abs(diff) > 1e-9 ? diff : oldOrder.indexOf(a) - oldOrder.indexOf(b);
      });
    }

    for (let i = 0; i < board.units.length; i++) {
      if (board.units[i].hp > 0) tickUnitState(ctx, board, i, "round", null, rt);
    }
  }

  function executeSkillState(ctx, board, actorIdx, skillId, targetIdx, rt) {
    const a = board.units[actorIdx];
    const aMeta = ctx.unitsMeta[actorIdx];
    const cfg = ctx.skills[skillId];
    const d = cfg.data || {};
    const foes = liveSideState(ctx, board, 1 - aMeta.side);

    if (rt.stats) {
      if (skillId === "direct_attack") rt.stats[actorIdx].basicCast += 1;
      else rt.stats[actorIdx].skillsCast += 1;
    }

    if (d.copy) {
      a.copied = targetIdx;
      if (ctx.unitsMeta[targetIdx].id === "trumpy") a.stores_injuries = true;
      addTag(a, "copy", 1, 1);
      if (rt.events) rt.events.push({ type: "copy", actor: actorIdx, target: targetIdx });
      return;
    }

    if (d.boxDamage) {
      addTag(a, "box", 1, d.boxDamage.value);
      a.boxes_left = 3;
      if (rt.events) rt.events.push({ type: "status", target: actorIdx, kind: "box", turns: 1 });
      return;
    }

    if (d.absorb) {
      const stored = a.stored;
      if (targetIdx >= 0 && ctx.unitsMeta[targetIdx].side === aMeta.side) {
        doHealState(ctx, board, targetIdx, stored, actorIdx, true, "absorb_heal", rt);
      } else if (targetIdx >= 0 && hasTag(board.units[targetIdx], "box")) {
        settleHitState(ctx, board, actorIdx, targetIdx, 0, { aimed: true, basic: false }, rt);
      } else if (targetIdx >= 0 && stored > 0 && !checkAvoidedState(ctx, board, actorIdx, targetIdx, { dodge: true, aimed: true, isSkill: true }, rt)) {
        const dealt = Math.ceil(resolveReflectState(ctx, board, actorIdx, targetIdx, stored, true, rt));
        applyDamageState(ctx, board, targetIdx, dealt, {
          sourceIdx: actorIdx,
          leechFrom: actorIdx,
          kind: "absorb",
          hitLog: { attacker: actorIdx, crit: false, match: "neutral" },
        }, rt);
      }
      a.stored = 0;
      return;
    }

    if (d.explosiveShield) {
      const added = addShieldState(ctx, board, actorIdx, aMeta.maxHp * d.explosiveShield.value, "explosive_shield", rt);
      addTag(a, "bomb", d.explosiveShield.turns, added);
      if (rt.events) rt.events.push({ type: "status", target: actorIdx, kind: "bomb", turns: d.explosiveShield.turns });
      return;
    }

    if (d.leafHide) {
      addTag(a, "taunt", d.taunt ? d.taunt.turns : 1, 1);
      addTag(a, "leaf_hide", d.leafHide.turns, d.leafHide.aoePower);
      if (rt.events) {
        rt.events.push({ type: "status", target: actorIdx, kind: "taunt", turns: 1 });
        rt.events.push({ type: "status", target: actorIdx, kind: "leaf_hide", turns: d.leafHide.turns });
      }
      return;
    }

    const empowered = skillId.indexOf("fox_") === 0 && d.empowered && a.charge >= 3;
    const extra = empowered ? d.empowered : {};
    if (empowered) {
      a.charge = 0;
      if (rt.events) rt.events.push({ type: "empowered", actor: actorIdx });
    }

    const groupAttack = cfg.target_type === "all" || (hasTag(a, "splash") && (skillId === "direct_attack" || skillId === "rako_evo_1"));
    let targets = groupAttack
      ? (cfg.target_team === "same" ? liveSideState(ctx, board, aMeta.side) : foes.slice())
      : [targetIdx];

    const aim = targetIdx >= 0
      ? targetIdx
      : (targets.find((j) => !hasTag(board.units[j], "stealth")) ?? (targets[0] ?? -1));

    const dmgSpec = d.damage || null;
    if (dmgSpec && dmgSpec.weight) {
      const hitsCount = rt.rng.choices([1, 2, 3], dmgSpec.weight)[0];
      targets = [];
      for (let h = 0; h < hitsCount; h++) targets.push(targetIdx);
    } else if (dmgSpec && dmgSpec.bounceModifier != null && targetIdx >= 0) {
      const bounces = Math.max(0, foes.length - 2);
      targets = [targetIdx];
      for (let b = 0; b < bounces; b++) targets.push(-2);
    } else if (skillId === "ronin_action_2") {
      const extraHits = Math.min(a.charge, 10);
      targets = [targetIdx];
      for (let b = 0; b < extraHits; b++) targets.push(-2);
    }

    let totalDealt = 0;
    let lastTarget = targetIdx;

    for (let n = 0; n < targets.length; n++) {
      let j = targets[n];
      if (j === -2) {
        const liveFoes = liveSideState(ctx, board, 1 - aMeta.side);
        const others = liveFoes.filter((x) => x !== lastTarget);
        const choices = skillId === "ronin_action_2" ? others : (others.length ? others : liveFoes);
        if (!choices.length) break;
        j = rt.rng.choice(choices);
      }
      lastTarget = j;
      const t = board.units[j];
      const tMeta = ctx.unitsMeta[j];
      if (!t || t.hp <= 0) continue;

      if (skillId === "ronin_action_2") {
        const dealt = settleHitState(ctx, board, actorIdx, j, dmgSpec.value, { aimed: j === targetIdx, basic: false }, rt);
        if (dealt != null && d.shieldModifier) {
          addShieldState(ctx, board, actorIdx, Math.floor(dealt * d.shieldModifier.value), "ronin_shield", rt);
        }
        continue;
      }

      if (skillId === "fox_grass_evo_2" && empowered) {
        if (hasTag(t, "stealth")) {
          delete t.tags.stealth;
          if (rt.events) rt.events.push({ type: "reveal", target: j });
        }
      }

      if (dmgSpec) {
        const mult = (1 + (extra.value || 0)) * Math.pow(1 + (dmgSpec.bounceModifier || 0), n);
        const power = dmgSpec.value * mult;
        const hpBefore = t.hp;
        const dealt = settleHitState(ctx, board, actorIdx, j, power, { aimed: j === aim, basic: skillId === "direct_attack" }, rt);
        if (dealt == null) {
          if (dmgSpec.bounceModifier != null) break;
          continue;
        }
        totalDealt += dealt;
        if (skillId === "fox_evo_1") a.charge = Math.min(3, a.charge + 1);
        if (d.bloodthirst) {
          const basis = (skillId === "karu_action0" || skillId === "karu_action1") ? dealt : (hpBefore - t.hp);
          doHealState(ctx, board, actorIdx, basis * d.bloodthirst.value, actorIdx, false, "bloodthirst", rt);
        }
      } else if (skillId === "zoomba_evo_2") {
        if (hasTag(t, "box") || checkAvoidedState(ctx, board, actorIdx, j, { dodge: true, aimed: true, isSkill: true }, rt)) continue;
      }

      if (t.hp <= 0 || (dmgSpec && hasTag(t, "protected"))) continue;

      const merged = Object.assign({}, d, extra);
      const firstStunOnly = Boolean(d.firstStun || skillId === "chomp_evo_1" || skillId === "yutu_action0");

      const statusMap = [
        ["stun", "stun"],
        ["blind", "blind"],
        ["silence", "silence"],
        ["curse", "healToDamage"],
        ["wound", "healReduction"],
        ["stealth", "stealth"],
        ["splash", "targetAllBuff"],
        ["weaken", "damageDebuff"],
        ["defense", "defenceDebuff"],
        ["taunt", "taunt"],
        ["damage_reduce", "damageReduce"],
      ];
      for (let s = 0; s < statusMap.length; s++) {
        const [kind, field] = statusMap[s];
        if (!merged[field]) continue;
        if (kind === "stun" && n > 0 && firstStunOnly) continue;
        const spec = merged[field];
        let val = kind === "curse" ? ["source", actorIdx] : (spec.value !== undefined ? spec.value : 1);
        if (kind === "defense" && skillId === "niska_action0") {
          const cur = t.tags.defense;
          val = Math.max(-0.8, (cur ? cur[1] : 0) + val);
        }
        addTag(t, kind, spec.turns || 1, val);
        if (rt.events) {
          rt.events.push({ type: "status", target: j, kind, turns: spec.turns || 1, value: kind === "curse" ? 1 : val });
        }
      }

      if (d.dispel) dispelUnitState(ctx, board, j, null, rt);
      if (d.stealBuffs) dispelUnitState(ctx, board, j, actorIdx, rt);
      if (merged.reveal && hasTag(t, "stealth")) {
        delete t.tags.stealth;
        if (rt.events) rt.events.push({ type: "reveal", target: j });
      }
      if (merged.burn) {
        addTag(t, "burn", merged.burn.turns, [actorIdx, "power", merged.burn.value]);
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "burn", turns: merged.burn.turns });
      }
      if (d.reflect) {
        addTag(t, "reflect", d.reflect.turns || 1, d.reflect.value);
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "reflect", turns: d.reflect.turns || 1, value: d.reflect.value });
      }
      if (d.bloodthirst && !dmgSpec) {
        addTag(t, "leech", 1, d.bloodthirst.value);
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "leech", turns: 1, value: d.bloodthirst.value });
      }
      if (d.heal) {
        doHealState(ctx, board, j, aMeta.maxHp * d.heal.value, actorIdx, true, "skill_heal", rt);
      }
      if (d.cleanse) {
        cleanseUnitState(ctx, board, j, rt);
      }
      if (d.healOvertime) {
        addTag(t, "hot", d.healOvertime.turns, [actorIdx, tMeta.maxHp * d.healOvertime.value]);
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "hot", turns: d.healOvertime.turns });
      }
      if (d.blockShield) {
        addTag(t, "block", -1, d.blockShield.value || 0);
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "block", turns: -1 });
      } else if (d.shield) {
        addShieldState(ctx, board, j, tMeta.maxHp * d.shield.value, skillId, rt);
      }
      if (d.thorns) {
        addTag(t, "thorns", -1, d.thorns);
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "thorns", turns: -1 });
      }
      if (d.shieldAttackBuff) {
        t.shield_buffs += 1;
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "shield_attack", turns: -1, value: d.shieldAttackBuff });
      }
      if (d.damageBuff) {
        addTag(t, "attack", d.damageBuff.turns || 1, d.damageBuff.value);
        if (rt.events) rt.events.push({ type: "status", target: j, kind: "attack", turns: d.damageBuff.turns || 1, value: d.damageBuff.value });
      }
    }

    if (skillId === "ronin_action_2") a.charge = 0;
    if (d.damageToShield && totalDealt > 0) {
      addShieldState(ctx, board, actorIdx, Math.floor(totalDealt * d.damageToShield), skillId, rt);
    }
  }

  /**
   * Mutate `board` in-place through one complete turn + end-of-turn aging + round-start +
   * next actor BeginTurn tick. Used verbatim by BOTH real match settlement AND Expectimax!
   */
  function stepTurn(ctx, board, move, rng, stats, events, roundEvents) {
    const actingIdx = board.actor;
    const u = board.units[actingIdx];
    const preTags = Object.assign({}, u.tags);
    const rt = { rng, stats: stats || null, events: events || null, inSkillCast: false };

    const cdKeys = Object.keys(u.cd);
    for (let c = 0; c < cdKeys.length; c++) {
      u.cd[cdKeys[c]] -= 1;
      if (u.cd[cdKeys[c]] <= 0) delete u.cd[cdKeys[c]];
    }

    if (move.skill !== "pass") {
      rt.inSkillCast = move.skill !== "direct_attack";
      try {
        executeSkillState(ctx, board, actingIdx, move.skill, move.target, rt);
      } finally {
        rt.inSkillCast = false;
      }
      const cdVal = (ctx.skills[move.skill] && ctx.skills[move.skill].cd) || 0;
      if (cdVal > 0 && !(ctx.skills[move.skill].data && ctx.skills[move.skill].data.absorb)) {
        u.cd[move.skill] = cdVal;
      }
    } else if (preTags.leaf_hide && !preTags.stun) {
      // Fall Back (LeafPile): auto-rises on Moku's next turn, hitting all enemies
      // with fixed 70 power (can Crit 2x!) and completely replacing Moku's normal action.
      delete u.tags.leaf_hide;
      const foes = liveSideState(ctx, board, 1 - ctx.unitsMeta[actingIdx].side);
      const risePower = preTags.leaf_hide[1] || 70;
      if (rt.events) rt.events.push({ type: "leaf_ambush", source: actingIdx, count: foes.length });
      rt.inSkillCast = true;
      try {
        for (let f = 0; f < foes.length; f++) {
          if (u.hp <= 0) break;
          if (board.units[foes[f]].hp > 0) {
            settleHitState(ctx, board, actingIdx, foes[f], risePower, { aimed: false, basic: false, canCrit: true }, rt);
          }
        }
      } finally {
        rt.inSkillCast = false;
      }
    } else if (rt.events) {
      rt.events.push({ type: "stun_skip", actor: actingIdx });
    }

    // End-of-turn aging ONLY for tags present before this action
    tickUnitState(ctx, board, actingIdx, "end", preTags, rt);

    for (let i = 0; i < board.units.length; i++) board.units[i].damage_this_turn = 0;

    const keepTurn = Boolean(ctx.skills[move.skill] && ctx.skills[move.skill].data && ctx.skills[move.skill].data.copy && u.hp > 0);
    if (!keepTurn && checkWinnerState(ctx, board) === null) {
      const cursor = board.turn_order.indexOf(actingIdx);
      const len = board.turn_order.length;
      for (let step = 1; step <= len; step++) {
        const pos = (cursor + step) % len;
        if (pos === 0) {
          board.round_num += 1;
          rt.events = roundEvents || null;
          runRoundStartState(ctx, board, rt);
          if (checkWinnerState(ctx, board) !== null) break;
        }
        const nextIdx = board.turn_order[pos];
        if (board.units[nextIdx].hp > 0) {
          rt.events = roundEvents || null;
          tickUnitState(ctx, board, nextIdx, "begin", null, rt);
          if (board.units[nextIdx].hp > 0 || checkWinnerState(ctx, board) !== null) {
            board.actor = nextIdx;
            break;
          }
        }
      }
    }
    return board;
  }

  /* ---------- Web Expectimax EncounterAdapter (with 4-State Perspective Flip) ---------- */
  function createWebExpectimaxAdapter(ctx, board, perspectiveFlip, opts) {
    const flip = Boolean(perspectiveFlip);
    const o = opts || {};
    const sides = ctx.unitsMeta.map((m) => (flip ? 1 - m.side : m.side));
    const maximum = ctx.unitsMeta.map((m) => m.maxHp);
    const kits = ctx.unitsMeta.map((m) => m.kit);
    const profiles = ctx.unitsMeta.map((m) => ({
      level: m.level,
      visual: m.id,
      pvp: true,
      native_effects: m.gear.lethalSave > 0 ? [{ effectId: "KillShield" }] : [],
    }));

    return {
      sides,
      maximum,
      profiles,
      kits,
      cfg: ctx.cfgMap,
      turnOrder: board.turn_order,
      initial: board,
      remainingWaves: 0,
      totalWaves: 1,
      distributionCap: o.distributionCap != null ? o.distributionCap : WEB_DISTRIBUTION_CAP,
      sampledDraws: o.sampledDraws != null ? o.sampledDraws : WEB_SAMPLED_DRAWS,
      maxTransitions: o.maxTransitions != null ? o.maxTransitions : WEB_MAX_TRANSITIONS,
      basicEdges: null,
      roninEdges: null,

      // Preserve exact 4-state contract: null (ongoing), 0 (draw), +1 (acting-side win), -1 (acting-side loss).
      terminal(b) {
        const result = checkWinnerState(ctx, b);
        if (result === null || result === 0) return result;
        return flip ? -result : result;
      },

      form(b, i) {
        return effectiveFormState(ctx, b, i);
      },

      candidates(b) {
        const raw = legalActionsState(ctx, b);
        const actor = b.actor;
        const out = [];
        for (let i = 0; i < raw.length; i++) {
          const m = raw[i];
          if (m.skill === "trumpy_evo_2" && !b.units[actor].stored) continue;
          out.push([m.skill, m.target]);
        }
        return out.length ? out : raw.map((m) => [m.skill, m.target]);
      },

      advance(b, action, rng) {
        const child = b.fork();
        return stepTurn(ctx, child, { skill: action[0], target: action[1] }, rng, null, null, null);
      },

      hitProfile(b, i, j) {
        const calc = computeRawHitState(ctx, b, i, j, 95, true);
        const crt = ctx.unitsMeta[i].crt;
        return {
          normal: calc.normal,
          critical: 2 * calc.normal,
          mean_if_landed_estimate: calc.normal * (1 + crt),
        };
      },

      burnTickDamage(b, j) {
        const u = b.units[j];
        if (!u.hp) return 0.0;
        let total = 0.0;
        const keys = Object.keys(u.tags);
        for (let k = 0; k < keys.length; k++) {
          if (tagKind(keys[k]) !== "burn") continue;
          const [turns, val] = u.tags[keys[k]];
          if (turns < 0) continue;
          const srcIdx = Array.isArray(val) ? val[0] : j;
          const power = Array.isArray(val) ? val[2] : val;
          total += computeRawHitState(ctx, b, srcIdx, j, power, false).normal;
        }
        return total;
      },

      healingAmount(b, j, base) {
        return healingAmountState(ctx, b, j, base);
      },

      cleanse(b, j) {
        cleanseUnitState(ctx, b, j, null);
      },
    };
  }

  function resolveSearchCore() {
    if (typeof globalThis !== "undefined" && globalThis.ZeeExpectimaxCore) {
      return globalThis.ZeeExpectimaxCore;
    }
    if (typeof require === "function") {
      return require("./battle-sim-search.js");
    }
    return null;
  }

  function pickExpectimaxAction(ctx, board, matchSeed, turnNum, opts) {
    const SearchCore = resolveSearchCore();
    if (!SearchCore) throw new Error("ZeeExpectimaxCore is not loaded");
    const actorSide = ctx.unitsMeta[board.actor].side;
    const adapter = createWebExpectimaxAdapter(ctx, board, actorSide === 1, opts);
    const rows = SearchCore.search(adapter, board, {
      policy: {
        expectationNodes: (opts && opts.nodes != null) ? opts.nodes : WEB_EXPECTIMAX_NODES,
        maxSteps: (opts && opts.maxSteps != null) ? opts.maxSteps : WEB_EXPECTIMAX_MAX_STEPS,
        returns: 2,
        averageBasics: false,
        optimized: true,
        opponent: new SearchCore.OpponentPolicy(null),
        replyWidth: 2,
        tactics: true,
        seed: String(matchSeed) + ":" + String(turnNum),
      },
      deadline: (opts && opts.deadline !== undefined) ? opts.deadline : null,
    });
    if (!rows.length) {
      const moves = legalActionsState(ctx, board);
      return { move: moves[0] || { skill: "pass", target: board.actor }, rows };
    }
    return {
      move: { skill: rows[0].action[0], target: rows[0].action[1] },
      rows,
    };
  }

  /* ---------- Legacy AI View Adapter (Zero Change to battle-sim-ai.js) ---------- */
  function buildAiUnitsView(ctx, board) {
    return board.units.map((u, idx) => {
      const meta = ctx.unitsMeta[idx];
      const tagsArr = [];
      const keys = Object.keys(u.tags);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const kind = tagKind(k);
        const [turns, val] = u.tags[k];
        if (kind === "burn" && Array.isArray(val)) {
          tagsArr.push({ kind, turns, value: val[2], source: val[0] });
        } else if (kind === "curse" && Array.isArray(val)) {
          tagsArr.push({ kind, turns, value: 1, source: val[1] });
        } else if (kind === "hot" && Array.isArray(val)) {
          tagsArr.push({ kind, turns, value: val[1], source: val[0] });
        } else {
          tagsArr.push({ kind, turns, value: val, source: null });
        }
      }
      return {
        idx,
        side: meta.side,
        id: meta.id,
        role: meta.role,
        maxHp: meta.maxHp,
        hp: u.hp,
        shield: u.shield,
        gear: meta.gear,
        crt: meta.crt,
        charge: u.charge,
        stored: u.stored,
        shieldBuffs: u.shield_buffs,
        damageThisTurn: u.damage_this_turn,
        tags: tagsArr,
      };
    });
  }

  function aiHasTag(u, kind) {
    for (let i = 0; i < u.tags.length; i++) if (u.tags[i].kind === kind) return true;
    return false;
  }
  function aiGetTag(u, kind) {
    for (let i = 0; i < u.tags.length; i++) if (u.tags[i].kind === kind) return u.tags[i];
    return null;
  }
  function aiSumTag(u, kind) {
    let s = 0;
    for (let i = 0; i < u.tags.length; i++) if (u.tags[i].kind === kind) s += Number(u.tags[i].value) || 0;
    return s;
  }

  function snapshotBoardUnits(ctx, board) {
    return board.units.map((u, idx) => {
      const meta = ctx.unitsMeta[idx];
      const tagsList = [];
      const keys = Object.keys(u.tags);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const kind = tagKind(k);
        const [turns, val] = u.tags[k];
        if (kind === "leech" && turns < 0) continue;
        tagsList.push({ kind, turns, value: typeof val === "number" ? val : undefined });
      }
      return {
        idx,
        side: meta.side,
        hp: u.hp,
        maxHp: meta.maxHp,
        shield: u.shield,
        alive: u.hp > 0,
        charge: u.charge,
        stored: u.stored,
        shatterBonus: u.shatter_bonus,
        cd: Object.assign({}, u.cd),
        tags: tagsList,
      };
    });
  }

  function makeUnitStats() {
    return {
      dmgDealt: 0,
      dmgTaken: 0,
      healingDone: 0,
      shieldGained: 0,
      kills: 0,
      crits: 0,
      dodges: 0,
      skillsCast: 0,
      basicCast: 0,
      lethalSaves: 0,
      shatters: 0,
    };
  }

  /* ---------- Main Match Simulator ---------- */
  function simulateMatch(config, zeesData, simData, elementsData, options) {
    const opts = options || {};
    const recordLog = Boolean(opts.recordLog);
    const seed = opts.seed != null ? opts.seed : 1000;
    const rng = createRng(seed);

    const { ctx, initialBoard } = createMatchContext(config, zeesData, simData, elementsData, rng);
    if (ctx.unitsMeta.length < 2) {
      return { winner: 0, rounds: 0, turns: 0, seed, units: [], log: [] };
    }

    const board = initialBoard;
    const stats = ctx.unitsMeta.map(() => makeUnitStats());
    const aiMod = (typeof globalThis !== "undefined" && globalThis.ZeeBattleAI)
      || (typeof require === "function" ? require("./battle-sim-ai.js") : null);

    const log = [];
    let turns = 0;

    if (recordLog) {
      log.push({
        step: 0,
        round: 1,
        kind: "start",
        queue: board.turn_order.slice(),
        events: [],
        snapshot: snapshotBoardUnits(ctx, board),
      });
    }

    while (turns < MAX_ACTIONS && checkWinnerState(ctx, board) === null) {
      const u = board.units[board.actor];
      if (u.hp <= 0) {
        const curPos = board.turn_order.indexOf(board.actor);
        let found = -1;
        for (let step = 1; step <= board.turn_order.length; step++) {
          const nextIdx = board.turn_order[(curPos + step) % board.turn_order.length];
          if (board.units[nextIdx].hp > 0) { found = nextIdx; break; }
        }
        if (found < 0) break;
        board.actor = found;
        continue;
      }

      turns += 1;
      const actingIdx = board.actor;
      const actorSide = ctx.unitsMeta[actingIdx].side;
      const sidePolicy = (ctx.sideConfigs[actorSide] && ctx.sideConfigs[actorSide].ai) || "auto";
      const moves = legalActionsState(ctx, board);

      let move;
      if (moves.length === 1) {
        move = moves[0];
      } else if (sidePolicy === "expectimax") {
        move = pickExpectimaxAction(ctx, board, seed, turns, opts.expectimaxOpts).move;
      } else if (aiMod && typeof aiMod.pickAction === "function") {
        const aiUnits = buildAiUnitsView(ctx, board);
        move = aiMod.pickAction({
          actorIdx: actingIdx,
          policy: sidePolicy,
          moves,
          units: aiUnits,
          skills: ctx.skills,
          turnOrder: board.turn_order,
          round: board.round_num,
          sideGear: ctx.sideGear,
          rng,
          computeRawHit: (aIdx, tIdx, power, isBasic) => computeRawHitState(ctx, board, aIdx, tIdx, power, isBasic),
          hasTag: aiHasTag,
          getTag: aiGetTag,
          sumTag: aiSumTag,
          liveSide: (side) => liveSideState(ctx, board, side),
        });
      } else {
        move = rng.choice(moves);
      }

      const stepRound = board.round_num;
      const turnEvents = recordLog ? [] : null;
      const roundEvents = recordLog ? [] : null;

      stepTurn(ctx, board, move, rng, stats, turnEvents, roundEvents);

      if (recordLog) {
        log.push({
          step: turns,
          round: stepRound,
          nextRound: board.round_num,
          kind: "turn",
          actor: actingIdx,
          side: actorSide,
          skill: move.skill,
          target: move.target,
          events: turnEvents,
          roundEvents,
          snapshot: snapshotBoardUnits(ctx, board),
        });
      }
    }

    const winner = checkWinnerState(ctx, board) ?? 0;
    const teamStats = [0, 1].map((side) => {
      let alive = 0;
      let total = 0;
      let hp = 0;
      let maxHp = 0;
      let shield = 0;
      for (let i = 0; i < board.units.length; i++) {
        if (ctx.unitsMeta[i].side !== side) continue;
        total += 1;
        if (board.units[i].hp > 0) alive += 1;
        hp += board.units[i].hp;
        maxHp += ctx.unitsMeta[i].maxHp;
        shield += board.units[i].shield;
      }
      return {
        alive,
        total,
        hp,
        maxHp,
        hpPct: maxHp ? Math.round((hp / maxHp) * 1000) / 10 : 0,
        shield,
      };
    });

    const highlights = {
      lethalSaves: stats.reduce((s, x) => s + x.lethalSaves, 0),
      shatters: stats.reduce((s, x) => s + x.shatters, 0),
      crits: stats.reduce((s, x) => s + x.crits, 0),
      dodges: stats.reduce((s, x) => s + x.dodges, 0),
    };

    return {
      winner,
      rounds: board.round_num,
      turns,
      seed,
      teamStats,
      highlights,
      units: ctx.unitsMeta.map((m, i) => ({
        idx: m.idx,
        side: m.side,
        id: m.id,
        name: m.name,
        stage: m.stage,
        level: m.level,
        element: m.element,
        role: m.role,
        maxHp: m.maxHp,
        hp: board.units[i].hp,
        shield: board.units[i].shield,
        alive: board.units[i].hp > 0,
        spd: m.baseSpd,
        crt: m.crt,
        stats: stats[i],
      })),
      log,
    };
  }

  /* ---------- Batch Simulator (Fast, Compact, Deterministic Replay on Demand) ---------- */
  function wilsonCI(wins, n) {
    if (!n) return [0, 0];
    const z = 1.96;
    const p = wins / n;
    const denom = 1 + (z * z) / n;
    const center = (p + (z * z) / (2 * n)) / denom;
    const margin = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
    return [Math.max(0, center - margin), Math.min(1, center + margin)];
  }

  function aggregateMatches(matchResults, baseSeed) {
    const n = matchResults.length;
    let winsA = 0;
    let winsB = 0;
    let draws = 0;
    let totalTurns = 0;
    let totalRounds = 0;
    let minTurns = Infinity;
    let maxTurns = 0;
    let aWinAliveSum = 0;
    let bWinAliveSum = 0;
    let aWinHpPctSum = 0;
    let bWinHpPctSum = 0;
    const unitAgg = [];
    const matches = [];

    for (let i = 0; i < n; i++) {
      const item = matchResults[i];
      const res = item.res || item;
      const index = item.index != null ? item.index : (i + 1);
      if (res.winner === 1) {
        winsA += 1;
        aWinAliveSum += res.teamStats[0].alive;
        aWinHpPctSum += res.teamStats[0].hpPct;
      } else if (res.winner === -1) {
        winsB += 1;
        bWinAliveSum += res.teamStats[1].alive;
        bWinHpPctSum += res.teamStats[1].hpPct;
      } else {
        draws += 1;
      }
      totalTurns += res.turns;
      totalRounds += res.rounds;
      if (res.turns < minTurns) minTurns = res.turns;
      if (res.turns > maxTurns) maxTurns = res.turns;

      for (let u = 0; u < res.units.length; u++) {
        const ru = res.units[u];
        if (!unitAgg[u]) {
          unitAgg[u] = {
            idx: ru.idx, side: ru.side, id: ru.id, name: ru.name, stage: ru.stage, level: ru.level, element: ru.element,
            dmgDealt: 0, dmgTaken: 0, healingDone: 0, shieldGained: 0, kills: 0, survived: 0, crits: 0, dodges: 0,
          };
        }
        unitAgg[u].dmgDealt += ru.stats.dmgDealt;
        unitAgg[u].dmgTaken += ru.stats.dmgTaken;
        unitAgg[u].healingDone += ru.stats.healingDone;
        unitAgg[u].shieldGained += ru.stats.shieldGained;
        unitAgg[u].kills += ru.stats.kills;
        unitAgg[u].survived += ru.alive ? 1 : 0;
        unitAgg[u].crits += ru.stats.crits;
        unitAgg[u].dodges += ru.stats.dodges;
      }

      matches.push({
        index,
        seed: res.seed,
        winner: res.winner,
        rounds: res.rounds,
        turns: res.turns,
        aAlive: res.teamStats[0].alive,
        aTotal: res.teamStats[0].total,
        aHpPct: res.teamStats[0].hpPct,
        bAlive: res.teamStats[1].alive,
        bTotal: res.teamStats[1].total,
        bHpPct: res.teamStats[1].hpPct,
        highlights: res.highlights,
      });
    }

    matches.sort((a, b) => a.index - b.index);
    return {
      count: n,
      baseSeed,
      winsA,
      winsB,
      draws,
      winRateA: n ? winsA / n : 0,
      winRateB: n ? winsB / n : 0,
      drawRate: n ? draws / n : 0,
      ciA: wilsonCI(winsA, n),
      ciB: wilsonCI(winsB, n),
      avgTurns: n ? totalTurns / n : 0,
      avgRounds: n ? totalRounds / n : 0,
      minTurns: minTurns === Infinity ? 0 : minTurns,
      maxTurns,
      avgAliveOnWinA: winsA ? aWinAliveSum / winsA : 0,
      avgAliveOnWinB: winsB ? bWinAliveSum / winsB : 0,
      avgHpPctOnWinA: winsA ? aWinHpPctSum / winsA : 0,
      avgHpPctOnWinB: winsB ? bWinHpPctSum / winsB : 0,
      unitStats: unitAgg.map((a) => ({
        idx: a.idx,
        side: a.side,
        id: a.id,
        name: a.name,
        stage: a.stage,
        level: a.level,
        element: a.element,
        avgDmg: Math.round(a.dmgDealt / n),
        avgTaken: Math.round(a.dmgTaken / n),
        avgHeal: Math.round(a.healingDone / n),
        avgShield: Math.round(a.shieldGained / n),
        avgKills: Math.round((a.kills / n) * 100) / 100,
        survivalRate: a.survived / n,
      })),
      matches,
    };
  }

  function runBatch(config, zeesData, simData, elementsData, count, baseSeed) {
    const n = Math.max(1, Math.min(1000, Math.round(Number(count) || 1)));
    const seed0 = Number.isFinite(Number(baseSeed)) ? Math.round(Number(baseSeed)) : 1000;
    const results = new Array(n);
    for (let i = 0; i < n; i++) {
      results[i] = {
        index: i + 1,
        res: simulateMatch(config, zeesData, simData, elementsData, { seed: seed0 + i, recordLog: false }),
      };
    }
    return aggregateMatches(results, seed0);
  }

  /* ---------- Solo World Boss (Mulcher) Quick-Battle Relay Engine (1-5 Zees) ---------- */
  const WB_MAX_ROUNDS = 120;

  function buildWorldBossPanel(bossCfg) {
    const b = bossCfg || {};
    const hp = Number(b.hp) || 120000;
    const atk = Number(b.atk) || 850;
    const def = Number(b.def) || 300;
    const basicDodge = b.basic_dodge != null ? Number(b.basic_dodge) : 0.15;
    const critRate = b.crit_rate != null ? Number(b.crit_rate) : 0.0;
    return {
      base: { level: b.level || 70, stage: "boss", estimated: false, hp, dmg: atk, def, crt: basicDodge, spd: 200 },
      traits: { hpPct: 0, dmgPct: 0, defPct: 0, crtPct: 0, spdFlat: 0 },
      gearFlat: { hp: 0, dmg: 0, def: 0, crt: 0, spd: 0 },
      gearPct: { hp: 0, dmg: 0, def: 0, crt: 0, spd: 0 },
      defenderPct: 0,
      tamingPct: 0,
      birdPct: 0,
      elemBonusActive: false,
      elemOpeningPct: 0,
      ninaOpenDmg: 0,
      ninaOpenDef: 0,
      final: { hp, dmg: atk, openingDmg: atk, def, openingDef: def, crt: basicDodge, bossCritRate: critRate, spd: 200, executeDmg: null },
      pools: { dmgBaseFlat: atk, dmgStaticPct: 0, defBaseFlat: def, defStaticPct: 0, spdBaseFlat: 200, spdStaticMult: 1 },
    };
  }

  function simulateWorldBossMatch(config, zeesData, simData, elementsData, opts) {
    const o = opts || {};
    const seed = o.seed != null ? o.seed : 2026;
    const recordLog = Boolean(o.recordLog);
    const rng = createRng(seed);

    const zeesById = {};
    for (let i = 0; i < zeesData.species.length; i++) zeesById[zeesData.species[i].id] = zeesData.species[i];
    const elemTable = buildElementTable(elementsData);
    const elemFactors = simData.element_factors || { strong: 1.1435, neutral: 1.0, weak: 0.8819 };
    const skills = simData.skills;
    const wbCfg = simData.world_boss || {
      id: "mulcher", name_en: "Mulcher", name_zh: "莫彻尔 Mulcher",
      level: 70, element: "Grass", hp: 120000, atk: 850, def: 300,
      basic_dodge: 0.15, crit_rate: 0.0, immune_stun: true, immune_silence: true,
      moves: { fall_season: { power: 50 }, flatten: { power: 300 } },
    };

    const sc = config.sideA || {};
    const roster = (sc.team || []).slice(0, 5);
    const teamElems = roster.map((u) => (zeesById[u.id] ? zeesById[u.id].element : "Neutral"));
    const gearEval = evalEquipment(sc.gear || {}, teamElems, simData);
    const tamingPct = Math.max(0, Number(config.tamingPct != null ? config.tamingPct : 0.1));
    const swapPolicy = config.wbSwapPolicy || "pacha_80";
    const aiMode = sc.ai || "auto";

    const unitsMeta = [];
    const units = [];
    const nameCounts = {};
    for (let r = 0; r < roster.length; r++) nameCounts[roster[r].id] = (nameCounts[roster[r].id] || 0) + 1;
    const seenCount = {};

    for (let r = 0; r < roster.length; r++) {
      const slotSpec = roster[r];
      const zee = zeesById[slotSpec.id];
      const kitInfo = simData.species_kits[slotSpec.id];
      if (!zee || !kitInfo) continue;
      const lv = Math.max(1, Math.min(99, Math.round(Number(slotSpec.level) || 99)));
      const panel = computeUnitPanel(zee, kitInfo, lv, slotSpec.traits || [], gearEval, {
        defenderBonus: false,
        tamingPct,
        ninaStart: sc.ninaStart || "dmg",
        traitCurve: simData.trait_levels,
      });
      seenCount[slotSpec.id] = (seenCount[slotSpec.id] || 0) + 1;
      const suffix = nameCounts[slotSpec.id] > 1 ? " " + String.fromCharCode(64 + seenCount[slotSpec.id]) : "";
      const displayName = (lv >= 51 && zee.evo2 && zee.evo2 !== zee.name ? zee.evo2 : zee.name) + suffix;
      const kit = (lv >= 51 || kitInfo.single_stage) ? kitInfo.evo2.slice() : kitInfo.evo1.slice();
      const innate = kitInfo.innate || [];

      const meta = {
        idx: unitsMeta.length,
        side: 0,
        slotInTeam: r,
        id: slotSpec.id,
        name: displayName,
        stage: panel.base.stage,
        level: lv,
        element: normElement(zee.element),
        role: zee.role,
        kit,
        innate,
        panel,
        gear: gearEval.flags,
        ninaStart: sc.ninaStart || "dmg",
        maxHp: panel.final.hp,
        crt: panel.final.crt,
        baseSpd: panel.final.spd,
      };
      unitsMeta.push(meta);
      const su = new SimUnit(panel.final.hp, innate.indexOf("injury_store") >= 0);
      if (gearEval.flags.lifesteal > 0) addTag(su, "leech", -1, gearEval.flags.lifesteal);
      if (gearEval.flags.lethalSave > 0) addTag(su, "kill_shield", -1, gearEval.flags.lethalSave);
      units.push(su);
    }

    const playerCount = units.length;
    const bossIdx = playerCount;
    const bossPanel = buildWorldBossPanel(wbCfg);
    const bossMeta = {
      idx: bossIdx,
      side: 1,
      slotInTeam: 0,
      id: "mulcher",
      name: wbCfg.name_en || "Mulcher",
      stage: "boss",
      level: wbCfg.level || 70,
      element: normElement(wbCfg.element || "Grass"),
      role: "Boss",
      kit: ["fall_season", "flatten"],
      innate: ["no_stun", "no_silence"],
      panel: bossPanel,
      gear: {
        lifesteal: 0, maxHitCap: 0, shatter: null, moreHeal: 0, overflowShield: 0, moreShield: 0,
        roundCdReset: 0, lowHpExecute: null, basicPierce: 0, spiritBounce: null, noDodge: false,
        switchStats: null, hpEqualize: false, roundGrowth: [], lethalSave: 0, elemHpDmg: null,
        missingHpLifesteal: null, abilityDodge: 0, maxStackPulse: 0, uniqueElemsDmg: 0,
      },
      ninaStart: "dmg",
      maxHp: bossPanel.final.hp,
      crt: bossPanel.final.crt,
      bossCritRate: bossPanel.final.bossCritRate,
      baseSpd: 200,
    };
    unitsMeta.push(bossMeta);
    units.push(new SimUnit(bossMeta.maxHp, false));

    const ctx = {
      config,
      sideConfigs: [sc, { ai: "boss" }],
      sideGear: [gearEval, { flags: bossMeta.gear }],
      skills,
      cfgMap: buildCfgMap(skills),
      elemTable,
      elemFactors,
      unitsMeta,
      hasSpeedGrowth: false,
    };
    const board = new SimBoard(units, 0, [0, bossIdx], 1);

    const stats = unitsMeta.map((m) => ({
      idx: m.idx, side: m.side, id: m.id, name: m.name, stage: m.stage, level: m.level, element: m.element,
      dmgDealt: 0, directDmg: 0, burnDmg: 0, reflectDmg: 0, dmgTaken: 0, healingDone: 0, shieldGained: 0,
      kills: 0, crits: 0, dodges: 0, skillsCast: 0, basicCast: 0, shatters: 0, lethalSaves: 0, roundsActive: 0,
    }));

    function livePlayers() {
      const res = [];
      for (let i = 0; i < playerCount; i++) if (board.units[i].hp > 0) res.push(i);
      return res;
    }

    // Score each player Zee for top-carry / swap priority
    function scoreCarryEv(i, isHealthy) {
      const m = unitsMeta[i];
      const u = board.units[i];
      if (u.hp <= 0) return -1;
      const fl = m.gear;
      const pacha = (fl.elemHpDmg && fl.elemHpDmg.element === m.element && isHealthy) ? fl.elemHpDmg.dmgBonus : 0;
      const A = m.panel.pools.dmgBaseFlat * Math.max(0.05, 1 + m.panel.pools.dmgStaticPct + pacha);
      const B = bossMeta.panel.pools.defBaseFlat;
      const match = elemTable[m.element + "/" + bossMeta.element] || "neutral";
      const calc = calcPowerDamage(A, B, 95, match, elemFactors);
      // Small penalty for non-damaging idle skills like chaka_evo_2
      const idlePenalty = m.kit.indexOf("chaka_evo_2") >= 0 ? 0.88 : 1.0;
      return calc.raw * (1 + m.crt) * idlePenalty;
    }

    const carryScores = [];
    let maxCarryScore = 0;
    for (let i = 0; i < playerCount; i++) {
      const scVal = scoreCarryEv(i, true);
      carryScores.push(scVal);
      if (scVal > maxCarryScore) maxCarryScore = scVal;
    }

    let activeIdx = 0;
    let baitReturnIdx = null;
    let swaps = 0;
    let pachaEligibleRounds = 0;
    let pachaActiveRounds = 0;
    let flattenTaken = 0;
    let killPhase = null;
    let roundsPlayed = 0;

    const log = [];
    const highlights = [];
    function snapshotAll() {
      return board.units.map((u, i) => ({
        idx: i,
        side: unitsMeta[i].side,
        hp: u.hp,
        maxHp: unitsMeta[i].maxHp,
        shield: u.shield,
        alive: u.hp > 0,
        active: i === activeIdx || i === bossIdx,
        charge: u.charge,
        stored: u.stored,
        shatterBonus: u.shatter_bonus,
        cd: Object.assign({}, u.cd),
        tags: Object.keys(u.tags).map((k) => ({ kind: tagKind(k), turns: u.tags[k][0] })),
      }));
    }
    if (recordLog) {
      log.push({ step: 0, round: 0, kind: "start", queue: [0, bossIdx], activeIdx, snapshot: snapshotAll() });
    }

    function pickBossSwap(roundNum, events) {
      const alive = livePlayers();
      if (!alive.length) return -1;
      const fl = gearEval.flags;
      const pachaThreshold = fl.elemHpDmg ? fl.elemHpDmg.hpNeeded : 0.80;
      const isFlattenRound = roundNum % 3 === 0;

      // Mandatory replacement if active is KO
      if (board.units[activeIdx].hp <= 0) {
        let next = alive.find((i) => board.units[i].hp > pachaThreshold * unitsMeta[i].maxHp);
        if (next == null) next = alive[0];
        const prev = activeIdx;
        activeIdx = next;
        baitReturnIdx = null;
        if (events) events.push({ type: "wb_swap", from: prev, to: activeIdx, reason: "ko_replace" });
        return activeIdx;
      }

      if (swapPolicy === "none" || alive.length <= 1) return activeIdx;

      const curU = board.units[activeIdx];
      const curM = unitsMeta[activeIdx];
      const curRatio = curU.hp / curM.maxHp;
      const curHealthy = curRatio > pachaThreshold;
      const curIsTop = carryScores[activeIdx] >= maxCarryScore * 0.92;

      // Flatten-shield return: after bait soaked Flatten, bring healthy carry back immediately
      if (swapPolicy === "flatten_shield" && !isFlattenRound && baitReturnIdx != null && baitReturnIdx !== activeIdx) {
        const retU = board.units[baitReturnIdx];
        const retM = unitsMeta[baitReturnIdx];
        if (retU.hp > 0 && retU.hp > pachaThreshold * retM.maxHp) {
          const prev = activeIdx;
          activeIdx = baitReturnIdx;
          baitReturnIdx = null;
          swaps += 1;
          if (events) events.push({ type: "wb_swap", from: prev, to: activeIdx, reason: "flatten_return" });
          return activeIdx;
        }
        baitReturnIdx = null;
      }

      // Flatten-shield bait: before telegraphed Flatten, protect healthy top carry with a high-HP chipped or non-top Zee
      if (swapPolicy === "flatten_shield" && isFlattenRound && curHealthy && curIsTop) {
        // Estimate Flatten hit on active Zee to see if it would break Pacha threshold
        const estFlat = calcPowerDamage(
          bossMeta.panel.pools.dmgBaseFlat,
          dynamicDefState(ctx, board, activeIdx, 0),
          (wbCfg.moves && wbCfg.moves.flatten && wbCfg.moves.flatten.power) || 300,
          elemTable[bossMeta.element + "/" + curM.element] || "neutral",
          elemFactors
        ).normal;
        if (curU.hp - estFlat <= pachaThreshold * curM.maxHp) {
          // Prefer chipped alive Zee with enough HP to survive Flatten, or lowest-carry alive bench Zee
          const baits = alive.filter((i) => i !== activeIdx && board.units[i].hp > estFlat + 300);
          if (baits.length) {
            baits.sort((a, b) => {
              const aChipped = board.units[a].hp <= pachaThreshold * unitsMeta[a].maxHp ? 0 : 1;
              const bChipped = board.units[b].hp <= pachaThreshold * unitsMeta[b].maxHp ? 0 : 1;
              if (aChipped !== bChipped) return aChipped - bChipped;
              return carryScores[a] - carryScores[b];
            });
            const prev = activeIdx;
            baitReturnIdx = prev;
            activeIdx = baits[0];
            swaps += 1;
            if (events) events.push({ type: "wb_swap", from: prev, to: activeIdx, reason: "flatten_shield" });
            return activeIdx;
          }
        }
      }

      // Pacha >80% protection: if active fell to <= 80% HP, zero-turn swap to highest-EV healthy bench Zee
      if (!curHealthy) {
        const healthyBench = alive.filter((i) => i !== activeIdx && board.units[i].hp > pachaThreshold * unitsMeta[i].maxHp);
        if (healthyBench.length) {
          // If it's a Flatten round under flatten_shield, avoid feeding a fresh top carry if active can still survive Flatten
          if (swapPolicy === "flatten_shield" && isFlattenRound && curU.hp > 2800) {
            return activeIdx;
          }
          healthyBench.sort((a, b) => carryScores[b] - carryScores[a] || a - b);
          const prev = activeIdx;
          activeIdx = healthyBench[0];
          baitReturnIdx = null;
          swaps += 1;
          if (events) events.push({ type: "wb_swap", from: prev, to: activeIdx, reason: "pacha_80" });
          return activeIdx;
        }
      }

      return activeIdx;
    }

    function pickSoloSkill(actorIdx) {
      const u = board.units[actorIdx];
      const meta = unitsMeta[actorIdx];
      if (hasTag(u, "stun") || hasTag(u, "leaf_hide")) return "pass";
      const silenced = hasTag(u, "silence");
      const ready = [];
      for (let i = 0; i < meta.kit.length; i++) {
        const sk = meta.kit[i];
        if ((u.cd[sk] || 0) > 0 || (silenced && sk !== "direct_attack")) continue;
        if (skills[sk]) ready.push(sk);
      }
      if (!ready.length) return "direct_attack";
      if (aiMode === "auto") {
        // Real Quick Battle auto-play chooses uniformly across ready abilities
        return rng.choice(ready);
      }
      if (aiMode === "spell") {
        const nonBasic = ready.filter((s) => s !== "direct_attack");
        if (nonBasic.length) {
          nonBasic.sort((a, b) => ((skills[b].data?.damage?.value || 0) - (skills[a].data?.damage?.value || 0)));
          return nonBasic[0];
        }
        return "direct_attack";
      }
      // Smart Manual (tactical) for solo Mulcher: maximize single-target EV + Burn, avoid wasting Chaka Burn-e-rang at high HP
      let bestSk = ready[0];
      let bestScore = -1e9;
      for (let i = 0; i < ready.length; i++) {
        const sk = ready[i];
        const d = skills[sk].data || {};
        let score = 0;
        if (sk === "direct_attack") {
          const calc = computeRawHitState(ctx, board, actorIdx, bossIdx, 95, true);
          const hitRate = meta.gear.noDodge ? 1.0 : (1 - bossMeta.crt);
          score = calc.raw * (1 + meta.crt) * hitRate;
        } else if (d.damage && d.damage.value > 0) {
          const mult = d.damage.weight ? 2.0 : 1.0;
          const emp = (sk.indexOf("fox_") === 0 && d.empowered && u.charge >= 3) ? (1 + (d.empowered.value || 0)) : 1.0;
          const extraHits = sk === "ronin_action_2" ? (1 + Math.min(u.charge, 10)) : 1;
          const calc = computeRawHitState(ctx, board, actorIdx, bossIdx, d.damage.value * emp, false);
          score = calc.raw * mult * extraHits;
          if (d.burn || (emp > 1 && d.empowered && d.empowered.burn)) {
            const bSpec = (emp > 1 && d.empowered && d.empowered.burn) ? d.empowered.burn : d.burn;
            const bCalc = computeRawHitState(ctx, board, actorIdx, bossIdx, bSpec.value, false);
            score += bCalc.raw * (bSpec.turns || 2) * 0.92;
          }
          if (d.defenceDebuff) score += 900;
          if (d.blind) score += 700;
        } else if (sk === "chaka_evo_2") {
          const hpFrac = u.hp / meta.maxHp;
          // Only worth casting when low HP or about to eat Flatten
          score = (hpFrac < 0.55 || (board.round_num % 3 === 0 && hpFrac < 0.75)) ? 4200 : 200;
        } else if (d.absorb) {
          score = u.stored > 800 ? u.stored * 1.1 : 50;
        } else if (d.leafHide) {
          score = (board.round_num % 3 === 0) ? 3500 : 400;
        } else if (d.damageBuff) {
          score = 1800;
        } else if (d.heal || d.shield || d.reflect) {
          score = (u.hp / meta.maxHp < 0.55) ? 2600 : 100;
        }
        if (score > bestScore) { bestScore = score; bestSk = sk; }
      }
      return bestSk;
    }

    function applyBossDamageToPlayer(targetIdx, rawAmount, moveId, rt) {
      const u = board.units[targetIdx];
      const meta = unitsMeta[targetIdx];
      if (u.hp <= 0 || hasTag(u, "protected") || hasTag(u, "leaf_hide")) return 0;

      let dmg = rawAmount;
      const dmgRed = u.tags.damage_reduce;
      if (dmgRed) dmg = Math.ceil(dmg * Math.max(0, 1 - dmgRed[1]) - 1e-9);

      // Reflect bounces back to Mulcher immediately
      const refl = u.tags.reflect;
      if (refl && refl[1] > 0) {
        const rate = refl[1];
        const reflAmt = Math.round(dmg * rate);
        dmg = Math.round(dmg * (1 - rate));
        if (reflAmt > 0 && board.units[bossIdx].hp > 0) {
          const prevHp = board.units[bossIdx].hp;
          const inflicted = Math.min(prevHp, reflAmt);
          board.units[bossIdx].hp = Math.max(0, prevHp - inflicted);
          stats[targetIdx].dmgDealt += inflicted;
          stats[targetIdx].reflectDmg += inflicted;
          stats[bossIdx].dmgTaken += inflicted;
          applyLeechState(ctx, board, targetIdx, inflicted, rt);
          if (u.stores_injuries || meta.id === "trumpy") {
            u.stored = Math.min(Math.round(0.4 * meta.maxHp), u.stored + Math.ceil(inflicted * 2.5));
          }
          if (meta.id === "sacred-inaji" || meta.id === "inaji") u.charge = Math.min(10, u.charge + 1);
          if (rt.events) rt.events.push({ type: "reflect", from: targetIdx, to: bossIdx, amount: inflicted });
          if (board.units[bossIdx].hp <= 0) {
            killPhase = "reflect";
            stats[targetIdx].kills += 1;
            if (rt.events) rt.events.push({ type: "ko", target: bossIdx, killer: targetIdx });
          }
        }
      }

      // Apply damage to active player Zee via shared applyDamageState (handles Anunnaki 40% cap, Soulkeeper lethal save, shield, KO)
      const res = applyDamageState(ctx, board, targetIdx, dmg, {
        sourceIdx: bossIdx,
        kind: moveId,
        hitLog: { attacker: bossIdx, crit: false, match: elemTable[bossMeta.element + "/" + meta.element] || "neutral" },
      }, rt);

      // Thorns / Gongo counter stun is blocked by Mulcher NoStun, but shield wears as usual
      if (u.tags.thorns) {
        if (u.tags.thorns[1] > 1 && u.shield > 0) u.tags.thorns = [-1, u.tags.thorns[1] - 1];
        else delete u.tags.thorns;
      }
      return res && res.totalInflicted ? res.totalInflicted : 0;
    }

    function executeSoloPlayerAction(actorIdx, skillId, rt) {
      const a = board.units[actorIdx];
      const aMeta = unitsMeta[actorIdx];
      const boss = board.units[bossIdx];
      if (a.hp <= 0 || boss.hp <= 0) return;

      if (skillId === "pass") {
        if (hasTag(a, "leaf_hide") && !hasTag(a, "stun")) {
          const risePower = (a.tags.leaf_hide && a.tags.leaf_hide[1]) || 70;
          delete a.tags.leaf_hide;
          if (rt.events) rt.events.push({ type: "leaf_ambush", source: actorIdx, count: 1 });
          const calc = computeRawHitState(ctx, board, actorIdx, bossIdx, risePower, false);
          const isCrit = rng.chance(aMeta.crt);
          if (isCrit) stats[actorIdx].crits += 1;
          const dealt = calc.normal * (isCrit ? 2 : 1);
          const res = applyDamageState(ctx, board, bossIdx, dealt, {
            sourceIdx: actorIdx, leechFrom: actorIdx, kind: "skill",
            hitLog: { attacker: actorIdx, crit: isCrit, match: calc.match },
          }, rt);
          if (res && res.totalInflicted) stats[actorIdx].directDmg += res.totalInflicted;
        }
        return;
      }

      const cfg = skills[skillId];
      const d = (cfg && cfg.data) || {};
      if (skillId === "direct_attack") stats[actorIdx].basicCast += 1;
      else stats[actorIdx].skillsCast += 1;

      if (d.absorb) {
        const stored = a.stored;
        a.stored = 0;
        if (stored > 0 && !checkAvoidedState(ctx, board, actorIdx, bossIdx, { dodge: true, aimed: true, isSkill: true }, rt)) {
          const res = applyDamageState(ctx, board, bossIdx, stored, {
            sourceIdx: actorIdx, leechFrom: actorIdx, kind: "absorb",
            hitLog: { attacker: actorIdx, crit: false, match: "neutral" },
          }, rt);
          if (res && res.totalInflicted) stats[actorIdx].directDmg += res.totalInflicted;
        }
        return;
      }
      if (d.explosiveShield) {
        const added = addShieldState(ctx, board, actorIdx, aMeta.maxHp * d.explosiveShield.value, "explosive_shield", rt);
        addTag(a, "bomb", d.explosiveShield.turns, added);
        return;
      }
      if (d.leafHide) {
        addTag(a, "leaf_hide", d.leafHide.turns, d.leafHide.aoePower);
        if (rt.events) rt.events.push({ type: "status", target: actorIdx, kind: "leaf_hide", turns: d.leafHide.turns });
        return;
      }
      if (d.boxDamage) {
        addTag(a, "box", 1, d.boxDamage.value);
        a.boxes_left = 3;
        return;
      }

      const empowered = skillId.indexOf("fox_") === 0 && d.empowered && a.charge >= 3;
      const extra = empowered ? d.empowered : {};
      if (empowered) {
        a.charge = 0;
        if (rt.events) rt.events.push({ type: "empowered", actor: actorIdx });
      }

      const dmgSpec = d.damage || null;
      let hitCount = 1;
      if (dmgSpec && dmgSpec.weight) hitCount = rng.choices([1, 2, 3], dmgSpec.weight)[0];
      else if (skillId === "ronin_action_2") hitCount = 1 + Math.min(a.charge, 10);

      let totalDealt = 0;
      const isBasic = skillId === "direct_attack";
      if (dmgSpec) {
        for (let h = 0; h < hitCount; h++) {
          if (boss.hp <= 0) break;
          if (checkAvoidedState(ctx, board, actorIdx, bossIdx, { dodge: true, aimed: true, isSkill: !isBasic }, rt)) {
            continue;
          }
          const mult = (1 + (extra.value || 0));
          const power = dmgSpec.value * mult;
          const calc = computeRawHitState(ctx, board, actorIdx, bossIdx, power, isBasic);
          const isCrit = isBasic && rng.chance(aMeta.crt);
          if (isCrit) stats[actorIdx].crits += 1;
          const rawDmg = calc.normal * (isCrit ? 2 : 1);

          // Single-target Fox Staff BounceSpirit: 10% proc -> +20% primary bonus only (no secondary target)
          if (isBasic && aMeta.gear.spiritBounce && rng.chance(aMeta.gear.spiritBounce.chance)) {
            const extra1 = Math.ceil(rawDmg * aMeta.gear.spiritBounce.primaryScale);
            if (rt.events) rt.events.push({ type: "spirit_bounce", attacker: actorIdx, primary: bossIdx, extra1, secondary: null, extra2: 0 });
            const bRes = applyDamageState(ctx, board, bossIdx, extra1, { sourceIdx: actorIdx, leechFrom: actorIdx, kind: "spirit_bounce" }, rt);
            if (bRes && bRes.totalInflicted) {
              totalDealt += bRes.totalInflicted;
              stats[actorIdx].directDmg += bRes.totalInflicted;
            }
          }

          if (boss.hp <= 0) break;
          const res = applyDamageState(ctx, board, bossIdx, rawDmg, {
            sourceIdx: actorIdx,
            leechFrom: actorIdx,
            kind: isBasic ? "basic" : "skill",
            hitLog: { attacker: actorIdx, crit: isCrit, match: calc.match },
          }, rt);
          const inflicted = res && res.totalInflicted ? res.totalInflicted : 0;
          totalDealt += inflicted;
          stats[actorIdx].directDmg += inflicted;
          if (skillId === "fox_evo_1") a.charge = Math.min(3, a.charge + 1);
          if (skillId === "ronin_action_2" && inflicted > 0 && d.shieldModifier) {
            addShieldState(ctx, board, actorIdx, Math.floor(inflicted * d.shieldModifier.value), "ronin_shield", rt);
          }
          if (d.bloodthirst && inflicted > 0) {
            doHealState(ctx, board, actorIdx, inflicted * d.bloodthirst.value, actorIdx, false, "bloodthirst", rt);
          }
        }
      }

      if (skillId === "ronin_action_2") a.charge = 0;
      if (d.damageToShield && totalDealt > 0) {
        addShieldState(ctx, board, actorIdx, Math.floor(totalDealt * d.damageToShield), skillId, rt);
      }

      // Apply buffs to self / debuffs to Mulcher (respecting Mulcher NoStun & Silence immunity)
      const merged = Object.assign({}, d, extra);
      const isSelfTarget = cfg.target_team === "same" || cfg.target_type === "self";
      if (isSelfTarget) {
        if (d.reflect) {
          addTag(a, "reflect", d.reflect.turns || 1, d.reflect.value);
          if (rt.events) rt.events.push({ type: "status", target: actorIdx, kind: "reflect", turns: d.reflect.turns || 1, value: d.reflect.value });
        }
        if (d.damageReduce) {
          addTag(a, "damage_reduce", d.damageReduce.turns || 1, d.damageReduce.value);
          if (rt.events) rt.events.push({ type: "status", target: actorIdx, kind: "damage_reduce", turns: d.damageReduce.turns || 1, value: d.damageReduce.value });
        }
        if (d.damageBuff) {
          addTag(a, "attack", d.damageBuff.turns || 1, d.damageBuff.value);
          if (rt.events) rt.events.push({ type: "status", target: actorIdx, kind: "attack", turns: d.damageBuff.turns || 1, value: d.damageBuff.value });
        }
        if (d.bloodthirst && !dmgSpec) {
          addTag(a, "leech", 1, d.bloodthirst.value);
          if (rt.events) rt.events.push({ type: "status", target: actorIdx, kind: "leech", turns: 1, value: d.bloodthirst.value });
        }
        if (d.heal) doHealState(ctx, board, actorIdx, aMeta.maxHp * d.heal.value, actorIdx, true, "skill_heal", rt);
        if (d.cleanse) cleanseUnitState(ctx, board, actorIdx, rt);
        if (d.healOvertime) addTag(a, "hot", d.healOvertime.turns, [actorIdx, aMeta.maxHp * d.healOvertime.value]);
        if (d.blockShield) addTag(a, "block", -1, d.blockShield.value || 0);
        else if (d.shield) addShieldState(ctx, board, actorIdx, aMeta.maxHp * d.shield.value, skillId, rt);
        if (d.thorns) addTag(a, "thorns", -1, d.thorns);
        if (d.shieldAttackBuff) a.shield_buffs += 1;
      } else if (boss.hp > 0) {
        if (merged.burn) {
          addTag(boss, "burn", merged.burn.turns, [actorIdx, "power", merged.burn.value]);
          if (rt.events) rt.events.push({ type: "status", target: bossIdx, kind: "burn", turns: merged.burn.turns });
        }
        if (merged.blind) {
          addTag(boss, "blind", merged.blind.turns || 1, 1);
          if (rt.events) rt.events.push({ type: "status", target: bossIdx, kind: "blind", turns: merged.blind.turns || 1 });
        }
        if (merged.damageDebuff) {
          addTag(boss, "weaken", merged.damageDebuff.turns || 1, merged.damageDebuff.value);
          if (rt.events) rt.events.push({ type: "status", target: bossIdx, kind: "weaken", turns: merged.damageDebuff.turns || 1, value: merged.damageDebuff.value });
        }
        if (merged.defenceDebuff) {
          let val = merged.defenceDebuff.value;
          if (skillId === "niska_action0") {
            const cur = boss.tags.defense;
            val = Math.max(-0.8, (cur ? cur[1] : 0) + val);
          }
          addTag(boss, "defense", merged.defenceDebuff.turns || 1, val);
          if (rt.events) rt.events.push({ type: "status", target: bossIdx, kind: "defense", turns: merged.defenceDebuff.turns || 1, value: val });
        }
        if (d.heal) doHealState(ctx, board, actorIdx, aMeta.maxHp * d.heal.value, actorIdx, true, "skill_heal", rt);
      }

      const cdVal = (cfg && cfg.cd) || 0;
      if (cdVal > 0 && !d.absorb) a.cd[skillId] = cdVal;
    }

    // Main World Boss Round Loop (1..WB_MAX_ROUNDS)
    for (let roundNum = 1; roundNum <= WB_MAX_ROUNDS; roundNum++) {
      if (board.units[bossIdx].hp <= 0 || livePlayers().length === 0) break;
      roundsPlayed = roundNum;
      board.round_num = roundNum;
      const roundEvents = [];
      const events = [];
      const rtOpen = { rng, stats, events: roundEvents, inSkillCast: false };
      const rtTurn = { rng, stats, events, inSkillCast: false };

      // 0. Pre-round zero-turn swap (SWAP_CREATURE)
      const picked = pickBossSwap(roundNum, roundEvents);
      if (picked < 0) break;
      const activeU = board.units[activeIdx];
      const activeM = unitsMeta[activeIdx];
      activeU.damage_this_turn = 0;
      stats[activeIdx].roundsActive += 1;

      if (activeM.gear.elemHpDmg && activeM.gear.elemHpDmg.element === activeM.element) {
        pachaEligibleRounds += 1;
        if (activeU.hp > activeM.gear.elemHpDmg.hpNeeded * activeM.maxHp) pachaActiveRounds += 1;
      }

      // 1. Phase 1: OpeningStatuses (Gear round tick -> Mainframe pulse -> HoT -> Leech-before-Burn -> Burn)
      activeU.gear_rounds += 1;
      if (activeM.gear.roundCdReset > 0 && Object.keys(activeU.cd).length > 0 && rng.chance(activeM.gear.roundCdReset)) {
        activeU.cd = {};
        roundEvents.push({ type: "cd_reset", target: activeIdx });
      }
      if (activeM.gear.switchStats) {
        const isDmg = (activeU.gear_rounds + (activeM.ninaStart === "def" ? 1 : 0)) % 2 === 0;
        roundEvents.push({ type: "nina_switch", side: 0, stance: isDmg ? "dmg" : "def" });
      }
      if (activeM.gear.maxStackPulse > 0 && activeM.gear.roundGrowth.length > 0) {
        if (activeM.gear.roundGrowth.every((g) => activeU.gear_rounds >= g.maxRounds) && board.units[bossIdx].hp > 0) {
          const calc = computeRawHitState(ctx, board, activeIdx, bossIdx, activeM.gear.maxStackPulse, false);
          roundEvents.push({ type: "mainframe_pulse", side: 0, source: activeIdx });
          const res = applyDamageState(ctx, board, bossIdx, calc.normal, {
            sourceIdx: activeIdx, leechFrom: activeIdx, kind: "pulse",
            hitLog: { attacker: activeIdx, crit: false, match: calc.match },
          }, rtOpen);
          if (res && res.totalInflicted) stats[activeIdx].directDmg += res.totalInflicted;
        }
      }
      // HoT on active player Zee
      tickUnitState(ctx, board, activeIdx, "round", null, rtOpen);

      // Burn ticks on Mulcher (strictly credited to each Burn's sourceIdx, Leech triggers if sourceIdx is active)
      const bossU = board.units[bossIdx];
      const burnSnap = Object.assign({}, bossU.tags);
      const burnKeys = Object.keys(burnSnap);
      for (let bi = 0; bi < burnKeys.length; bi++) {
        const bk = burnKeys[bi];
        if (tagKind(bk) !== "burn" || bossU.hp <= 0) continue;
        const [bTurns, bVal] = burnSnap[bk];
        const srcIdx = Array.isArray(bVal) ? bVal[0] : activeIdx;
        const power = Array.isArray(bVal) ? bVal[2] : bVal;
        const calc = computeRawHitState(ctx, board, srcIdx, bossIdx, power, false);
        const res = applyDamageState(ctx, board, bossIdx, calc.normal, {
          sourceIdx: srcIdx,
          leechFrom: (srcIdx === activeIdx && board.units[srcIdx].hp > 0) ? srcIdx : null,
          kind: "burn",
          hitLog: { type: "burn_tick", source: srcIdx },
        }, rtOpen);
        if (res && res.totalInflicted) stats[srcIdx].burnDmg += res.totalInflicted;
        if (bTurns <= 1) delete bossU.tags[bk];
        else bossU.tags[bk] = [bTurns - 1, bVal];
      }

      if (bossU.hp <= 0) {
        killPhase = "burn_opening";
        if (recordLog) {
          log.push({
            step: roundNum, round: roundNum, nextRound: roundNum, kind: "turn",
            actor: activeIdx, skill: "burn_kill", target: bossIdx, bossMove: null,
            telegraphNext: false, events, roundEvents, snapshot: snapshotAll(),
          });
        }
        break;
      }

      // 2. Phase 2: Player Active Zee Action
      const cdKeys = Object.keys(activeU.cd);
      for (let c = 0; c < cdKeys.length; c++) {
        activeU.cd[cdKeys[c]] -= 1;
        if (activeU.cd[cdKeys[c]] <= 0) delete activeU.cd[cdKeys[c]];
      }
      // Bomb shield begin tick
      tickUnitState(ctx, board, activeIdx, "begin", null, rtTurn);

      const chosenSkill = pickSoloSkill(activeIdx);
      rtTurn.inSkillCast = chosenSkill !== "direct_attack" && chosenSkill !== "pass";
      executeSoloPlayerAction(activeIdx, chosenSkill, rtTurn);
      rtTurn.inSkillCast = false;

      if (bossU.hp <= 0) {
        killPhase = "player_action";
        if (recordLog) {
          log.push({
            step: roundNum, round: roundNum, nextRound: roundNum, kind: "turn",
            actor: activeIdx, skill: chosenSkill, target: bossIdx, bossMove: null,
            telegraphNext: false, events, roundEvents, snapshot: snapshotAll(),
          });
        }
        break;
      }

      // 3. Phase 3: Boss Move (round % 3 === 0 -> Flatten Power 300, else Fall Season Power 50)
      const isFlatten = roundNum % 3 === 0;
      const moveId = isFlatten ? "flatten" : "fall_season";
      const movePower = isFlatten
        ? ((wbCfg.moves && wbCfg.moves.flatten && wbCfg.moves.flatten.power) || 300)
        : ((wbCfg.moves && wbCfg.moves.fall_season && wbCfg.moves.fall_season.power) || 50);

      if (isFlatten) flattenTaken += 1;
      events.push({ type: "wb_boss_cast", move: moveId, target: activeIdx });

      const bossBlinded = hasTag(bossU, "blind");
      const bossMissedByBlind = bossBlinded && rng.chance(0.5);
      if (bossMissedByBlind) {
        stats[activeIdx].dodges += 1;
        events.push({ type: "avoided", attacker: bossIdx, target: activeIdx, reason: "blind" });
      } else if (!checkAvoidedState(ctx, board, bossIdx, activeIdx, { dodge: true, aimed: true, isSkill: true }, rtTurn)) {
        const bossAtk = bossMeta.panel.pools.dmgBaseFlat * Math.max(0.05, 1 + sumTag(bossU, "weaken"));
        const playerDef = dynamicDefState(ctx, board, activeIdx, 0);
        const match = elemTable[bossMeta.element + "/" + activeM.element] || "neutral";
        const bossHit = calcPowerDamage(bossAtk, playerDef, movePower, match, elemFactors);
        applyBossDamageToPlayer(activeIdx, bossHit.normal, moveId, rtTurn);
      }

      // 4. Phase 4: End-of-Round tag aging
      tickUnitState(ctx, board, activeIdx, "end", null, rtTurn);
      tickUnitState(ctx, board, bossIdx, "end", null, rtTurn);

      const telegraphNext = ((roundNum + 1) % 3 === 0) && bossU.hp > 0;
      if (telegraphNext) {
        events.push({ type: "wb_telegraph", round: roundNum + 1 });
      }

      if (recordLog) {
        log.push({
          step: roundNum, round: roundNum, nextRound: roundNum + 1, kind: "turn",
          actor: activeIdx, skill: chosenSkill, target: bossIdx, bossMove: moveId,
          telegraphNext, events, roundEvents, snapshot: snapshotAll(),
        });
      }
      if (highlights.length < 10) {
        for (let ei = 0; ei < events.length; ei++) {
          const ev = events[ei];
          if (ev.type === "ko" || ev.type === "lethal_save") {
            highlights.push({ step: roundNum, round: roundNum, type: ev.type, target: ev.target });
          }
        }
      }
    }

    const bossAlive = board.units[bossIdx].hp > 0;
    const alivePlayers = livePlayers();
    const winner = !bossAlive ? 1 : (alivePlayers.length === 0 ? -1 : 0);
    let totalDmg = 0;
    let totalBurn = 0;
    let totalDirect = 0;
    let totalReflect = 0;
    for (let i = 0; i < playerCount; i++) {
      stats[i].survived = board.units[i].hp > 0 ? 1 : 0;
      totalDmg += stats[i].dmgDealt;
      totalBurn += stats[i].burnDmg;
      totalDirect += stats[i].directDmg;
      totalReflect += stats[i].reflectDmg;
    }

    return {
      mode: "world_boss",
      seed,
      winner,
      turns: roundsPlayed,
      rounds: roundsPlayed,
      killPhase,
      bossMaxHp: bossMeta.maxHp,
      bossRemainingHp: board.units[bossIdx].hp,
      totalDmgDealt: totalDmg,
      totalBurnDmg: totalBurn,
      totalDirectDmg: totalDirect,
      totalReflectDmg: totalReflect,
      dpsPerRound: roundsPlayed > 0 ? totalDmg / roundsPlayed : 0,
      swaps,
      pachaEligibleRounds,
      pachaActiveRounds,
      pachaCoverage: pachaEligibleRounds > 0 ? pachaActiveRounds / pachaEligibleRounds : null,
      flattenTaken,
      deaths: playerCount - alivePlayers.length,
      aliveAtEnd: alivePlayers.length,
      teamSize: playerCount,
      units: unitsMeta.map((m) => ({
        idx: m.idx, side: m.side, id: m.id, name: m.name, stage: m.stage, level: m.level,
        element: m.element, role: m.role, maxHp: m.maxHp, dmg: m.panel.final.openingDmg,
        def: m.panel.final.openingDef, crt: m.crt, spd: m.baseSpd,
      })),
      unitStats: stats,
      highlights,
      log: recordLog ? log : null,
    };
  }

  function aggregateWorldBossMatches(results, baseSeed) {
    const n = results.length;
    if (!n) return null;
    let clears = 0, wipes = 0, timeouts = 0;
    let clearRoundsSum = 0, minClearRounds = Infinity, maxClearRounds = 0;
    let allRoundsSum = 0, minRounds = Infinity, maxRounds = 0;
    let burnKills = 0, totalDmgSum = 0, totalBurnSum = 0, totalDirectSum = 0, totalReflectSum = 0;
    let swapsSum = 0, pachaEligSum = 0, pachaActSum = 0, deathsSum = 0, aliveClearSum = 0, bossRemSum = 0;
    const unitAgg = [];
    const matches = [];

    for (let i = 0; i < n; i++) {
      const idx = results[i].index;
      const res = results[i].res;
      if (i === 0) {
        for (let u = 0; u < res.unitStats.length; u++) {
          const us = res.unitStats[u];
          unitAgg.push({
            idx: us.idx, side: us.side, id: us.id, name: us.name, stage: us.stage, level: us.level, element: us.element,
            dmgDealt: 0, directDmg: 0, burnDmg: 0, reflectDmg: 0, dmgTaken: 0, healingDone: 0, shieldGained: 0,
            roundsActive: 0, survived: 0,
          });
        }
      }
      if (res.winner === 1) {
        clears += 1;
        clearRoundsSum += res.rounds;
        if (res.rounds < minClearRounds) minClearRounds = res.rounds;
        if (res.rounds > maxClearRounds) maxClearRounds = res.rounds;
        if (res.killPhase === "burn_opening") burnKills += 1;
        aliveClearSum += res.aliveAtEnd;
      } else if (res.winner === -1) {
        wipes += 1;
      } else {
        timeouts += 1;
      }
      allRoundsSum += res.rounds;
      if (res.rounds < minRounds) minRounds = res.rounds;
      if (res.rounds > maxRounds) maxRounds = res.rounds;
      totalDmgSum += res.totalDmgDealt;
      totalBurnSum += res.totalBurnDmg;
      totalDirectSum += res.totalDirectDmg;
      totalReflectSum += res.totalReflectDmg;
      swapsSum += res.swaps;
      pachaEligSum += res.pachaEligibleRounds;
      pachaActSum += res.pachaActiveRounds;
      deathsSum += res.deaths;
      bossRemSum += res.bossRemainingHp;

      for (let u = 0; u < res.unitStats.length; u++) {
        const us = res.unitStats[u];
        const a = unitAgg[u];
        a.dmgDealt += us.dmgDealt;
        a.directDmg += us.directDmg;
        a.burnDmg += us.burnDmg;
        a.reflectDmg += us.reflectDmg;
        a.dmgTaken += us.dmgTaken;
        a.healingDone += us.healingDone;
        a.shieldGained += us.shieldGained;
        a.roundsActive += us.roundsActive;
        if (us.survived) a.survived += 1;
      }
      matches.push({
        index: idx,
        seed: res.seed,
        winner: res.winner,
        turns: res.rounds,
        rounds: res.rounds,
        killPhase: res.killPhase,
        bossRemainingHp: res.bossRemainingHp,
        bossMaxHp: res.bossMaxHp,
        totalDmgDealt: res.totalDmgDealt,
        dpsPerRound: Math.round(res.dpsPerRound),
        swaps: res.swaps,
        deaths: res.deaths,
        aliveAtEnd: res.aliveAtEnd,
        teamSize: res.teamSize,
        highlights: res.highlights,
      });
    }

    const ciClear = wilsonCI(clears, n);
    return {
      mode: "world_boss",
      count: n,
      baseSeed,
      clears,
      wipes,
      timeouts,
      clearRate: clears / n,
      ciClear,
      avgClearRounds: clears ? clearRoundsSum / clears : 0,
      minClearRounds: clears ? minClearRounds : 0,
      maxClearRounds: clears ? maxClearRounds : 0,
      avgRounds: allRoundsSum / n,
      minRounds,
      maxRounds,
      burnKillRate: clears ? burnKills / clears : 0,
      avgTotalDmg: Math.round(totalDmgSum / n),
      avgDirectDmg: Math.round(totalDirectSum / n),
      avgBurnDmg: Math.round(totalBurnSum / n),
      avgReflectDmg: Math.round(totalReflectSum / n),
      avgDpsPerRound: allRoundsSum > 0 ? Math.round(totalDmgSum / allRoundsSum) : 0,
      avgSwaps: swapsSum / n,
      pachaCoverage: pachaEligSum > 0 ? pachaActSum / pachaEligSum : null,
      avgDeaths: deathsSum / n,
      avgAliveOnClear: clears ? aliveClearSum / clears : 0,
      avgBossRemHp: Math.round(bossRemSum / n),
      teamSize: results[0].res.teamSize,
      unitStats: unitAgg.filter((a) => a.side === 0).map((a) => ({
        idx: a.idx, side: a.side, id: a.id, name: a.name, stage: a.stage, level: a.level, element: a.element,
        avgDmg: Math.round(a.dmgDealt / n),
        avgDirectDmg: Math.round(a.directDmg / n),
        avgBurnDmg: Math.round(a.burnDmg / n),
        avgReflectDmg: Math.round(a.reflectDmg / n),
        avgTaken: Math.round(a.dmgTaken / n),
        avgHeal: Math.round(a.healingDone / n),
        avgShield: Math.round(a.shieldGained / n),
        avgRoundsActive: Math.round((a.roundsActive / n) * 10) / 10,
        avgDpsWhenActive: a.roundsActive > 0 ? Math.round(a.dmgDealt / a.roundsActive) : 0,
        survivalRate: a.survived / n,
      })),
      matches,
    };
  }

  function runWorldBossBatch(config, zeesData, simData, elementsData, count, baseSeed) {
    const n = Math.max(1, Math.min(1000, Math.round(Number(count) || 1)));
    const seed0 = Number.isFinite(Number(baseSeed)) ? Math.round(Number(baseSeed)) : 1000;
    const results = new Array(n);
    for (let i = 0; i < n; i++) {
      results[i] = {
        index: i + 1,
        res: simulateWorldBossMatch(config, zeesData, simData, elementsData, { seed: seed0 + i, recordLog: false }),
      };
    }
    return aggregateWorldBossMatches(results, seed0);
  }

  return {
    vitality,
    scaleCoreStat,
    getBaseStats,
    evalTraitPowerUps,
    evalEquipment,
    computeUnitPanel,
    calcPowerDamage,
    previewHit,
    previewExpectedHit,
    simulateMatch,
    runBatch,
    aggregateMatches,
    buildWorldBossPanel,
    simulateWorldBossMatch,
    aggregateWorldBossMatches,
    runWorldBossBatch,
    createRng,
    // Single-source-of-truth state primitives & Expectimax adapter (for tests & workers)
    SimUnit,
    SimBoard,
    createMatchContext,
    legalActionsState,
    stepTurn,
    checkWinnerState,
    computeRawHitState,
    createWebExpectimaxAdapter,
    pickExpectimaxAction,
    WEB_DISTRIBUTION_CAP,
    WEB_SAMPLED_DRAWS,
    WEB_MAX_TRANSITIONS,
  };
});

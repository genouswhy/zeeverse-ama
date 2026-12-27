/* Zeeverse 3v3 / 5v5 Battle Simulation Engine (browser + Node.js UMD, zero dependencies).
 * Implements v1.21.2 live combat rules, 20-level stat curve, Lv.0-20 Trait Power-Ups,
 * 7-slot team equipment & set passives, and deterministic seeded replay logging.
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
    // Warm up
    for (let i = 0; i < 12; i++) next();
    return {
      random: next,
      chance(p) {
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
    };
  }

  /* ---------- Exact Vitality Stat Curve (level_panel.py + basic_model.heist_99_base) ---------- */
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

    // Parse compact combat flags from passives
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

    // Static equipped panel (always active at full HP)
    const hpMult = Math.max(0.05, 1 + tr.hpPct + gp.hp + defenderPct);
    const dmgBaseMult = Math.max(0.05, 1 + tr.dmgPct + gp.dmg + defenderPct + birdPct);
    const dmgOpenMult = Math.max(0.05, 1 + tr.dmgPct + gp.dmg + defenderPct + birdPct + elemOpeningPct + ninaOpenDmg);
    const defBaseMult = Math.max(0.05, 1 + tr.defPct + gp.def + defenderPct);
    const defOpenMult = Math.max(0.05, 1 + tr.defPct + gp.def + defenderPct + ninaOpenDef);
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
      const execMult = Math.max(0.05, 1 + tr.dmgPct + gp.dmg + defenderPct + birdPct + elemOpeningPct + ninaOpenDmg + fl.lowHpExecute.dmgBonus);
      executeDmg = Math.max(1, Math.round((base.dmg + gf.dmg) * execMult));
    }

    return {
      base,
      traits: tr,
      gearFlat: gf,
      gearPct: gp,
      defenderPct,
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
      // Pre-computed additive pools for fast combat evaluation
      pools: {
        dmgBaseFlat: base.dmg + gf.dmg,
        dmgStaticPct: tr.dmgPct + gp.dmg + defenderPct + birdPct,
        defBaseFlat: base.def + gf.def,
        defStaticPct: tr.defPct + gp.def + defenderPct,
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
    return { raw, normal, critical: 2 * normal, match };
  }

  function previewHit(attackerPanel, defenderPanel, opts, simData, elementsData) {
    const o = opts || {};
    const power = o.power != null ? o.power : 95;
    const atkDelta = (o.atkDelta || 0) + (o.lowTarget && o.lowHpBonus ? o.lowHpBonus : 0);
    const defDelta = o.defDelta || 0;
    const pierce = o.pierce || 0;
    const A = attackerPanel.pools.dmgBaseFlat * Math.max(0.05, 1 + attackerPanel.pools.dmgStaticPct + atkDelta);
    const B = defenderPanel.pools.defBaseFlat * Math.max(0.05, 1 + defenderPanel.pools.defStaticPct + defDelta) * (1 - pierce);
    const elemTable = buildElementTable(elementsData);
    const aElem = normElement(o.attackerElement || "neutral");
    const dElem = normElement(o.defenderElement || "neutral");
    const match = elemTable[aElem + "/" + dElem] || "neutral";
    const elemFactors = (simData && simData.element_factors) || { strong: 1.1435, neutral: 1.0, weak: 0.8819 };
    return calcPowerDamage(A, B, power, match, elemFactors);
  }

  /* ---------- Core Combat Engine ---------- */
  function simulateMatch(config, zeesData, simData, elementsData, options) {
    const opts = options || {};
    const recordLog = Boolean(opts.recordLog);
    const seed = opts.seed != null ? opts.seed : 1000;
    const rng = createRng(seed);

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
    const units = [];

    // Build fighters (Side 0 = A, Side 1 = B)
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

        const unit = {
          idx: units.length,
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
          hp: panel.final.hp,
          shield: 0,
          crt: panel.final.crt,
          baseSpd: panel.final.spd,
          // Mutable combat state
          tags: [], // array of { id, kind, turns, value, source? }
          cd: {},
          charge: 0,
          stored: 0,
          storesInjuries: innate.indexOf("injury_store") >= 0,
          copied: -1,
          shieldBuffs: 0,
          boxesLeft: 0,
          gearRounds: 0,
          damageThisTurn: 0,
          shatterBonus: 0,
          // Telemetry
          stats: {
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
          },
        };
        if (gearEval.flags.lifesteal > 0) {
          unit.tags.push({ kind: "leech", turns: -1, value: gearEval.flags.lifesteal });
        }
        if (gearEval.flags.lethalSave > 0) {
          unit.tags.push({ kind: "kill_shield", turns: -1, value: gearEval.flags.lethalSave });
        }
        units.push(unit);
      }
    }

    if (units.length < 2) {
      return { winner: 0, rounds: 0, turns: 0, seed, units: [], log: [] };
    }

    // Tag helpers
    function hasTag(u, kind) {
      for (let i = 0; i < u.tags.length; i++) if (u.tags[i].kind === kind) return true;
      return false;
    }
    function getTag(u, kind) {
      for (let i = 0; i < u.tags.length; i++) if (u.tags[i].kind === kind) return u.tags[i];
      return null;
    }
    function sumTag(u, kind) {
      let s = 0;
      for (let i = 0; i < u.tags.length; i++) if (u.tags[i].kind === kind) s += Number(u.tags[i].value) || 0;
      return s;
    }
    function clearTag(u, kind) {
      for (let i = u.tags.length - 1; i >= 0; i--) {
        if (u.tags[i].kind === kind) u.tags.splice(i, 1);
      }
    }
    function addTag(u, kind, turns, value, source) {
      const stackable = kind === "hot" || kind === "burn" || kind === "leech" || kind === "attack" || kind === "bomb";
      if (!stackable) clearTag(u, kind);
      u.tags.push({ kind, turns, value: value !== undefined ? value : 1, source: source !== undefined ? source : null });
    }

    function liveSide(side) {
      const res = [];
      for (let i = 0; i < units.length; i++) {
        if (units[i].side === side && units[i].hp > 0) res.push(i);
      }
      return res;
    }
    function checkWinner() {
      const aAlive = liveSide(0).length > 0;
      const bAlive = liveSide(1).length > 0;
      if (aAlive && bAlive) return null;
      if (!aAlive && !bAlive) return 0;
      return aAlive ? 1 : -1;
    }
    function effectiveForm(u) {
      return u.copied >= 0 ? units[u.copied].id : u.id;
    }
    function effectiveKit(u) {
      return u.copied >= 0 ? units[u.copied].kit : u.kit;
    }
    function isRonin(u) {
      const f = effectiveForm(u);
      return f === "sacred-inaji" || f === "inaji";
    }

    // Speed queue
    function currentSpeed(u) {
      let spdExtra = 0;
      for (let i = 0; i < u.gear.roundGrowth.length; i++) {
        const g = u.gear.roundGrowth[i];
        if (g.kind === "spd") spdExtra += g.value * Math.min(u.gearRounds, g.maxRounds);
      }
      return u.baseSpd + spdExtra * u.panel.pools.spdStaticMult;
    }
    const hasSpeedGrowth = units.some((u) => u.gear.roundGrowth.some((g) => g.kind === "spd"));
    let turnOrder = units.map((_, i) => i).sort((a, b) => {
      const diff = currentSpeed(units[b]) - currentSpeed(units[a]);
      return Math.abs(diff) > 1e-9 ? diff : a - b;
    });

    // Active action context: preserves skill vs basic/round-tick dodge semantics (duel_model.py)
    let inSkillCast = false;

    // Event collector for the active step
    let currentEvents = null;
    function pushEvt(evt) {
      if (recordLog && currentEvents) currentEvents.push(evt);
    }

    function snapshotUnits() {
      return units.map((u) => ({
        idx: u.idx,
        side: u.side,
        hp: u.hp,
        maxHp: u.maxHp,
        shield: u.shield,
        alive: u.hp > 0,
        charge: u.charge,
        stored: u.stored,
        shatterBonus: u.shatterBonus,
        cd: Object.assign({}, u.cd),
        tags: u.tags
          .filter((t) => t.kind !== "leech" || t.turns > 0)
          .map((t) => ({ kind: t.kind, turns: t.turns, value: typeof t.value === "number" ? t.value : undefined })),
      }));
    }

    /* ---------- Damage, Shield, Heal & Status Resolution ---------- */
    function dynamicAtk(u, target, isAliveCaster) {
      const fl = u.gear;
      let delta = sumTag(u, "attack") + sumTag(u, "weaken") + 0.5 * Math.min(u.shieldBuffs, 12) + u.shatterBonus;
      if (fl.elemHpDmg && fl.elemHpDmg.element === u.element && u.hp > fl.elemHpDmg.hpNeeded * u.maxHp) {
        delta += fl.elemHpDmg.dmgBonus;
      }
      if (fl.switchStats) {
        const isDmgRound = (u.gearRounds + (u.ninaStart === "def" ? 1 : 0)) % 2 === 0;
        if (isDmgRound) delta += fl.switchStats.dmgPct;
      }
      for (let i = 0; i < fl.roundGrowth.length; i++) {
        const g = fl.roundGrowth[i];
        if (g.kind === "dmg") delta += g.value * Math.min(u.gearRounds, g.maxRounds);
      }
      if (isAliveCaster && fl.lowHpExecute && target && target.hp < fl.lowHpExecute.hpPct * target.maxHp) {
        delta += fl.lowHpExecute.dmgBonus;
      }
      return u.panel.pools.dmgBaseFlat * Math.max(0.05, 1 + u.panel.pools.dmgStaticPct + delta);
    }

    function dynamicDef(u, pierce) {
      const fl = u.gear;
      let delta = sumTag(u, "defense");
      if (fl.switchStats) {
        const isDefRound = (u.gearRounds + (u.ninaStart === "def" ? 1 : 0)) % 2 === 1;
        if (isDefRound) delta += fl.switchStats.defPct;
      }
      for (let i = 0; i < fl.roundGrowth.length; i++) {
        const g = fl.roundGrowth[i];
        if (g.kind === "def") delta += g.value * Math.min(u.gearRounds, g.maxRounds);
      }
      return u.panel.pools.defBaseFlat * Math.max(0.05, 1 + u.panel.pools.defStaticPct + delta) * (1 - (pierce || 0));
    }

    function computeRawHit(attackerIdx, targetIdx, power, isBasic) {
      const a = units[attackerIdx];
      const t = units[targetIdx];
      const pierce = isBasic ? a.gear.basicPierce : 0;
      const A = dynamicAtk(a, t, a.hp > 0);
      const B = dynamicDef(t, pierce);
      const match = elemTable[a.element + "/" + t.element] || "neutral";
      const calc = calcPowerDamage(A, B, power, match, elemFactors);
      return { raw: calc.raw, normal: calc.normal, match: calc.match, pierce };
    }

    function addShield(targetIdx, rawAmount, sourceName) {
      const u = units[targetIdx];
      if (u.hp <= 0 || rawAmount <= 0) return 0;
      const amount = Math.ceil(rawAmount * (1 + u.gear.moreShield) - 1e-9);
      if (amount <= 0) return 0;
      u.shield += amount;
      u.stats.shieldGained += amount;
      pushEvt({ type: "shield", target: targetIdx, amount, source: sourceName || "" });
      return amount;
    }

    function doHeal(targetIdx, rawAmount, sourceIdx, allowLeech, reason) {
      const u = units[targetIdx];
      if (u.hp <= 0 || rawAmount <= 0) return 0;
      const woundTag = getTag(u, "wound");
      const woundVal = woundTag ? woundTag.value : 0;
      const amount = Math.ceil(rawAmount * (1 + u.gear.moreHeal) * Math.max(0, 1 - woundVal));
      if (amount <= 0) return 0;

      const missing = Math.max(0, u.maxHp - u.hp);
      const overflow = Math.max(0, amount - missing);
      const effective = Math.min(missing, amount);

      const curse = getTag(u, "curse");
      if (curse) {
        if (effective <= 0) return 0;
        const reflTag = getTag(u, "reflect");
        const reflRate = reflTag ? reflTag.value : 0;
        const dmgToSelf = Math.ceil(effective * (1 - reflRate));
        if (curse.source != null && reflRate > 0) {
          applyDamage(curse.source, Math.ceil(effective * reflRate), {
            sourceIdx: targetIdx,
            kind: "reflect",
            hitLog: { type: "reflect", from: targetIdx },
          });
        }
        if (curse.source != null && allowLeech !== false) {
          applyLeech(curse.source, dmgToSelf);
        }
        pushEvt({ type: "curse_damage", target: targetIdx, amount: dmgToSelf, source: curse.source });
        applyDamage(targetIdx, dmgToSelf, { sourceIdx: curse.source, kind: "curse" });
        return 0;
      }

      u.hp = Math.min(u.maxHp, u.hp + effective);
      if (sourceIdx != null && units[sourceIdx]) units[sourceIdx].stats.healingDone += effective;
      else u.stats.healingDone += effective;

      let overShield = 0;
      if (overflow > 0 && u.gear.overflowShield > 0) {
        overShield = addShield(targetIdx, Math.floor(overflow * u.gear.overflowShield), "overheal");
      }
      if (isRonin(u)) {
        u.charge = Math.min(10, u.charge + 1);
      }
      if (effective > 0 || overShield > 0) {
        pushEvt({ type: "heal", target: targetIdx, amount: effective, overflowShield: overShield, reason: reason || "heal" });
      }
      return effective;
    }

    function applyLeech(attackerIdx, damage) {
      if (attackerIdx == null || damage <= 0) return;
      const u = units[attackerIdx];
      if (u.hp <= 0) return;
      const rates = [];
      for (let i = 0; i < u.tags.length; i++) {
        if (u.tags[i].kind === "leech") rates.push(u.tags[i].value);
      }
      if (u.gear.missingHpLifesteal) {
        const frac = u.hp / u.maxHp;
        if (frac > 0 && frac < 1) {
          const band = Math.min(4, Math.floor((1 - frac) / u.gear.missingHpLifesteal.step));
          const rate = (band + 1) * u.gear.missingHpLifesteal.ratePerStep;
          if (rate > 0) rates.push(rate);
        }
      }
      for (let i = 0; i < rates.length; i++) {
        if (u.hp > 0) doHeal(attackerIdx, damage * rates[i], attackerIdx, false, "leech");
      }
    }

    function releaseProtection(targetIdx) {
      const u = units[targetIdx];
      const prot = getTag(u, "protected");
      if (!prot) return;
      clearTag(u, "protected");
      if (prot.value > 0) {
        doHeal(targetIdx, u.maxHp * prot.value, targetIdx, true, "lethal_save_heal");
      }
    }

    function cleanseUnit(targetIdx) {
      const u = units[targetIdx];
      const debuffs = ["burn", "stun", "blind", "curse", "silence", "weaken", "wound"];
      const removed = [];
      for (let i = u.tags.length - 1; i >= 0; i--) {
        const t = u.tags[i];
        if (debuffs.indexOf(t.kind) >= 0 || (t.kind === "defense" && t.value < 0)) {
          removed.push(t.kind);
          u.tags.splice(i, 1);
        }
      }
      releaseProtection(targetIdx);
      if (removed.length) pushEvt({ type: "cleanse", target: targetIdx, removed });
    }

    function dispelUnit(targetIdx, receiverIdx) {
      const u = units[targetIdx];
      const r = receiverIdx != null ? units[receiverIdx] : null;
      const buffs = ["attack", "taunt", "block", "reflect", "leech", "splash", "hot", "damage_reduce"];
      const removed = [];
      if (u.shieldBuffs > 0) {
        if (r) r.shieldBuffs += u.shieldBuffs;
        u.shieldBuffs = 0;
        removed.push("shield_attack");
      }
      for (let i = u.tags.length - 1; i >= 0; i--) {
        const t = u.tags[i];
        if (buffs.indexOf(t.kind) < 0) continue;
        if (t.kind === "leech" && t.turns < 0) continue; // permanent gear leech cannot be dispelled
        u.tags.splice(i, 1);
        removed.push(t.kind);
        if (r) addTag(r, t.kind, t.turns, t.value, t.source);
      }
      if (removed.length) pushEvt({ type: r ? "steal_buff" : "dispel", target: targetIdx, receiver: receiverIdx, removed });
    }

    function triggerShieldShatter(sourceIdx, brokenTargetIdx, triggeringDamage) {
      if (sourceIdx == null) return;
      const src = units[sourceIdx];
      if (!src || src.side === units[brokenTargetIdx].side || !src.gear.shatter) return;
      const { teamDmgBonus, burstRatio, maxStacks } = src.gear.shatter;
      const allies = liveSide(src.side);
      for (let i = 0; i < allies.length; i++) {
        const ally = units[allies[i]];
        ally.shatterBonus = Math.min(maxStacks * teamDmgBonus, ally.shatterBonus + teamDmgBonus);
      }
      src.stats.shatters += 1;
      const burst = Math.round(triggeringDamage * burstRatio);
      pushEvt({ type: "shatter", source: sourceIdx, brokenTarget: brokenTargetIdx, burst, stackBonus: src.shatterBonus });
      if (burst > 0) {
        const foes = liveSide(units[brokenTargetIdx].side).sort((a, b) => (a === brokenTargetIdx ? 1 : b === brokenTargetIdx ? -1 : a - b));
        for (let i = 0; i < foes.length; i++) {
          const j = foes[i];
          if (units[j].hp <= 0) continue;
          let amt = burst;
          if (hasTag(units[j], "reflect") && !hasTag(units[j], "protected")) {
            amt = Math.ceil(resolveReflect(sourceIdx, j, burst, true));
          }
          applyDamage(j, amt, { sourceIdx, kind: "shatter" });
        }
      }
    }

    function applyDamage(targetIdx, rawAmount, optsDmg) {
      const o = optsDmg || {};
      const u = units[targetIdx];
      if (u.hp <= 0 || hasTag(u, "protected") || hasTag(u, "leaf_hide")) return 0;

      let amount = Math.max(0, Math.round(rawAmount));
      if (u.gear.maxHitCap > 0) {
        const cap = Math.floor(u.maxHp * u.gear.maxHitCap);
        const capped = u.shield + Math.max(0, cap - u.damageThisTurn);
        if (amount > capped) amount = capped;
      }

      const killShield = getTag(u, "kill_shield");
      if (killShield && amount >= u.hp + u.shield) {
        const healRate = killShield.value;
        const allies = liveSide(u.side);
        for (let i = 0; i < allies.length; i++) clearTag(units[allies[i]], "kill_shield");
        addTag(u, "protected", -1, healRate);
        addTag(u, "stun", 1, 1);
        u.stats.lethalSaves += 1;
        pushEvt({ type: "lethal_save", target: targetIdx, healRate });
        return 0;
      }

      if (o.leechFrom != null) applyLeech(o.leechFrom, amount);

      const hadShield = u.shield > 0;
      const blockedByShield = Math.min(u.shield, amount);
      u.shield -= blockedByShield;
      const hpLoss = Math.min(u.hp, amount - blockedByShield);
      u.hp -= hpLoss;
      if (u.gear.maxHitCap > 0) u.damageThisTurn += hpLoss;

      if (u.shield <= 0) {
        u.shield = 0;
        u.shieldBuffs = 0;
        clearTag(u, "thorns");
        clearTag(u, "bomb");
      }

      const totalInflicted = blockedByShield + hpLoss;
      u.stats.dmgTaken += totalInflicted;
      const dmgOwner = o.sourceIdx != null ? o.sourceIdx : o.leechFrom;
      if (dmgOwner != null && units[dmgOwner] && units[dmgOwner].side !== u.side) {
        units[dmgOwner].stats.dmgDealt += totalInflicted;
      }

      if (o.hitLog) {
        if (o.hitLog.type === "box_explode") {
          pushEvt({ type: "box_explode", target: targetIdx, amount: totalInflicted, shieldAbsorbed: blockedByShield });
        } else if (o.hitLog.type === "burn_tick") {
          pushEvt({ type: "burn_tick", target: targetIdx, source: o.hitLog.source, damage: totalInflicted, shieldAbsorbed: blockedByShield });
        } else if (o.hitLog.type === "reflect") {
          if (totalInflicted > 0) pushEvt({ type: "reflect", from: o.hitLog.from, to: targetIdx, amount: totalInflicted });
        } else {
          pushEvt({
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
        if (dmgOwner != null && units[dmgOwner] && units[dmgOwner].side !== u.side) {
          units[dmgOwner].stats.kills += 1;
        }
        pushEvt({ type: "ko", target: targetIdx, killer: dmgOwner });
      }

      if (hadShield && u.shield <= 0) {
        triggerShieldShatter(dmgOwner, targetIdx, amount);
      }
      return { hpLoss, blockedByShield, totalInflicted };
    }

    function checkAvoided(attackerIdx, targetIdx, optsAv) {
      const o = optsAv || {};
      const a = units[attackerIdx];
      const t = units[targetIdx];
      if (hasTag(t, "protected") || hasTag(t, "leaf_hide")) {
        pushEvt({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: "protected" });
        return true;
      }
      const block = getTag(t, "block");
      if (block) {
        clearTag(t, "block");
        let followShield = 0;
        if (block.value > 0) followShield = addShield(targetIdx, t.maxHp * block.value, "block_shield");
        pushEvt({ type: "blocked", attacker: attackerIdx, target: targetIdx, followShield });
        return true;
      }
      if (o.dodge !== false && o.aimed !== false && hasTag(t, "stealth")) {
        pushEvt({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: "stealth" });
        return true;
      }
      if (o.dodge === false || a.side === t.side) return false;
      const blind = hasTag(a, "blind");
      if (blind) {
        if (rng.chance(0.5)) {
          t.stats.dodges += 1;
          pushEvt({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: "blind" });
          return true;
        }
        return false;
      }
      if (a.gear.noDodge) return false;
      const useSkillDodge = o.isSkill !== undefined ? o.isSkill : inSkillCast;
      const dodgeProb = useSkillDodge ? t.gear.abilityDodge : t.crt;
      if (dodgeProb > 0 && rng.chance(dodgeProb)) {
        t.stats.dodges += 1;
        pushEvt({ type: "avoided", attacker: attackerIdx, target: targetIdx, reason: useSkillDodge ? "ability_dodge" : "dodge" });
        return true;
      }
      return false;
    }

    function resolveReflect(attackerIdx, defenderIdx, raw, storedMode) {
      const t = units[defenderIdx];
      const refl = getTag(t, "reflect");
      if (!refl) return raw;
      const rate = refl.value;
      const reflAmt = storedMode ? Math.ceil(raw * rate) : Math.round(raw * rate);
      if (reflAmt > 0 && !checkAvoided(defenderIdx, attackerIdx, { dodge: true, aimed: false })) {
        const res = applyDamage(attackerIdx, reflAmt, {
          sourceIdx: defenderIdx,
          leechFrom: defenderIdx,
          kind: "reflect",
          hitLog: { type: "reflect", from: defenderIdx },
        });
        const dealt = res && res.totalInflicted ? res.totalInflicted : 0;
        if (dealt > 0) {
          if (t.storesInjuries || effectiveForm(t) === "trumpy") {
            const limit = Math.round(0.4 * t.maxHp);
            t.stored = Math.min(limit, t.stored + Math.ceil(dealt * 2.5));
          }
          if (isRonin(t)) {
            t.charge = Math.min(10, t.charge + 1);
          }
        }
      }
      return raw * (1 - rate);
    }

    function boxExplosion(victimIdx, boxPower, boxOwnerIdx) {
      const victim = units[victimIdx];
      if (victim.hp <= 0) return;
      if (checkAvoided(victimIdx, victimIdx, { dodge: false })) return;
      // Exact skill_model.py box_explosion formula: Lv.99 PvP calibrated 600/74, else inverse-defense curve
      let raw = victim.level === 99
        ? (boxPower * 600) / 74
        : (boxPower * 1560) / (300 + Math.max(0, dynamicDef(victim, 0)));
      const refl = getTag(victim, "reflect");
      if (refl) raw *= (1 - refl.value);
      const dmg = Math.round(raw);
      applyDamage(victimIdx, dmg, { sourceIdx: boxOwnerIdx, kind: "box", hitLog: { type: "box_explode" } });
    }

    function reduceCopyCd(u) {
      for (let i = 0; i < u.kit.length; i++) {
        const k = u.kit[i];
        if (k.indexOf("lama_") === 0 && k.indexOf("evo_1") > 0 && u.cd[k] > 0) {
          u.cd[k] -= 1;
          if (u.cd[k] <= 0) delete u.cd[k];
        }
      }
    }

    function settleHit(attackerIdx, targetIdx, power, optsHit) {
      const o = optsHit || {};
      const a = units[attackerIdx];
      const t = units[targetIdx];
      if (a.hp <= 0 || t.hp <= 0) return null;

      // Mystery Box interception
      const box = getTag(t, "box");
      if (box) {
        const remaining = t.boxesLeft || 3;
        const correct = rng.chance(1 / remaining);
        t.boxesLeft = remaining - 1;
        if (correct || t.boxesLeft <= 1) {
          clearTag(t, "box");
          t.boxesLeft = 0;
        }
        const victim = correct ? targetIdx : attackerIdx;
        const blasts = correct ? remaining - 1 : 1;
        pushEvt({ type: "box_guess", attacker: attackerIdx, owner: targetIdx, correct, blasts });
        for (let b = 0; b < blasts; b++) {
          if (units[victim].hp > 0) boxExplosion(victim, box.value, targetIdx);
        }
        if (!correct) reduceCopyCd(t);
        return null;
      }

      if (checkAvoided(attackerIdx, targetIdx, { dodge: true, aimed: o.aimed, isSkill: !o.basic })) {
        return null;
      }

      const calc = computeRawHit(attackerIdx, targetIdx, power, o.basic);
      const isCrit = o.basic && rng.chance(a.crt);
      if (isCrit) a.stats.crits += 1;
      let raw = calc.normal * (isCrit ? 2 : 1);

      // Moku Pile On 40% damage reduction
      const dmgRed = getTag(t, "damage_reduce");
      if (dmgRed) raw *= (1 - dmgRed.value);

      const thorns = getTag(t, "thorns");
      const afterReflect = Math.round(resolveReflect(attackerIdx, targetIdx, raw, false));

      // Fox Staff (Blossoming Wand) 10% spirit bounce on basic attack
      if (o.basic && a.gear.spiritBounce && rng.chance(a.gear.spiritBounce.chance)) {
        const { primaryScale, secondaryScale } = a.gear.spiritBounce;
        const extra1 = Math.ceil(afterReflect * primaryScale);
        const others = liveSide(1 - a.side).filter((x) => x !== targetIdx);
        let bounceTarget = null;
        let extra2 = 0;
        if (others.length >= 2) {
          bounceTarget = rng.choice(others);
          extra2 = Math.ceil(afterReflect * secondaryScale);
        }
        pushEvt({ type: "spirit_bounce", attacker: attackerIdx, primary: targetIdx, extra1, secondary: bounceTarget, extra2 });
        applyDamage(targetIdx, extra1, { sourceIdx: attackerIdx, leechFrom: attackerIdx, kind: "spirit_bounce" });
        if (bounceTarget != null && extra2 > 0) {
          applyDamage(bounceTarget, extra2, { sourceIdx: attackerIdx, leechFrom: attackerIdx, kind: "spirit_bounce" });
        }
      }

      const shieldBefore = t.shield;
      applyDamage(targetIdx, afterReflect, {
        sourceIdx: attackerIdx,
        leechFrom: attackerIdx,
        kind: o.basic ? "basic" : "skill",
        hitLog: { attacker: attackerIdx, crit: isCrit, match: calc.match },
      });

      if (hasTag(t, "protected")) {
        if (shieldBefore > 0 && t.shield <= 0) return afterReflect;
        return null;
      }

      if (thorns && a.hp > 0) {
        addTag(a, "stun", 1, 1);
        pushEvt({ type: "status", target: attackerIdx, kind: "stun", turns: 1, reason: "thorns" });
        if (thorns.value > 1 && t.shield > 0) thorns.value -= 1;
        else clearTag(t, "thorns");
      }

      return afterReflect;
    }

    function tickUnit(uIdx, phase) {
      const u = units[uIdx];
      if (u.hp <= 0) return;
      const snapshot = u.tags.slice();
      for (let i = 0; i < snapshot.length; i++) {
        const tag = snapshot[i];
        if (u.tags.indexOf(tag) < 0 || tag.turns < 0 || u.hp <= 0) continue;
        const timing = (tag.kind === "hot" || tag.kind === "burn") ? "round"
          : (tag.kind === "box" || tag.kind === "bomb" || tag.kind === "leaf_hide") ? "begin"
          : "end";
        if (timing !== phase) continue;

        if (tag.kind === "hot") {
          doHeal(uIdx, tag.value, tag.source, true, "hot");
        } else if (tag.kind === "burn") {
          const srcIdx = tag.source != null ? tag.source : uIdx;
          const power = tag.value;
          const calc = computeRawHit(srcIdx, uIdx, power, false);
          let amt = calc.normal;
          if (!checkAvoided(srcIdx, uIdx, { dodge: false })) {
            if (units[srcIdx].side !== u.side) {
              amt = resolveReflect(srcIdx, uIdx, amt, false);
            }
            applyDamage(uIdx, Math.round(amt), { sourceIdx: srcIdx, leechFrom: srcIdx !== uIdx ? srcIdx : null, kind: "burn", hitLog: { type: "burn_tick", source: srcIdx } });
          }
        }

        if (tag.turns <= 1) {
          if (tag.kind === "copy") u.copied = -1;
          if (tag.kind === "box") {
            const extraBoxes = Math.max(0, u.boxesLeft - 1);
            for (let b = 0; b < extraBoxes; b++) {
              const foes = liveSide(1 - u.side);
              if (!foes.length) break;
              boxExplosion(rng.choice(foes), tag.value, uIdx);
              reduceCopyCd(u);
            }
            u.boxesLeft = 0;
          }
          if (tag.kind === "bomb" && u.shield > 0) {
            const foes = liveSide(1 - u.side);
            const pool = u.shield;
            u.shield = 0;
            u.shieldBuffs = 0;
            clearTag(u, "thorns");
            clearTag(u, "bomb");
            if (foes.length) {
              const each = Math.ceil(pool / foes.length);
              pushEvt({ type: "bomb_explode", source: uIdx, total: pool, each });
              for (let f = 0; f < foes.length; f++) {
                if (!checkAvoided(uIdx, foes[f], { dodge: true, aimed: false })) {
                  applyDamage(foes[f], each, { sourceIdx: uIdx, leechFrom: uIdx, kind: "bomb", hitLog: { attacker: uIdx, crit: false, match: "neutral" } });
                }
              }
            }
          }
          if (tag.kind === "leaf_hide") {
            const pos = u.tags.indexOf(tag);
            if (pos >= 0) u.tags.splice(pos, 1);
            const foes = liveSide(1 - u.side);
            pushEvt({ type: "leaf_ambush", source: uIdx, count: foes.length });
            for (let f = 0; f < foes.length; f++) {
              settleHit(uIdx, foes[f], tag.value || 75, { aimed: false, basic: false });
            }
            continue;
          }
          const idx = u.tags.indexOf(tag);
          if (idx >= 0) u.tags.splice(idx, 1);
          if (tag.kind === "stun") releaseProtection(uIdx);
        } else {
          tag.turns -= 1;
        }
      }
    }

    function runRoundStart() {
      for (let i = 0; i < units.length; i++) {
        if (units[i].hp > 0) units[i].gearRounds += 1;
      }

      // Soulkeeper Bottoms 8% cooldown reset
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (u.hp > 0 && u.gear.roundCdReset > 0 && Object.keys(u.cd).length > 0) {
          if (rng.chance(u.gear.roundCdReset)) {
            u.cd = {};
            pushEvt({ type: "cd_reset", target: i });
          }
        }
      }

      // Nina Wach'a round stance alternation event
      for (let side = 0; side < 2; side++) {
        const team = liveSide(side);
        if (team.length && sideGear[side].flags.switchStats) {
          const u0 = units[team[0]];
          const isDmg = (u0.gearRounds + (u0.ninaStart === "def" ? 1 : 0)) % 2 === 0;
          pushEvt({ type: "nina_switch", side, stance: isDmg ? "dmg" : "def" });
        }
      }

      // Judicator's Staff HP Equalize (before Burn/HoT; does not count as Heal)
      for (let side = 0; side < 2; side++) {
        const team = liveSide(side);
        if (team.length >= 2 && sideGear[side].flags.hpEqualize) {
          let ratioSum = 0;
          for (let i = 0; i < team.length; i++) ratioSum += units[team[i]].hp / units[team[i]].maxHp;
          const avg = ratioSum / team.length;
          for (let i = 0; i < team.length; i++) {
            units[team[i]].hp = Math.max(1, Math.round(units[team[i]].maxHp * avg));
          }
          pushEvt({ type: "hp_equalize", side, pct: Math.round(avg * 1000) / 10 });
        }
      }

      // Mainframe max-stack AoE Overload pulse
      for (let side = 0; side < 2; side++) {
        const team = liveSide(side);
        const fl = sideGear[side].flags;
        if (team.length && fl.maxStackPulse > 0 && fl.roundGrowth.length > 0) {
          const ready = team.filter((idx) => fl.roundGrowth.every((g) => units[idx].gearRounds >= g.maxRounds));
          if (ready.length) {
            const sourceIdx = ready.reduce((best, cur) => (units[cur].level > units[best].level ? cur : best), ready[0]);
            const foes = liveSide(1 - side);
            pushEvt({ type: "mainframe_pulse", side, source: sourceIdx });
            for (let f = 0; f < foes.length; f++) {
              const calc = computeRawHit(sourceIdx, foes[f], fl.maxStackPulse, false);
              if (!checkAvoided(sourceIdx, foes[f], { dodge: false })) {
                applyDamage(foes[f], calc.normal, { sourceIdx, leechFrom: sourceIdx, kind: "pulse", hitLog: { attacker: sourceIdx, crit: false, match: calc.match } });
              }
            }
          }
        }
      }

      // Dynamic speed re-sort if Mainframe Bottom active
      if (hasSpeedGrowth) {
        turnOrder = turnOrder.slice().sort((a, b) => {
          const diff = currentSpeed(units[b]) - currentSpeed(units[a]);
          return Math.abs(diff) > 1e-9 ? diff : turnOrder.indexOf(a) - turnOrder.indexOf(b);
        });
      }

      // Periodic Burn & HoT ticks
      for (let i = 0; i < units.length; i++) {
        if (units[i].hp > 0) tickUnit(i, "round");
      }
    }

    function legalActions(actorIdx) {
      const u = units[actorIdx];
      if (hasTag(u, "stun")) return [{ skill: "pass", target: actorIdx }];
      const friends = liveSide(u.side);
      const foes = liveSide(1 - u.side);
      const visible = foes.filter((j) => !hasTag(units[j], "stealth"));
      const boxes = visible.filter((j) => hasTag(units[j], "box"));
      const taunts = visible.filter((j) => hasTag(units[j], "taunt"));
      const forced = boxes.length ? boxes : (taunts.length ? taunts : foes);

      const moves = [];
      const kit = effectiveKit(u);
      const silenced = hasTag(u, "silence");
      const splash = hasTag(u, "splash");

      for (let i = 0; i < kit.length; i++) {
        const sk = kit[i];
        if ((u.cd[sk] || 0) > 0 || (silenced && sk !== "direct_attack")) continue;
        const cfg = skills[sk];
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
          targets = targets.filter((j) => j < 0 || !hasTag(units[j], "box"));
        }
        for (let t = 0; t < targets.length; t++) {
          moves.push({ skill: sk, target: targets[t] });
        }
      }
      return moves.length ? moves : [{ skill: "pass", target: actorIdx }];
    }

    function pickAutoAction(actorIdx, policy) {
      const moves = legalActions(actorIdx);
      if (moves.length === 1) return moves[0];
      const bySkill = {};
      const skillList = [];
      for (let i = 0; i < moves.length; i++) {
        const sk = moves[i].skill;
        if (!bySkill[sk]) { bySkill[sk] = []; skillList.push(sk); }
        bySkill[sk].push(moves[i].target);
      }

      if (policy === "spell" && skillList.length > 1) {
        const nonBasic = skillList.filter((k) => k !== "direct_attack");
        const chosenSkill = rng.choice(nonBasic);
        return { skill: chosenSkill, target: rng.choice(bySkill[chosenSkill]) };
      }

      if (policy === "focus") {
        const u = units[actorIdx];
        const allies = liveSide(u.side);
        const foes = liveSide(1 - u.side);
        let chosen = skillList.find((k) => k !== "direct_attack") || skillList[0];

        if (bySkill.zoomba_evo_2 && !foes.every((j) => hasTag(units[j], "blind"))) chosen = "zoomba_evo_2";
        if (bySkill.zoomba_evo_1 && allies.some((j) => units[j].hp < units[j].maxHp * 0.68 || hasTag(units[j], "stun"))) chosen = "zoomba_evo_1";
        if (bySkill.squill_evo_1 && allies.some((j) => units[j].hp < units[j].maxHp * 0.65)) chosen = "squill_evo_1";
        const aoePrio = ["yutu_action1", "karu_action1", "niska_action1", "matoka_action1", "inti_action1", "lama_legendary_evo_2", "hotpot_evo_2"];
        for (let i = 0; i < aoePrio.length; i++) {
          if (bySkill[aoePrio[i]] && foes.length > 1) { chosen = aoePrio[i]; break; }
        }
        const optsTargets = bySkill[chosen];
        if (optsTargets.length === 1) return { skill: chosen, target: optsTargets[0] };
        const cfg = skills[chosen];
        if (cfg.target_team === "same") {
          let bestT = optsTargets[0];
          for (let i = 1; i < optsTargets.length; i++) {
            if (units[optsTargets[i]].hp / units[optsTargets[i]].maxHp < units[bestT].hp / units[bestT].maxHp) bestT = optsTargets[i];
          }
          return { skill: chosen, target: bestT };
        }
        if (cfg.target_team === "both") {
          const woundedAlly = allies.find((j) => units[j].hp < units[j].maxHp * 0.55);
          if (woundedAlly != null && optsTargets.indexOf(woundedAlly) >= 0) return { skill: chosen, target: woundedAlly };
        }
        const foeOpts = optsTargets.filter((j) => j >= 0 && units[j].side !== u.side);
        const pool = foeOpts.length ? foeOpts : optsTargets;
        let bestTarget = pool[0];
        let bestScore = Infinity;
        for (let i = 0; i < pool.length; i++) {
          const j = pool[i];
          const tu = units[j];
          const sc = tu.hp + tu.shield + (hasTag(tu, "protected") ? 9000 : 0) + (hasTag(tu, "reflect") ? 2200 : 0) - (tu.role === "Support" ? 750 : 0);
          if (sc < bestScore) { bestScore = sc; bestTarget = j; }
        }
        return { skill: chosen, target: bestTarget };
      }

      // Default: In-game Standard Auto-Play (uniform over available skills, then uniform over legal targets)
      const chosenSkill = rng.choice(skillList);
      return { skill: chosenSkill, target: rng.choice(bySkill[chosenSkill]) };
    }

    function executeSkill(actorIdx, skillId, targetIdx) {
      const a = units[actorIdx];
      const cfg = skills[skillId];
      const d = cfg.data || {};
      const foes = liveSide(1 - a.side);

      if (skillId === "direct_attack") a.stats.basicCast += 1;
      else a.stats.skillsCast += 1;

      if (d.copy) {
        a.copied = targetIdx;
        if (units[targetIdx].id === "trumpy") a.storesInjuries = true;
        addTag(a, "copy", 1, 1);
        pushEvt({ type: "copy", actor: actorIdx, target: targetIdx });
        return;
      }

      if (d.boxDamage) {
        addTag(a, "box", 1, d.boxDamage.value);
        a.boxesLeft = 3;
        pushEvt({ type: "status", target: actorIdx, kind: "box", turns: 1 });
        return;
      }

      if (d.absorb) {
        const stored = a.stored;
        if (targetIdx >= 0 && units[targetIdx].side === a.side) {
          doHeal(targetIdx, stored, actorIdx, true, "absorb_heal");
        } else if (targetIdx >= 0 && hasTag(units[targetIdx], "box")) {
          settleHit(actorIdx, targetIdx, 0, { aimed: true, basic: false });
        } else if (targetIdx >= 0 && stored > 0 && !checkAvoided(actorIdx, targetIdx, { dodge: true, aimed: true, isSkill: true })) {
          const dealt = Math.ceil(resolveReflect(actorIdx, targetIdx, stored, true));
          applyDamage(targetIdx, dealt, { sourceIdx: actorIdx, leechFrom: actorIdx, kind: "absorb", hitLog: { attacker: actorIdx, crit: false, match: "neutral" } });
        }
        a.stored = 0;
        return;
      }

      if (d.explosiveShield) {
        const added = addShield(actorIdx, a.maxHp * d.explosiveShield.value, "explosive_shield");
        addTag(a, "bomb", d.explosiveShield.turns, added);
        pushEvt({ type: "status", target: actorIdx, kind: "bomb", turns: d.explosiveShield.turns });
        return;
      }

      if (d.leafHide) {
        addTag(a, "taunt", d.taunt ? d.taunt.turns : 1, 1);
        addTag(a, "leaf_hide", d.leafHide.turns, d.leafHide.aoePower);
        pushEvt({ type: "status", target: actorIdx, kind: "taunt", turns: 1 });
        pushEvt({ type: "status", target: actorIdx, kind: "leaf_hide", turns: d.leafHide.turns });
        return;
      }

      const empowered = skillId.indexOf("fox_") === 0 && d.empowered && a.charge >= 3;
      const extra = empowered ? d.empowered : {};
      if (empowered) {
        a.charge = 0;
        pushEvt({ type: "empowered", actor: actorIdx });
      }

      const groupAttack = cfg.target_type === "all" || (hasTag(a, "splash") && (skillId === "direct_attack" || skillId === "rako_evo_1"));
      let targets = groupAttack
        ? (cfg.target_team === "same" ? liveSide(a.side) : foes.slice())
        : [targetIdx];

      const aim = targetIdx >= 0
        ? targetIdx
        : (targets.find((j) => !hasTag(units[j], "stealth")) ?? (targets[0] ?? -1));

      const dmgSpec = d.damage || null;
      if (dmgSpec && dmgSpec.weight) {
        const hitsCount = rng.weighted([1, 2, 3], dmgSpec.weight);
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
          const liveFoes = liveSide(1 - a.side);
          const others = liveFoes.filter((x) => x !== lastTarget);
          const choices = skillId === "ronin_action_2" ? others : (others.length ? others : liveFoes);
          if (!choices.length) break;
          j = rng.choice(choices);
        }
        lastTarget = j;
        const t = units[j];
        if (!t || t.hp <= 0) continue;

        if (skillId === "ronin_action_2") {
          const dealt = settleHit(actorIdx, j, dmgSpec.value, { aimed: j === targetIdx, basic: false });
          if (dealt != null && d.shieldModifier) {
            addShield(actorIdx, Math.floor(dealt * d.shieldModifier.value), "ronin_shield");
          }
          continue;
        }

        if (skillId === "fox_grass_evo_2" && empowered) {
          if (hasTag(t, "stealth")) {
            clearTag(t, "stealth");
            pushEvt({ type: "reveal", target: j });
          }
        }

        if (dmgSpec) {
          const mult = (1 + (extra.value || 0)) * Math.pow(1 + (dmgSpec.bounceModifier || 0), n);
          const power = dmgSpec.value * mult;
          const hpBefore = t.hp;
          const dealt = settleHit(actorIdx, j, power, { aimed: j === aim, basic: skillId === "direct_attack" });
          if (dealt == null) {
            if (dmgSpec.bounceModifier != null) break;
            continue;
          }
          totalDealt += dealt;
          if (skillId === "fox_evo_1") a.charge = Math.min(3, a.charge + 1);
          if (d.bloodthirst) {
            const basis = (skillId === "karu_action0" || skillId === "karu_action1") ? dealt : (hpBefore - t.hp);
            doHeal(actorIdx, basis * d.bloodthirst.value, actorIdx, false, "bloodthirst");
          }
        } else if (skillId === "zoomba_evo_2") {
          if (hasTag(t, "box") || checkAvoided(actorIdx, j, { dodge: true, aimed: true, isSkill: true })) continue;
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
          let val = spec.value !== undefined ? spec.value : 1;
          if (kind === "defense" && skillId === "niska_action0") {
            const cur = getTag(t, "defense");
            val = Math.max(-0.8, (cur ? cur.value : 0) + val);
          }
          addTag(t, kind, spec.turns || 1, val, kind === "curse" ? actorIdx : null);
          pushEvt({ type: "status", target: j, kind, turns: spec.turns || 1, value: val });
        }

        if (d.dispel) dispelUnit(j, null);
        if (d.stealBuffs) dispelUnit(j, actorIdx);
        if (merged.reveal && hasTag(t, "stealth")) {
          clearTag(t, "stealth");
          pushEvt({ type: "reveal", target: j });
        }
        if (merged.burn) {
          addTag(t, "burn", merged.burn.turns, merged.burn.value, actorIdx);
          pushEvt({ type: "status", target: j, kind: "burn", turns: merged.burn.turns });
        }
        if (d.reflect) {
          addTag(t, "reflect", d.reflect.turns || 1, d.reflect.value);
          pushEvt({ type: "status", target: j, kind: "reflect", turns: d.reflect.turns || 1, value: d.reflect.value });
        }
        if (d.bloodthirst && !dmgSpec) {
          addTag(t, "leech", 1, d.bloodthirst.value);
          pushEvt({ type: "status", target: j, kind: "leech", turns: 1, value: d.bloodthirst.value });
        }
        if (d.heal) {
          doHeal(j, a.maxHp * d.heal.value, actorIdx, true, "skill_heal");
        }
        if (d.cleanse) {
          cleanseUnit(j);
        }
        if (d.healOvertime) {
          addTag(t, "hot", d.healOvertime.turns, t.maxHp * d.healOvertime.value, actorIdx);
          pushEvt({ type: "status", target: j, kind: "hot", turns: d.healOvertime.turns });
        }
        if (d.blockShield) {
          addTag(t, "block", -1, d.blockShield.value || 0);
          pushEvt({ type: "status", target: j, kind: "block", turns: -1 });
        } else if (d.shield) {
          addShield(j, t.maxHp * d.shield.value, skillId);
        }
        if (d.thorns) {
          addTag(t, "thorns", -1, d.thorns);
          pushEvt({ type: "status", target: j, kind: "thorns", turns: -1 });
        }
        if (d.shieldAttackBuff) {
          t.shieldBuffs += 1;
          pushEvt({ type: "status", target: j, kind: "shield_attack", turns: -1, value: d.shieldAttackBuff });
        }
        if (d.damageBuff) {
          addTag(t, "attack", d.damageBuff.turns || 1, d.damageBuff.value);
          pushEvt({ type: "status", target: j, kind: "attack", turns: d.damageBuff.turns || 1, value: d.damageBuff.value });
        }
      }

      if (skillId === "ronin_action_2") a.charge = 0;
      if (d.damageToShield && totalDealt > 0) {
        addShield(actorIdx, Math.floor(totalDealt * d.damageToShield), skillId);
      }
    }

    /* ---------- Main Combat Loop ---------- */
    const log = [];
    let round = 1;
    let turns = 0;
    let actor = turnOrder[0];

    if (recordLog) {
      log.push({
        step: 0,
        round: 1,
        kind: "start",
        queue: turnOrder.slice(),
        events: [],
        snapshot: snapshotUnits(),
      });
    }

    while (turns < MAX_ACTIONS && checkWinner() === null) {
      const u = units[actor];
      if (u.hp <= 0) {
        // Advance to next alive
        const curPos = turnOrder.indexOf(actor);
        let found = -1;
        for (let step = 1; step <= turnOrder.length; step++) {
          const nextIdx = turnOrder[(curPos + step) % turnOrder.length];
          if (units[nextIdx].hp > 0) { found = nextIdx; break; }
        }
        if (found < 0) break;
        actor = found;
        continue;
      }

      turns += 1;
      const actingIdx = u.idx;
      currentEvents = recordLog ? [] : null;
      const preTags = u.tags.slice();

      // Select legal action BEFORE decrementing cooldowns (matches skill_model.py begin_action)
      const sidePolicy = (sideConfigs[u.side] && sideConfigs[u.side].ai) || "auto";
      const move = pickAutoAction(actingIdx, sidePolicy);

      // Tick down acting unit's existing cooldowns
      const cdKeys = Object.keys(u.cd);
      for (let c = 0; c < cdKeys.length; c++) {
        u.cd[cdKeys[c]] -= 1;
        if (u.cd[cdKeys[c]] <= 0) delete u.cd[cdKeys[c]];
      }

      if (move.skill !== "pass") {
        inSkillCast = move.skill !== "direct_attack";
        try {
          executeSkill(actingIdx, move.skill, move.target);
        } finally {
          inSkillCast = false;
        }
        const cdVal = (skills[move.skill] && skills[move.skill].cd) || 0;
        if (cdVal > 0 && !(skills[move.skill].data && skills[move.skill].data.absorb)) {
          u.cd[move.skill] = cdVal;
        }
      } else {
        pushEvt({ type: "stun_skip", actor: actingIdx });
      }

      // End-of-turn aging ONLY for tags that existed before this action
      for (let i = 0; i < preTags.length; i++) {
        const tag = preTags[i];
        if (u.tags.indexOf(tag) < 0 || tag.turns < 0 || u.hp <= 0) continue;
        if (tag.kind === "hot" || tag.kind === "burn" || tag.kind === "box" || tag.kind === "bomb" || tag.kind === "leaf_hide") continue;
        if (tag.turns <= 1) {
          if (tag.kind === "copy") u.copied = -1;
          const idx = u.tags.indexOf(tag);
          if (idx >= 0) u.tags.splice(idx, 1);
          if (tag.kind === "stun") releaseProtection(actingIdx);
        } else {
          tag.turns -= 1;
        }
      }

      for (let i = 0; i < units.length; i++) units[i].damageThisTurn = 0;

      const stepRound = round;
      const roundEvents = [];
      let keepTurn = Boolean(skills[move.skill] && skills[move.skill].data && skills[move.skill].data.copy && u.hp > 0);

      if (!keepTurn && checkWinner() === null) {
        const cursor = turnOrder.indexOf(actingIdx);
        for (let step = 1; step <= turnOrder.length; step++) {
          const pos = (cursor + step) % turnOrder.length;
          if (pos === 0) {
            round += 1;
            const savedEvents = currentEvents;
            currentEvents = recordLog ? roundEvents : null;
            runRoundStart();
            currentEvents = savedEvents;
            if (checkWinner() !== null) break;
          }
          const nextIdx = turnOrder[pos];
          if (units[nextIdx].hp > 0) {
            const savedEvents = currentEvents;
            currentEvents = recordLog ? roundEvents : null;
            tickUnit(nextIdx, "begin");
            currentEvents = savedEvents;
            if (units[nextIdx].hp > 0 || checkWinner() !== null) {
              actor = nextIdx;
              break;
            }
          }
        }
      }

      if (recordLog) {
        log.push({
          step: turns,
          round: stepRound,
          nextRound: round,
          kind: "turn",
          actor: actingIdx,
          side: u.side,
          skill: move.skill,
          target: move.target,
          events: currentEvents,
          roundEvents,
          snapshot: snapshotUnits(),
        });
      }
    }

    const winner = checkWinner() ?? 0;
    const teamStats = [0, 1].map((side) => {
      const members = units.filter((u) => u.side === side);
      const alive = members.filter((u) => u.hp > 0).length;
      const hp = members.reduce((s, u) => s + u.hp, 0);
      const maxHp = members.reduce((s, u) => s + u.maxHp, 0);
      const shield = members.reduce((s, u) => s + u.shield, 0);
      return {
        alive,
        total: members.length,
        hp,
        maxHp,
        hpPct: maxHp ? Math.round((hp / maxHp) * 1000) / 10 : 0,
        shield,
      };
    });

    const highlights = {
      lethalSaves: units.reduce((s, u) => s + u.stats.lethalSaves, 0),
      shatters: units.reduce((s, u) => s + u.stats.shatters, 0),
      crits: units.reduce((s, u) => s + u.stats.crits, 0),
      dodges: units.reduce((s, u) => s + u.stats.dodges, 0),
    };

    return {
      winner,
      rounds: round,
      turns,
      seed,
      teamStats,
      highlights,
      units: units.map((u) => ({
        idx: u.idx,
        side: u.side,
        id: u.id,
        name: u.name,
        stage: u.stage,
        level: u.level,
        element: u.element,
        role: u.role,
        maxHp: u.maxHp,
        hp: u.hp,
        shield: u.shield,
        alive: u.hp > 0,
        spd: u.baseSpd,
        crt: u.crt,
        stats: u.stats,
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

  function runBatch(config, zeesData, simData, elementsData, count, baseSeed) {
    const n = Math.max(1, Math.min(1000, Math.round(Number(count) || 1)));
    const seed0 = Number.isFinite(Number(baseSeed)) ? Math.round(Number(baseSeed)) : 1000;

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
      const mSeed = seed0 + i;
      const res = simulateMatch(config, zeesData, simData, elementsData, { seed: mSeed, recordLog: false });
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
        index: i + 1,
        seed: mSeed,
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

    return {
      count: n,
      baseSeed: seed0,
      winsA,
      winsB,
      draws,
      winRateA: winsA / n,
      winRateB: winsB / n,
      drawRate: draws / n,
      ciA: wilsonCI(winsA, n),
      ciB: wilsonCI(winsB, n),
      avgTurns: totalTurns / n,
      avgRounds: totalRounds / n,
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

  return {
    vitality,
    scaleCoreStat,
    getBaseStats,
    evalTraitPowerUps,
    evalEquipment,
    computeUnitPanel,
    previewHit,
    simulateMatch,
    runBatch,
    createRng,
  };
});

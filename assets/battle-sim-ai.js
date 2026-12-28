/* Browser & Node Tactical Lookahead AI ("tactical") for Zeeverse Battle Simulator.
 * Pure read-only move evaluator: models human-level tactical decision making
 * (~0.06-0.30s/move calibrated play style) while executing in <0.15 ms/move in JS.
 * Deterministic (zero RNG side effects) so match seeds remain 100% reproducible.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ZeeBattleAI = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DEBUFF_WEIGHTS = {
    stun: 0.72,
    curse: 0.62,
    silence: 0.42,
    blind: 0.40,
    burn: 0.30,
    wound: 0.25,
    weaken: 0.22,
    defense: 0.18,
  };

  const BUFF_WEIGHTS = {
    reflect: 0.78,
    taunt: 0.56,
    attack: 0.52,
    damage_reduce: 0.48,
    block: 0.46,
    splash: 0.50,
    hot: 0.34,
    leech: 0.32,
  };

  function stepsUntilTurn(turnOrder, units, actorIdx, targetIdx) {
    if (actorIdx === targetIdx) return 0;
    const startPos = turnOrder.indexOf(actorIdx);
    if (startPos < 0) return 3;
    let aliveSteps = 0;
    for (let s = 1; s <= turnOrder.length; s++) {
      const idx = turnOrder[(startPos + s) % turnOrder.length];
      if (units[idx].hp <= 0) continue;
      aliveSteps += 1;
      if (idx === targetIdx) return aliveSteps;
    }
    return Math.max(1, aliveSteps);
  }

  function unitThreat(u, ctx) {
    if (!u || u.hp <= 0) return 0;
    const { hasTag, getTag } = ctx;
    let base = 1.0;
    if (u.role === "Support") base = 1.18;
    else if (u.role === "Damage") base = 1.15;
    else base = 0.96;

    // Specific high-impact species threat boosts
    if (u.id === "zoomba" || u.id === "squill") base += 0.24;
    if (u.id === "inti" || u.id === "yutu" || u.id === "karu" || u.id === "matoka" || u.id === "niska") base += 0.22;
    if (u.id === "sacred-inaji" || u.id === "inaji") base += 0.12 + Math.min(6, u.charge || 0) * 0.06;
    if (u.id === "chomp" || u.id === "fipsa" || u.id === "wapsa" || u.id === "rako") base += 0.12;

    if (hasTag(u, "attack")) base *= 1.28;
    if (hasTag(u, "splash")) base *= 1.35;
    if (u.shieldBuffs > 0) base *= 1.2;
    if (hasTag(u, "stun")) base *= 0.42;
    if (hasTag(u, "blind")) base *= 0.62;
    if (hasTag(u, "silence")) base *= 0.72;
    if (hasTag(u, "protected") || hasTag(u, "leaf_hide")) base *= 0.2;
    const weak = getTag(u, "weaken");
    if (weak) base *= 0.85;
    return base;
  }

  function expectedHitProb(actor, target, isBasic, isSkill, aimed, ctx) {
    const { hasTag } = ctx;
    if (target.hp <= 0) return 0;
    if (hasTag(target, "protected") || hasTag(target, "leaf_hide")) return 0;
    if (hasTag(target, "block")) return 0;
    if (aimed && hasTag(target, "stealth")) return 0;
    if (hasTag(actor, "blind")) return 0.5;
    let dodge = 0;
    if (isBasic) {
      dodge = actor.gear.noNaturalDodge ? 0 : 0.125;
    } else if (isSkill) {
      dodge = target.gear.abilityDodge || 0;
    }
    return Math.max(0.05, 1 - dodge);
  }

  function expectedSingleHitDmg(actorIdx, targetIdx, power, isBasic, isSkill, aimed, ctx) {
    const { units, computeRawHit, hasTag, getTag } = ctx;
    const a = units[actorIdx];
    const t = units[targetIdx];
    if (!t || t.hp <= 0) return { dmg: 0, hpLoss: 0, shBreak: false, reflectBack: 0, hitProb: 0, blocked: false };

    if (hasTag(t, "protected") || hasTag(t, "leaf_hide")) {
      return { dmg: 0, hpLoss: 0, shBreak: false, reflectBack: 0, hitProb: 0, blocked: false };
    }
    if (hasTag(t, "block")) {
      return { dmg: 0, hpLoss: 0, shBreak: false, reflectBack: 0, hitProb: 0, blocked: true };
    }
    const hitProb = expectedHitProb(a, t, isBasic, isSkill, aimed, ctx);
    if (hitProb <= 0) {
      return { dmg: 0, hpLoss: 0, shBreak: false, reflectBack: 0, hitProb: 0, blocked: false };
    }

    const calc = computeRawHit(actorIdx, targetIdx, power, isBasic);
    const critMult = 1 + Math.max(0, Math.min(1, a.crt || 0.15));
    let expected = calc.normal * critMult;

    // Damage reduction on target
    const dr = getTag(t, "damage_reduce");
    if (dr && dr.value > 0) expected *= Math.max(0.1, 1 - dr.value);

    // Reflect split
    const refl = getTag(t, "reflect");
    let reflectBack = 0;
    if (refl && refl.value > 0) {
      reflectBack = expected * refl.value * hitProb;
      expected *= Math.max(0.1, 1 - refl.value);
    }

    const totalExpected = expected * hitProb;
    const shAbsorb = Math.min(t.shield, totalExpected);
    let hpLoss = Math.max(0, totalExpected - shAbsorb);

    // Anunnaki Mask 40% single-turn HP cap
    if (t.gear.maxHitCap > 0) {
      const cap = Math.floor(t.maxHp * t.gear.maxHitCap);
      const remCap = Math.max(0, cap - (t.damageThisTurn || 0));
      if (hpLoss > remCap) hpLoss = remCap;
    }

    const shBreak = t.shield > 0 && totalExpected >= t.shield * 0.92;
    return {
      dmg: shAbsorb + hpLoss,
      hpLoss: Math.min(t.hp, hpLoss),
      shBreak,
      reflectBack,
      hitProb,
      blocked: false,
    };
  }

  function estimateIncomingThreat(unitIdx, ctx) {
    const { units, liveSide, turnOrder, hasTag } = ctx;
    const u = units[unitIdx];
    const foes = liveSide(1 - u.side);
    let threat = 0;
    for (let i = 0; i < foes.length; i++) {
      const f = units[foes[i]];
      if (hasTag(f, "stun") || hasTag(f, "protected")) continue;
      const steps = stepsUntilTurn(turnOrder, units, unitIdx, foes[i]);
      if (steps <= foes.length + 1) {
        const proximity = 1 / (0.65 + 0.35 * steps);
        const blindFactor = hasTag(f, "blind") ? 0.55 : 1.0;
        threat += unitThreat(f, ctx) * proximity * blindFactor;
      }
    }
    return threat;
  }

  function countDispelValue(u, steal, ctx) {
    let val = 0;
    if (u.shieldBuffs > 0) val += 0.55 * u.shieldBuffs;
    for (let i = 0; i < u.tags.length; i++) {
      const tg = u.tags[i];
      if (tg.kind === "leech" && tg.turns < 0) continue;
      const w = BUFF_WEIGHTS[tg.kind];
      if (w) val += w * (tg.turns > 1 ? 1.15 : 1.0);
    }
    return steal ? val * 1.85 : val;
  }

  function scoreMove(actorIdx, move, ctx) {
    const { units, skills, turnOrder, sideGear, hasTag, getTag, liveSide } = ctx;
    const a = units[actorIdx];
    const skId = move.skill;
    const tgt = move.target;
    if (skId === "pass") return -999;

    const cfg = skills[skId];
    if (!cfg) return -500;
    const d = cfg.data || {};
    const allies = liveSide(a.side);
    const foes = liveSide(1 - a.side);
    const isBasic = skId === "direct_attack";
    const isSkill = !isBasic;
    const aGear = sideGear[a.side].flags;
    const eGear = sideGear[1 - a.side].flags;

    const empowered = skId.indexOf("fox_") === 0 && d.empowered && a.charge >= 3;
    const extra = empowered ? d.empowered : {};
    const merged = Object.assign({}, d, extra);

    let score = 0;

    // ---------- 1. Special Non-Standard Mechanics ----------
    if (d.copy && tgt >= 0) {
      const tu = units[tgt];
      const v = unitThreat(tu, ctx);
      const isGoodCopy = (tu.id === "inti" || tu.id === "yutu" || tu.id === "karu" || tu.id === "matoka" || tu.id === "niska" || tu.id === "sacred-inaji" || tu.id === "chomp") ? 0.55 : 0.15;
      return 1.05 + v * 0.65 + isGoodCopy;
    }

    if (d.boxDamage) {
      const incoming = estimateIncomingThreat(actorIdx, ctx);
      const hpFrac = a.hp / a.maxHp;
      return 0.75 + incoming * 0.52 + (hpFrac < 0.7 ? 0.35 : 0);
    }

    if (d.absorb) {
      const stored = a.stored || 0;
      if (stored <= 0) return -1.8;
      if (tgt >= 0 && units[tgt].side === a.side) {
        const ally = units[tgt];
        const missing = ally.maxHp - ally.hp;
        if (hasTag(ally, "curse")) return -2.5;
        const healAmt = Math.min(missing, stored * (1 + ally.gear.moreHeal));
        const urgency = ally.hp / ally.maxHp < 0.45 ? 1.8 : 1.0;
        return (healAmt / ally.maxHp) * 1.9 * urgency - 0.15;
      }
      if (tgt >= 0) {
        const tu = units[tgt];
        if (hasTag(tu, "protected") || hasTag(tu, "block") || hasTag(tu, "box") || hasTag(tu, "leaf_hide")) return -1.4;
        const refl = getTag(tu, "reflect");
        const reflRate = refl ? refl.value : 0;
        const dealt = stored * (1 - reflRate);
        const effHp = tu.hp + tu.shield;
        let sc = (Math.min(effHp, dealt) / tu.maxHp) * 2.15;
        if (dealt >= effHp && !hasTag(tu, "kill_shield")) sc += 1.55 * unitThreat(tu, ctx);
        if (reflRate > 0) sc -= (stored * reflRate / a.maxHp) * 1.6;
        return sc;
      }
    }

    if (d.explosiveShield) {
      const incoming = estimateIncomingThreat(actorIdx, ctx);
      const alreadyBomb = hasTag(a, "bomb") ? -0.8 : 0;
      const hpNeed = a.hp / a.maxHp < 0.75 ? 0.4 : 0.15;
      return 0.65 + 0.40 * (1 + a.gear.moreShield) + incoming * 0.28 + hpNeed + alreadyBomb + (foes.length > 1 ? 0.25 : 0);
    }

    if (d.leafHide) {
      const incoming = estimateIncomingThreat(actorIdx, ctx);
      const aoeBonus = foes.length * 0.36;
      const saveBonus = a.hp / a.maxHp < 0.65 ? 0.55 : 0.15;
      return 0.85 + incoming * 0.42 + aoeBonus + saveBonus;
    }

    // ---------- 2. Determine Target Pool ----------
    const groupAttack = cfg.target_type === "all" || (hasTag(a, "splash") && (isBasic || skId === "rako_evo_1"));
    const targets = groupAttack
      ? (cfg.target_team === "same" ? allies : foes)
      : (tgt >= 0 ? [tgt] : []);

    // ---------- 3. Damage, Kill, Shield-Shatter, Reflect & Leech ----------
    const dmgSpec = d.damage || null;
    let totalExpectedDealt = 0;
    let expectedKOs = 0;
    let deniedEnemyThreat = 0;

    if (dmgSpec && targets.length > 0) {
      let avgHits = 1;
      if (dmgSpec.weight) {
        avgHits = dmgSpec.weight[0] * 1 + dmgSpec.weight[1] * 2 + dmgSpec.weight[2] * 3;
      } else if (skId === "ronin_action_2") {
        avgHits = 1 + Math.min(10, a.charge || 0);
      }

      const bounceMod = dmgSpec.bounceModifier != null ? dmgSpec.bounceModifier : null;
      const empoweredMult = 1 + (extra.value || 0);

      for (let ti = 0; ti < targets.length; ti++) {
        const j = targets[ti];
        const t = units[j];
        if (!t || t.hp <= 0 || t.side === a.side) continue;

        const power = dmgSpec.value * empoweredMult;
        const aimed = !groupAttack || ti === 0;
        const single = expectedSingleHitDmg(actorIdx, j, power, isBasic, isSkill, aimed, ctx);

        let multHits = avgHits;
        // For ronin_action_2, extra hits bounce onto random other enemies; approximate primary + splash
        if (skId === "ronin_action_2" && foes.length > 1) {
          multHits = 1 + Math.min(10, a.charge || 0) * (1 / foes.length);
        }

        let dmg = single.dmg * multHits;
        let hpLoss = Math.min(t.hp, single.hpLoss * multHits);
        let reflectBack = single.reflectBack * multHits;

        // Fox Staff basic bounce bonus (~10% chance +20% main +22% secondary)
        if (isBasic && aGear.basicSplash && single.hitProb > 0) {
          dmg *= 1.02;
          if (foes.length > 1) score += 0.08 * (dmg / Math.max(1, t.maxHp));
        }

        // Bounce skills (Chomp, Yutu, Wapsa, Gaisma): credit expected secondary bounces onto other enemies
        if (bounceMod != null && foes.length > 2 && single.hitProb > 0) {
          const extraBounces = foes.length - 2;
          const bounceFactor = Math.max(0.4, 1 + bounceMod);
          const avgBounceDmg = single.dmg * bounceFactor * extraBounces * 0.72;
          totalExpectedDealt += avgBounceDmg;
          score += (avgBounceDmg / Math.max(1, t.maxHp)) * 1.45;
        }

        // Ronin extra hits hitting other enemies
        if (skId === "ronin_action_2" && (a.charge || 0) > 0 && foes.length > 1) {
          const splashHits = Math.min(10, a.charge) * ((foes.length - 1) / foes.length);
          const splashDmg = single.dmg * splashHits * 0.85;
          totalExpectedDealt += splashDmg;
          score += (splashDmg / Math.max(1, t.maxHp)) * 1.55;
        }

        totalExpectedDealt += dmg;
        const threat = unitThreat(t, ctx);
        const steps = stepsUntilTurn(turnOrder, units, actorIdx, j);
        const proximity = 1 / (0.6 + 0.4 * steps);

        // Penalty for hitting invulnerable/blocked/boxed/thorns targets
        if (single.blocked) {
          // Breaking block with basic/AoE is okay; wasting big nuke is bad
          score += isBasic ? 0.18 : (groupAttack ? 0.05 : -0.75);
        }
        if (hasTag(t, "protected") || hasTag(t, "leaf_hide")) {
          score -= groupAttack ? 0.05 : 1.9;
        }
        if (hasTag(t, "box")) {
          score -= groupAttack ? 0.1 : 1.15;
        }
        if (hasTag(t, "thorns") && single.hitProb > 0) {
          score -= (groupAttack ? 0.22 : 0.65) * unitThreat(a, ctx);
        }

        // Core damage value (weighted by target threat & proximity)
        const effHpBefore = t.hp + t.shield;
        const fracDealt = Math.min(1.0, dmg / Math.max(1, t.maxHp));
        score += fracDealt * (1.85 + 0.45 * threat);

        // Focus-fire concentration: always commit single-target attacks onto the most wounded viable target
        const hpFracBefore = t.hp / t.maxHp;
        const effFracBefore = Math.min(1.0, effHpBefore / Math.max(1, t.maxHp));
        const hpFracAfter = Math.max(0, (t.hp - hpLoss) / t.maxHp);
        if (effFracBefore < 0.98) {
          if (groupAttack) {
            score += (1 - effFracBefore) * 0.35 * threat;
          } else {
            score += (1 - effFracBefore) * 0.72 * threat;
          }
          if (hpFracBefore < 0.50) score += (groupAttack ? 0.18 : 0.28) * threat;
        }

        // Mace of Souls <50% HP threshold setup bonus
        if (aGear.lowHpExecute && hpFracBefore >= 0.5 && hpFracAfter < 0.5 && hpFracAfter > 0) {
          score += 0.35;
        }

        // Lethal / Soulkeeper Kill-Shield check!
        const hasSave = hasTag(t, "kill_shield");
        if (dmg >= effHpBefore * 0.96 && !hasTag(t, "protected") && !hasTag(t, "leaf_hide")) {
          if (hasSave) {
            // Popping enemy team's once-per-battle Soulkeeper save is valuable; avoid massive overkill with high-CD nuke if basic suffices
            const overkillRatio = dmg / Math.max(1, effHpBefore);
            score += 0.72 * threat - Math.max(0, overkillRatio - 1.4) * (isBasic ? 0.04 : 0.22);
          } else {
            expectedKOs += 1;
            const koBonus = (1.65 + 0.75 * proximity) * threat;
            score += koBonus;
            if (!hasTag(t, "stun")) deniedEnemyThreat += threat * proximity;
          }
        }

        // Sasquatch Mask shield-shatter bonus
        if (aGear.shatter && single.shBreak) {
          score += 0.65 + 0.28 * foes.length;
        }

        // Reflect self-damage penalty (critical to avoid killing self on Sacred Inaji / Trumpy / Chakari!)
        if (reflectBack > 0) {
          const selfFrac = reflectBack / Math.max(1, a.maxHp);
          score -= selfFrac * 1.75 * unitThreat(a, ctx);
          if (reflectBack >= a.hp + a.shield) {
            score -= hasTag(a, "kill_shield") ? 1.1 : 2.6;
          }
        }

        // Bloodthirst / gear leech healing credit (and curse penalty!)
        let leechRate = 0;
        if (d.bloodthirst) leechRate += d.bloodthirst.value;
        for (let k = 0; k < a.tags.length; k++) {
          if (a.tags[k].kind === "leech") leechRate += a.tags[k].value;
        }
        if (a.gear.missingHpLifesteal) {
          const frac = a.hp / a.maxHp;
          if (frac < 1) {
            const band = Math.min(4, Math.floor((1 - frac) / a.gear.missingHpLifesteal.step));
            leechRate += (band + 1) * a.gear.missingHpLifesteal.ratePerStep;
          }
        }
        if (leechRate > 0 && dmg > 0) {
          const rawHeal = dmg * leechRate * (1 + a.gear.moreHeal);
          const missing = Math.max(0, a.maxHp - a.hp);
          const effHeal = Math.min(missing, rawHeal);
          if (hasTag(a, "curse")) {
            score -= (effHeal / a.maxHp) * 2.1;
          } else {
            const leechUrgency = a.hp / a.maxHp < 0.55 ? 2.25 : 1.55;
            score += (effHeal / a.maxHp) * leechUrgency;
          }
        }
      }

      // Ronin Empyrean Echo shield gain + charge economy (prefer building charge if 0, firing when >=2 or lethal)
      if (skId === "ronin_action_2" && d.shieldModifier) {
        const shVal = (totalExpectedDealt * d.shieldModifier.value * (1 + a.gear.moreShield)) / Math.max(1, a.maxHp);
        score += shVal * 0.85;
        if ((a.charge || 0) === 0 && expectedKOs === 0) score -= 0.25;
      }

      // Hotpot Hot Plot damage-to-shield
      if (d.damageToShield && totalExpectedDealt > 0) {
        score += ((totalExpectedDealt * d.damageToShield) / Math.max(1, a.maxHp)) * 0.85;
      }

      // Fox Multi-attack builds charge (1 -> 3 for empowered evo2!)
      if (skId === "fox_evo_1" && (a.charge || 0) < 3) {
        score += 0.36;
      }
      if (empowered) {
        score += 0.42;
      }
    }

    // ---------- 4. Control, Debuffs, Dispel & Buff Steal ----------
    if (cfg.target_team === "other" && targets.length > 0) {
      const firstStunOnly = Boolean(d.firstStun || skId === "chomp_evo_1" || skId === "yutu_action0");
      for (let ti = 0; ti < targets.length; ti++) {
        const j = targets[ti];
        const t = units[j];
        if (!t || t.hp <= 0 || t.side === a.side) continue;
        if (hasTag(t, "protected") || hasTag(t, "leaf_hide")) continue;
        // Blocked / stealthed damage hits (and Bee Gone!) deal null and apply ZERO secondary control/debuffs
        if ((dmgSpec || skId === "zoomba_evo_2") && (hasTag(t, "block") || (!groupAttack && hasTag(t, "stealth")))) continue;
        // Skip status bonus if target is already expected to die from damage
        if (dmgSpec && expectedKOs > 0 && targets.length === 1) continue;

        const threat = unitThreat(t, ctx);
        const steps = stepsUntilTurn(turnOrder, units, actorIdx, j);
        const proximity = 1 / (0.6 + 0.4 * steps);

        if (merged.stun && (!firstStunOnly || ti === 0)) {
          if (!hasTag(t, "stun")) {
            const stunVal = 1.45 * threat * proximity;
            score += stunVal;
            deniedEnemyThreat += threat * proximity * 0.9;
          }
        }
        if (merged.blind && !hasTag(t, "blind")) {
          const blindVal = (t.gear.noNaturalDodge ? 0.65 : 1.05) * threat * proximity * (merged.blind.turns >= 2 ? 1.3 : 1.0);
          score += blindVal;
          deniedEnemyThreat += threat * proximity * 0.45;
        }
        if (merged.silence && !hasTag(t, "silence")) {
          score += 0.80 * threat * proximity;
        }
        if (merged.burn) {
          const enemyHasCleanse = foes.some((idx) => units[idx].id === "zoomba" && !hasTag(units[idx], "stun"));
          const burnScale = enemyHasCleanse ? 0.78 : 1.0;
          const bCalc = ctx.computeRawHit(actorIdx, j, merged.burn.value, false);
          const estBurn = bCalc.normal * merged.burn.turns * 0.92 * burnScale;
          score += (Math.min(t.hp + t.shield, estBurn) / Math.max(1, t.maxHp)) * 1.65;
        }
        if (merged.healToDamage && !hasTag(t, "curse")) {
          const enemyHasHeal = foes.some((idx) => units[idx].id === "zoomba" || units[idx].id === "squill" || units[idx].id === "karu") || eGear.hasHeal || eGear.missingHpLifesteal || hasTag(t, "leech") || hasTag(t, "hot");
          score += (enemyHasHeal ? 0.95 : 0.35) * threat;
        }
        if (merged.healReduction && !hasTag(t, "wound")) {
          const enemyHasHeal = foes.some((idx) => units[idx].id === "zoomba" || units[idx].id === "squill" || units[idx].id === "karu") || hasTag(t, "leech");
          score += enemyHasHeal ? 0.48 : 0.15;
        }
        if (merged.defenceDebuff) {
          score += 0.24 * threat;
        }
        if (merged.damageDebuff) {
          score += 0.35 * threat * proximity;
        }
        if (d.dispel) {
          score += countDispelValue(t, false, ctx);
        }
        if (d.stealBuffs) {
          score += countDispelValue(t, true, ctx);
        }
        if (merged.reveal && hasTag(t, "stealth")) {
          score += 0.65;
        }
      }
    }

    // ---------- 5. Healing, Cleansing, Shields, Taunt & Self-Buffs ----------
    if (cfg.target_team === "same" && targets.length > 0) {
      if (d.heal) {
        let healScore = 0;
        let curseDisaster = 0;
        for (let ti = 0; ti < targets.length; ti++) {
          const ally = units[targets[ti]];
          if (!ally || ally.hp <= 0) continue;
          const wound = getTag(ally, "wound");
          const rawHeal = a.maxHp * d.heal.value * (1 + ally.gear.moreHeal) * (1 - (wound ? wound.value : 0));
          const missing = Math.max(0, ally.maxHp - ally.hp);
          const effHeal = Math.min(missing, rawHeal);
          const overflow = Math.max(0, rawHeal - missing);

          if (hasTag(ally, "curse")) {
            // Zoomba heals BEFORE cleansing! Do not execute cursed wounded allies!
            const selfDmg = effHeal;
            curseDisaster += (selfDmg / ally.maxHp) * 2.4;
            if (selfDmg >= ally.hp + ally.shield) curseDisaster += 3.2;
          } else {
            const hpFrac = ally.hp / ally.maxHp;
            const urgency = hpFrac < 0.40 ? 2.6 : (hpFrac < 0.72 ? 1.85 : (hpFrac < 0.90 ? 1.15 : 0.25));
            healScore += (effHeal / ally.maxHp) * 2.25 * urgency * unitThreat(ally, ctx);
            if (overflow > 0 && ally.gear.overflowShield > 0) {
              healScore += ((overflow * ally.gear.overflowShield) / ally.maxHp) * 0.8;
            }
          }
        }
        score += healScore - curseDisaster;
      }

      if (d.cleanse) {
        for (let ti = 0; ti < targets.length; ti++) {
          const ally = units[targets[ti]];
          if (!ally || ally.hp <= 0) continue;
          let debuffVal = 0;
          for (let k = 0; k < ally.tags.length; k++) {
            const kind = ally.tags[k].kind;
            if (kind === "defense" && ally.tags[k].value >= 0) continue;
            if (DEBUFF_WEIGHTS[kind]) debuffVal += DEBUFF_WEIGHTS[kind];
          }
          if (hasTag(ally, "protected")) debuffVal += 0.65;
          score += debuffVal * unitThreat(ally, ctx);
        }
      }

      if (d.healOvertime && targets.length === 1) {
        const ally = units[targets[0]];
        if (!hasTag(ally, "curse")) {
          const hpNeed = Math.max(0.1, 1 - ally.hp / ally.maxHp);
          score += (0.35 + hpNeed * 1.1) * unitThreat(ally, ctx);
        } else {
          score -= 1.2;
        }
      }

      if (d.shield && !d.blockShield && targets.length === 1) {
        const ally = units[targets[0]];
        const incoming = estimateIncomingThreat(targets[0], ctx);
        const shFrac = d.shield.value * (1 + ally.gear.moreShield);
        score += shFrac * (1.25 + 0.45 * incoming) * (ally.hp / ally.maxHp < 0.65 ? 1.35 : 1.0);
      }

      if (d.blockShield && targets.length === 1) {
        const incoming = estimateIncomingThreat(targets[0], ctx);
        score += (hasTag(units[targets[0]], "block") ? 0.1 : 1.05) + incoming * 0.42;
      }

      if (d.thorns && targets.length === 1) {
        const ally = units[targets[0]];
        const already = hasTag(ally, "thorns") ? -0.75 : 0;
        const tauntBonus = hasTag(ally, "taunt") ? 0.55 : 0;
        const lowBonus = ally.hp / ally.maxHp < 0.7 ? 0.35 : 0.1;
        score += 0.55 + tauntBonus + lowBonus + already;
      }

      if (d.damageBuff && targets.length === 1) {
        const ally = units[targets[0]];
        const steps = stepsUntilTurn(turnOrder, units, actorIdx, targets[0]);
        const atkReady = hasTag(ally, "stun") ? 0.1 : (1 / (0.65 + 0.35 * steps));
        const dmgRole = ally.role === "Damage" ? 1.35 : (ally.id === "sacred-inaji" || ally.id === "inaji" ? 1.25 : 0.75);
        score += 0.60 * d.damageBuff.value * 2 * atkReady * dmgRole * (hasTag(ally, "attack") ? 0.35 : 1.0);
      }

      if (d.shieldAttackBuff) {
        score += a.shieldBuffs < 2 ? 0.68 : 0.2;
      }

      if (d.stealth) {
        const incoming = estimateIncomingThreat(actorIdx, ctx);
        const hpSave = a.hp / a.maxHp < 0.50 ? 0.85 : 0.18;
        score += 0.32 + hpSave + incoming * 0.22;
      }

      if (d.targetAllBuff) {
        score += foes.length >= 2 ? (0.62 + 0.28 * foes.length) : 0.05;
      }

      if (d.taunt) {
        const incoming = estimateIncomingThreat(actorIdx, ctx);
        const fragileAllies = allies.filter((idx) => idx !== actorIdx && units[idx].hp / units[idx].maxHp < 0.72).length;
        const hasOtherAllies = allies.length > 1;
        const surviveFactor = a.hp / a.maxHp > 0.28 || d.reflect || d.damageReduce || d.blockShield ? 1.0 : 0.35;
        const alreadyTaunt = hasTag(a, "taunt") ? -0.45 : 0;
        score += (hasOtherAllies ? (0.62 + incoming * 0.44 + fragileAllies * 0.42) : 0.15) * surviveFactor + alreadyTaunt;
      }

      if (d.reflect) {
        const incoming = estimateIncomingThreat(actorIdx, ctx);
        const already = hasTag(a, "reflect") ? -0.6 : 0;
        const roninBoost = (a.id === "sacred-inaji" || a.id === "inaji") ? 0.55 : 0.18;
        score += (0.58 + incoming * 0.62 + roninBoost) * (foes.length >= 2 ? 1.18 : 0.8) + already;
      }

      if (d.damageReduce && !d.reflect) {
        const incoming = estimateIncomingThreat(actorIdx, ctx);
        score += 0.30 + incoming * 0.35;
      }
    }

    // ---------- 6. 1-Ply Enemy Counter-Reply Tempo Bonus ----------
    // Credit denying an immediate enemy turn (via KO or Stun/Blind) when our team has low-HP units at risk
    if (deniedEnemyThreat > 0) {
      const lowestAllyFrac = allies.reduce((mn, idx) => Math.min(mn, units[idx].hp / units[idx].maxHp), 1.0);
      const teamDanger = lowestAllyFrac < 0.5 ? 1.45 : 1.0;
      score += deniedEnemyThreat * 0.32 * teamDanger;
    }

    // Slight tie-breaker preferring active skills over bare basic when equal, and lower-HP foes
    if (isSkill) score += 0.02;
    if (tgt >= 0 && units[tgt] && units[tgt].side !== a.side) {
      score += (1 - units[tgt].hp / Math.max(1, units[tgt].maxHp)) * 0.03;
    }

    return score;
  }

  function chooseAction(ctx) {
    const { actorIdx, moves } = ctx;
    if (!moves || moves.length <= 1) return moves && moves[0] ? moves[0] : { skill: "pass", target: actorIdx };

    let bestMove = moves[0];
    let bestScore = -Infinity;
    for (let i = 0; i < moves.length; i++) {
      const sc = scoreMove(actorIdx, moves[i], ctx);
      if (sc > bestScore) {
        bestScore = sc;
        bestMove = moves[i];
      }
    }
    return bestMove;
  }

  function pickAction(ctx) {
    const { actorIdx, policy, moves, units, skills, rng, hasTag, liveSide } = ctx;
    if (!moves || moves.length <= 1) return moves && moves[0] ? moves[0] : { skill: "pass", target: actorIdx };
    if (policy === "tactical") return chooseAction(ctx);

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

  return {
    pickAction,
    chooseAction,
    scoreMove,
  };
});

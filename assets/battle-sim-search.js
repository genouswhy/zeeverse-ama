/**
 * Zero-dependency isomorphic Expectimax search, valuation, and tactics core.
 *
 * Shared verbatim between:
 *   - Offline Node.js accelerator (EncounterAdapter = combat_model_zeeverse.js)
 *   - Public Web Worker simulator (EncounterAdapter = battle-sim-engine.js)
 *
 * Contains NO combat rules, NO private data, and ONLY the 10 whitelisted
 * public leaf-valuation float coefficients.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ZeeExpectimaxCore = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Whitelisted 10 public leaf-valuation coefficients (no room/archive metadata).
  const DEFAULT_WEIGHTS = Object.freeze({
    health: 3.320361895614369,
    alive: 2.1323094254300745,
    shield: 1.8515304519653588,
    initiative: 0.21542931011697963,
    ready: 0.706278374659551,
    reserve: 1.2709488266520403,
    pressure: 0.8595404095543089,
    tempo: 0.6066919921113284,
    capacity: 2.056760784891635,
    level: 1.5756134500680221,
  });

  const WEIGHT_KEYS = Object.freeze([
    'health', 'alive', 'shield', 'initiative', 'ready',
    'reserve', 'pressure', 'tempo', 'capacity', 'level',
  ]);

  const MIN_EFFECTIVE_HEAL_PERCENT = 80;
  const HEAL_SCORE_MARGIN = 0.01;
  const MAX_SAFE_TIER = 4503599627370496; // 2 ** 52

  class SearchBudgetError extends Error {
    constructor(message) {
      super(message || 'search budget');
      this.name = 'SearchBudgetError';
    }
  }

  class CapExceededError extends Error {
    constructor() {
      super('distribution cap exceeded');
      this.name = 'CapExceededError';
    }
  }

  /** Banker's rounding (round half to even), matching Python round(). */
  function pyRound(x) {
    if (!Number.isFinite(x)) return x;
    const f = Math.floor(x);
    const diff = x - f;
    let res;
    if (diff > 0.5) res = f + 1;
    else if (diff < 0.5) res = f;
    else res = (f % 2 === 0) ? f : f + 1;
    return res === 0 ? 0 : res;
  }

  /** Compensated IEEE-754 summation matching CPython math.fsum(). */
  function fsum(values) {
    const partials = [];
    for (let k = 0; k < values.length; k++) {
      let x = values[k];
      if (!Number.isFinite(x)) {
        let total = 0;
        for (let j = 0; j < values.length; j++) total += values[j];
        return total;
      }
      let i = 0;
      for (let j = 0; j < partials.length; j++) {
        let y = partials[j];
        if (Math.abs(x) < Math.abs(y)) {
          const tmp = x; x = y; y = tmp;
        }
        const hi = x + y;
        const lo = y - (hi - x);
        if (lo !== 0) {
          partials[i++] = lo;
        }
        x = hi;
      }
      partials.length = i;
      if (x !== 0) partials.push(x);
    }
    let n = partials.length;
    let hi = 0;
    if (n > 0) {
      hi = partials[--n];
      while (n > 0) {
        const x = hi;
        const y = partials[--n];
        hi = x + y;
        const lo = y - (hi - x);
        if (lo !== 0) {
          if (n > 0) {
            const prev = partials[n - 1];
            if ((lo < 0 && prev < 0) || (lo > 0 && prev > 0)) {
              const y2 = lo * 2;
              const x2 = hi + y2;
              if (y2 === x2 - hi) hi = x2;
            }
          }
          break;
        }
      }
    }
    return hi;
  }

  function isClose(a, b, absTol) {
    return Math.abs(a - b) <= absTol;
  }

  function tagKind(key) {
    const idx = key.indexOf('\0');
    return idx >= 0 ? key.slice(0, idx) : key;
  }

  function valEqual(a, b) {
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!valEqual(a[i], b[i])) return false;
      }
      return true;
    }
    return false;
  }

  function unitEqual(a, b) {
    if (a === b) return true;
    if (a.hp !== b.hp || a.shield !== b.shield || a.charge !== b.charge ||
        a.stored !== b.stored || a.copied !== b.copied ||
        a.shield_buffs !== b.shield_buffs || a.effect_serial !== b.effect_serial ||
        a.boxes_left !== b.boxes_left || a.stores_injuries !== b.stores_injuries ||
        a.injury_limit !== b.injury_limit ||
        a.removed_healing_modifier !== b.removed_healing_modifier ||
        a.gear_rounds !== b.gear_rounds ||
        a.damage_this_turn !== b.damage_this_turn ||
        a.shatter_bonus !== b.shatter_bonus) {
      return false;
    }
    // Optional web-engine extra scalar fields (harmless undefined === undefined in zeeverse)
    if (a.damage_reduce !== b.damage_reduce ||
        a.damage_reduce_turns !== b.damage_reduce_turns ||
        a.extra_turn_used !== b.extra_turn_used ||
        a.dead_turn !== b.dead_turn) {
      return false;
    }
    const aCdKeys = Object.keys(a.cd);
    const bCdKeys = Object.keys(b.cd);
    if (aCdKeys.length !== bCdKeys.length) return false;
    for (let i = 0; i < aCdKeys.length; i++) {
      const k = aCdKeys[i];
      if (!Object.prototype.hasOwnProperty.call(b.cd, k) || a.cd[k] !== b.cd[k]) return false;
    }
    const aTagKeys = Object.keys(a.tags);
    const bTagKeys = Object.keys(b.tags);
    if (aTagKeys.length !== bTagKeys.length) return false;
    for (let i = 0; i < aTagKeys.length; i++) {
      const k = aTagKeys[i];
      if (!Object.prototype.hasOwnProperty.call(b.tags, k)) return false;
      const av = a.tags[k];
      const bv = b.tags[k];
      if (av[0] !== bv[0] || !valEqual(av[1], bv[1])) return false;
    }
    return true;
  }

  function boardEqual(a, b) {
    if (a === b) return true;
    if (a.actor !== b.actor) return false;
    if (a.units.length !== b.units.length) return false;
    const ao = a.turn_order;
    const bo = b.turn_order;
    if (ao.length !== bo.length) return false;
    for (let i = 0; i < ao.length; i++) {
      if (ao[i] !== bo[i]) return false;
    }
    // Optional web-engine round/turn counters when carried explicitly
    if (a.round_num !== b.round_num) return false;
    for (let i = 0; i < a.units.length; i++) {
      if (!unitEqual(a.units[i], b.units[i])) return false;
    }
    return true;
  }

  function actionKey(action) {
    return action[0] + '\x1f' + action[1];
  }

  function actionEqual(a, b) {
    return a[0] === b[0] && a[1] === b[1];
  }

  // Deterministic sfc32 PRNG for bounded fallback sampling (zero external deps).
  function hashSeed32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function createSfc32Rng(seedStr) {
    let a = hashSeed32(seedStr + '#a');
    let b = hashSeed32(seedStr + '#b');
    let c = hashSeed32(seedStr + '#c');
    let d = hashSeed32(seedStr + '#d') | 1;
    function nextUint32() {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return t >>> 0;
    }
    // Warm up 12 rounds
    for (let i = 0; i < 12; i++) nextUint32();
    const rng = {
      random() {
        return nextUint32() / 4294967296;
      },
      bernoulli(p) {
        if (p <= 0) return false;
        if (p >= 1) return true;
        return this.random() < p;
      },
      chance(p) {
        return this.bernoulli(p);
      },
      choice(items) {
        if (!items.length) throw new Error('empty choice');
        return items[Math.floor(this.random() * items.length)];
      },
      choices(items, weights) {
        const total = fsum(weights);
        let r = this.random() * total;
        for (let i = 0; i < items.length; i++) {
          r -= weights[i];
          if (r <= 0 && weights[i] > 0) return [items[i]];
        }
        for (let i = items.length - 1; i >= 0; i--) {
          if (weights[i] > 0) return [items[i]];
        }
        throw new Error('empty weighted choices');
      },
    };
    return rng;
  }

  // Exact conditional event-prefix replayer with optional hard branch ceiling.
  class Choices {
    constructor(prefix, pending, cap, existingEdges) {
      this.prefix = prefix;
      this.pending = pending;
      this.cap = cap;
      this.existingEdges = existingEdges;
      this.path = [];
      this.mass = 1.0;
    }

    _select(items, weights) {
      if (items.length !== weights.length) {
        throw new Error('bad chance distribution');
      }
      for (let i = 0; i < weights.length; i++) {
        if (weights[i] < 0 || !Number.isFinite(weights[i])) {
          throw new Error('bad chance distribution');
        }
      }
      const total = fsum(weights);
      if (!total) {
        throw new Error('empty chance distribution');
      }
      const depth = this.path.length;
      let index;
      if (depth < this.prefix.length) {
        index = this.prefix[depth];
      } else {
        const positives = [];
        for (let i = 0; i < weights.length; i++) {
          if (weights[i]) positives.push(i);
        }
        index = positives[0];
        if (positives.length > 1) {
          const projected = this.existingEdges + 1 + this.pending.length + (positives.length - 1);
          if (projected > this.cap) {
            throw new CapExceededError();
          }
          for (let k = positives.length - 1; k >= 1; k--) {
            const alt = this.path.slice();
            alt.push(positives[k]);
            this.pending.push(alt);
          }
        }
      }
      this.path.push(index);
      this.mass *= weights[index] / total;
      return items[index];
    }

    bernoulli(p) {
      if (p === 0 || p === 1) return Boolean(p);
      return this._select([true, false], [p, 1 - p]);
    }

    chance(p) {
      return this.bernoulli(p);
    }

    choice(items) {
      const w = new Array(items.length);
      for (let i = 0; i < items.length; i++) w[i] = 1;
      return this._select(items, w);
    }

    choices(items, weights) {
      return [this._select(items, weights)];
    }
  }

  /**
   * Enumerate all chance outcomes of advance(board, action, rng).
   * If cap is finite and branches exceed cap, discard the partial enumeration
   * and draw sampledDraws complete unbiased transitions (all counted against budget).
   */
  function distribution(advance, board, action, opts) {
    const cap = (opts && opts.cap != null && opts.cap > 0) ? opts.cap : Infinity;
    const sampledDraws = (opts && opts.sampledDraws > 0) ? opts.sampledDraws : 6;
    const seedTag = (opts && opts.seedTag) ? opts.seedTag : '0';
    const pending = [[]];
    const edges = [];
    try {
      while (pending.length > 0) {
        if (edges.length + pending.length > cap) {
          throw new CapExceededError();
        }
        const roll = new Choices(pending.pop(), pending, cap, edges.length);
        const child = advance(board, action, roll);
        edges.push([roll.mass, child]);
      }
      const masses = new Array(edges.length);
      for (let i = 0; i < edges.length; i++) masses[i] = edges[i][0];
      if (!isClose(fsum(masses), 1.0, 1e-10)) {
        throw new Error('missing chance mass');
      }
      return { edges, exact: true };
    } catch (err) {
      if (!(err instanceof CapExceededError)) {
        throw err;
      }
      // Partial exact tree is discarded completely; draw unbiased full transitions.
      const sampled = [];
      const w = 1.0 / sampledDraws;
      for (let d = 0; d < sampledDraws; d++) {
        const rng = createSfc32Rng(seedTag + '|d=' + d);
        const child = advance(board, action, rng);
        sampled.push([w, child]);
      }
      return { edges: sampled, exact: false };
    }
  }

  // Exact IEEE-754 float -> BigInt dyadic rational for extreme subnormal/huge quotas.
  const _f64Buf = new ArrayBuffer(8);
  const _f64View = new DataView(_f64Buf);

  function floatToDyadic(x) {
    _f64View.setFloat64(0, x, false);
    const hi = _f64View.getUint32(0, false);
    const lo = _f64View.getUint32(4, false);
    const expBits = (hi >>> 20) & 0x7ff;
    const fracHi = hi & 0xfffff;
    let mantissa;
    let shift;
    if (expBits === 0) {
      mantissa = (BigInt(fracHi) << 32n) | BigInt(lo);
      shift = -1074;
    } else {
      mantissa = (1n << 52n) | (BigInt(fracHi) << 32n) | BigInt(lo);
      shift = expBits - 1023 - 52;
    }
    return { mantissa, shift };
  }

  function split(nodes, weights) {
    if (nodes === null || nodes === undefined) {
      return new Array(weights.length).fill(null);
    }
    if (!weights.length) return [];
    if (nodes === 0) return new Array(weights.length).fill(0);
    const reserve = nodes >= weights.length ? 1 : 0;
    const remaining = nodes - reserve * weights.length;
    const total = fsum(weights);
    if (total <= 0 || !Number.isFinite(total)) {
      throw new Error('invalid quota weights');
    }
    const scale = remaining < MAX_SAFE_TIER ? (remaining / total) : Infinity;
    if (!Number.isFinite(scale)) {
      const dyadics = weights.map(floatToDyadic);
      let minShift = Infinity;
      for (let i = 0; i < dyadics.length; i++) {
        if (dyadics[i].shift < minShift) minShift = dyadics[i].shift;
      }
      const exact = dyadics.map((d) => d.mantissa << BigInt(d.shift - minShift));
      let denom = 0n;
      for (let i = 0; i < exact.length; i++) denom += exact[i];
      const remBig = BigInt(remaining);
      const qArr = new Array(weights.length);
      const rArr = new Array(weights.length);
      let sumAssigned = 0;
      const assigned = new Array(weights.length);
      for (let i = 0; i < weights.length; i++) {
        const prod = remBig * exact[i];
        const q = prod / denom;
        const r = prod % denom;
        qArr[i] = Number(q);
        rArr[i] = r;
        assigned[i] = reserve + qArr[i];
        sumAssigned += assigned[i];
      }
      const order = Array.from({ length: weights.length }, (_, i) => i);
      order.sort((a, b) => (rArr[b] > rArr[a] ? 1 : rArr[b] < rArr[a] ? -1 : 0));
      const leftover = nodes - sumAssigned;
      for (let k = 0; k < leftover; k++) assigned[order[k]] += 1;
      return assigned;
    }
    const ideal = new Array(weights.length);
    const assigned = new Array(weights.length);
    const frac = new Array(weights.length);
    let sumAssigned = 0;
    for (let i = 0; i < weights.length; i++) {
      const x = scale * weights[i];
      const ix = Math.trunc(x);
      ideal[i] = x;
      assigned[i] = reserve + ix;
      frac[i] = x - ix;
      sumAssigned += assigned[i];
    }
    const order = Array.from({ length: weights.length }, (_, i) => i);
    order.sort((a, b) => frac[b] - frac[a]);
    const leftover = nodes - sumAssigned;
    for (let k = 0; k < leftover; k++) assigned[order[k]] += 1;
    return assigned;
  }

  function guardSplit(nodes, weights, window) {
    if (nodes === null || nodes === undefined || window <= 1 ||
        weights.length < 2 || nodes >= window * weights.length) {
      return split(nodes, weights);
    }
    const blocks = Math.floor(nodes / window);
    const extra = nodes - blocks * window;
    const grants = split(blocks, weights).map((n) => n * window);
    if (extra) {
      let bestIdx = 0;
      let bestVal = weights[0];
      for (let i = 1; i < weights.length; i++) {
        if (weights[i] > bestVal) {
          bestVal = weights[i];
          bestIdx = i;
        }
      }
      grants[bestIdx] += extra;
    }
    return grants;
  }

  // ---- Leaf Value & V3 Carry-Over Valuation (duel_value.py + duel_v3.py) ----

  class ValueCache {
    constructor(adapter) {
      const len = adapter.maximum.length;
      this.slots = new Array(len).fill(null);
      this.sides = adapter.sides.slice();
      this.n = [0, 0];
      this.capacity = [0, 0];
      this.levels = [0, 0];
      for (let i = 0; i < len; i++) {
        const s = this.sides[i];
        this.n[s] += 1;
        this.capacity[s] += adapter.maximum[i];
        this.levels[s] += adapter.profiles[i].level;
      }
    }
  }

  function unitTerms(adapter, board, i, u, maximum, controlTempo, heist) {
    let ready = 0;
    let tempo = 0.0;
    let pressure = 0.0;
    const t = u.tags;
    const stunned = Object.prototype.hasOwnProperty.call(t, 'stun');
    const silenced = Object.prototype.hasOwnProperty.call(t, 'silence');
    const kit = adapter.kits[u.copied >= 0 ? u.copied : i];
    let hasRonin2 = false;
    for (let k = 0; k < kit.length; k++) {
      const sk = kit[k];
      if (sk === 'ronin_action_2') hasRonin2 = true;
      if (!stunned && !silenced && sk !== 'direct_attack' && !(u.cd[sk] > 0) &&
          (sk !== 'trumpy_evo_2' || u.stored > 0)) {
        ready += 1;
      }
    }
    let reserve = Math.min(1.0, u.stored / maximum);
    let bounces = 0.0;
    if (u.charge && hasRonin2) {
      const wait = Math.max(u.cd.ronin_action_2 || 0, (stunned || silenced) ? 1 : 0);
      bounces = 0.12 * Math.min(10, u.charge) / (1 + wait);
      const blind = t.blind ? t.blind[0] : 0;
      if (heist && (blind < 0 || blind > wait)) {
        bounces *= 0.5;
      }
    } else {
      reserve += 0.12 * Math.min(3, u.charge);
    }
    const blinded = Object.prototype.hasOwnProperty.call(t, 'blind');
    if (controlTempo) {
      tempo -= (stunned ? 1 : 0) + 0.5 * (blinded ? 1 : 0) + 0.35 * (silenced ? 1 : 0);
    } else {
      tempo -= 0.35 * (silenced ? 1 : 0);
    }
    const hasTaunt = Object.prototype.hasOwnProperty.call(t, 'taunt');
    const tagKeys = Object.keys(t);
    for (let k = 0; k < tagKeys.length; k++) {
      const key = tagKeys[k];
      const duration = t[key][0];
      const kind = tagKind(key);
      const rate = duration < 0 ? 1.0 : Math.min(duration, 3) / 2;
      if (kind === 'reflect' && hasTaunt) continue;
      if (kind === 'hot' || kind === 'attack' || kind === 'leech' ||
          kind === 'spell_leech' || kind === 'reflect' || kind === 'stealth' ||
          kind === 'block' || kind === 'protected' || kind === 'splash' ||
          kind === 'thorns' || kind === 'bomb' || kind === 'bomb_all' ||
          kind === 'leaf_hide' || kind === 'damage_reduce') {
        pressure += rate;
      } else if (kind === 'burn' || kind === 'weaken' || kind === 'wound' || kind === 'curse') {
        pressure -= rate * (kind === 'curse' ? 2 : 1);
      }
    }
    return [ready, reserve, tempo, pressure, bounces];
  }

  function guardPressure(adapter, board, order, cursor, live, pressure) {
    const cover = [0.0, 0.0];
    const len = order.length;
    for (let step = len - 1; step >= 0; step--) {
      const i = order[(cursor + step) % len];
      const u = board.units[i];
      if (!u.hp) continue;
      const s = adapter.sides[i];
      if (cover[1 - s] && !Object.prototype.hasOwnProperty.call(u.tags, 'stun')) {
        pressure[1 - s] += cover[1 - s] / live[s];
      }
      if (Object.prototype.hasOwnProperty.call(u.tags, 'reflect') &&
          Object.prototype.hasOwnProperty.call(u.tags, 'taunt')) {
        cover[s] = Math.max(cover[s], u.tags.reflect[1]);
      }
    }
  }

  function unitSurvival(u, maximum) {
    let hp = (u.hp + u.shield) / maximum;
    const tags = u.tags;
    if (Object.prototype.hasOwnProperty.call(tags, 'protected') ||
        Object.prototype.hasOwnProperty.call(tags, 'block') ||
        Object.prototype.hasOwnProperty.call(tags, 'leaf_hide')) {
      hp += 0.20;
    }
    if (Object.prototype.hasOwnProperty.call(tags, 'damage_reduce')) {
      hp += 0.10;
    }
    if (Object.prototype.hasOwnProperty.call(tags, 'stealth')) {
      hp += 0.10;
    }
    if (Object.prototype.hasOwnProperty.call(tags, 'curse')) {
      hp -= 0.10;
    }
    const clamped = Math.min(1, Math.max(0, hp) / 0.55);
    const rem = 1 - clamped;
    return 1 - rem * rem;
  }

  function vector(adapter, board, opts) {
    const controlTempo = (opts && opts.controlTempo !== undefined) ? opts.controlTempo : true;
    const memoArg = opts ? opts.memo : null;
    const cover = opts ? opts.cover : null;
    const heist = Boolean(opts && opts.heist);
    const order = (board.turn_order && board.turn_order.length) ? board.turn_order : adapter.turnOrder;
    const cursor = order.indexOf(board.actor);
    const roster = (memoArg instanceof ValueCache) ? memoArg : null;
    let n, capacity, levels, memo;
    if (roster === null) {
      n = [0, 0];
      capacity = [0, 0];
      levels = [0, 0];
      memo = null;
    } else {
      n = roster.n;
      capacity = roster.capacity;
      levels = roster.levels;
      memo = roster.slots;
    }
    const live = [0, 0];
    const health = [0, 0];
    const shield = [0, 0];
    const ready = [0, 0];
    const reserve = [0.0, 0.0];
    const bounces = [0.0, 0.0];
    const saves = [0.0, 0.0];
    const tempo = [0.0, 0.0];
    const pressure = [0.0, 0.0];
    let guarded = false;
    const units = board.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const maximum = adapter.maximum[i];
      let s;
      if (roster === null) {
        s = adapter.sides[i];
        n[s] += 1;
        capacity[s] += maximum;
        levels[s] += adapter.profiles[i].level;
      } else {
        s = roster.sides[i];
      }
      if (!u.hp) continue;
      live[s] += 1;
      if (heist && Object.prototype.hasOwnProperty.call(u.tags, 'kill_shield') &&
          u.tags.kill_shield[1] === 0.1) {
        saves[s] = Math.max(saves[s], u.tags.kill_shield[1]);
      }
      health[s] += u.hp;
      shield[s] += Math.min(u.shield, maximum);
      const last = memo !== null ? memo[i] : null;
      let terms, survival;
      if (last !== null && unitEqual(last[0], u) && last[2] === controlTempo && last[4] === heist) {
        terms = last[1];
        survival = last[3];
      } else {
        terms = unitTerms(adapter, board, i, u, maximum, controlTempo, heist);
        survival = cover !== null ? unitSurvival(u, maximum) : null;
        if (memo !== null) {
          memo[i] = [u, terms, controlTempo, survival, heist];
        }
      }
      if (cover !== null) {
        cover[s] += survival !== null ? survival : unitSurvival(u, maximum);
      }
      ready[s] += terms[0];
      reserve[s] += terms[1];
      tempo[s] += terms[2];
      pressure[s] += terms[3];
      bounces[s] += terms[4];
      if (!guarded && Object.prototype.hasOwnProperty.call(u.tags, 'reflect') &&
          Object.prototype.hasOwnProperty.call(u.tags, 'taunt')) {
        guarded = true;
      }
    }
    for (let side = 0; side < 2; side++) {
      reserve[side] += saves[side];
      if (live[1 - side] >= 2) {
        reserve[side] += bounces[side];
      }
    }
    if (guarded) {
      guardPressure(adapter, board, order, cursor, live, pressure);
    }
    let initiative = 0.0;
    let rank = 0;
    const len = order.length;
    for (let step = 0; step < len; step++) {
      const idx = order[(cursor + step) % len];
      const u = units[idx];
      if (u.hp) {
        if (!Object.prototype.hasOwnProperty.call(u.tags, 'stun')) {
          initiative += (adapter.sides[idx] === 0 ? 1 : -1) / (1 + rank);
        }
        rank += 1;
        if (rank === 4) break;
      }
    }
    return {
      health: health[0] / capacity[0] - health[1] / capacity[1],
      alive: live[0] / n[0] - live[1] / n[1],
      shield: shield[0] / capacity[0] - shield[1] / capacity[1],
      initiative,
      ready: ready[0] / n[0] - ready[1] / n[1],
      reserve: reserve[0] / n[0] - reserve[1] / n[1],
      pressure: pressure[0] / n[0] - pressure[1] / n[1],
      tempo: tempo[0] / n[0] - tempo[1] / n[1],
      capacity: (capacity[0] - capacity[1]) / (capacity[0] + capacity[1]),
      level: (levels[0] / n[0] - levels[1] / n[1]) / 100.0,
    };
  }

  function equippedTeamSave(adapter, board) {
    for (let i = 0; i < adapter.profiles.length; i++) {
      if (adapter.sides[i] === 0) {
        const native = adapter.profiles[i].native_effects || [];
        for (let k = 0; k < native.length; k++) {
          if (native[k] && native[k].effectId === 'KillShield') return true;
        }
      }
    }
    const initUnits = (adapter.initial && adapter.initial.units) ? adapter.initial.units : [];
    const lists = [initUnits, board.units];
    for (let l = 0; l < lists.length; l++) {
      const units = lists[l];
      for (let i = 0; i < units.length; i++) {
        if (i < adapter.sides.length && adapter.sides[i] === 0) {
          const tags = units[i].tags;
          if (Object.prototype.hasOwnProperty.call(tags, 'kill_shield') ||
              Object.prototype.hasOwnProperty.call(tags, 'protected')) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function carryReadiness(adapter, board, n0, cap0) {
    if (n0 <= 0 || cap0 <= 0) return 0.0;
    let aliveEquiv = 0.0;
    let effHp = 0.0;
    let saveLive = false;
    let protectedHeal = 0.0;
    let totalSkills = 0;
    let readyNextWave = 0;
    let setupBonus = 0.0;
    const sides = adapter.sides;
    const maximum = adapter.maximum;
    const kits = adapter.kits;
    const hasBurnFn = typeof adapter.burnTickDamage === 'function';
    for (let i = 0; i < board.units.length; i++) {
      const u = board.units[i];
      if (sides[i] || u.hp <= 0) continue;
      const maxHp = maximum[i];
      const tags = u.tags;
      let burn = 0.0;
      if (hasBurnFn) {
        const tKeys = Object.keys(tags);
        for (let k = 0; k < tKeys.length; k++) {
          if (tagKind(tKeys[k]) === 'burn') {
            burn = adapter.burnTickDamage(board, i);
            break;
          }
        }
      }
      const hasKs = Object.prototype.hasOwnProperty.call(tags, 'kill_shield');
      const hasProt = Object.prototype.hasOwnProperty.call(tags, 'protected');
      const netHp = Math.max(0.0, u.hp - burn);
      if (u.hp + u.shield <= burn && !(hasKs || hasProt)) {
        aliveEquiv += 0.25;
      } else {
        aliveEquiv += 1.0;
      }
      let unitEff = Math.min(maxHp, netHp + 0.4 * Math.min(u.shield, maxHp));
      if (Object.prototype.hasOwnProperty.call(tags, 'curse')) {
        unitEff *= 0.85;
      }
      effHp += Math.max(0.0, unitEff);
      if (hasKs) saveLive = true;
      if (hasProt) {
        const ph = Number(tags.protected[1]);
        if (ph > protectedHeal) protectedHeal = ph;
      }
      const kit = kits[u.copied >= 0 ? u.copied : i];
      const cd = u.cd;
      let hasRonin2 = false;
      for (let k = 0; k < kit.length; k++) {
        const sk = kit[k];
        if (sk === 'direct_attack') continue;
        totalSkills += 1;
        if ((cd[sk] || 0) <= 1) readyNextWave += 1;
        if (sk === 'ronin_action_2') hasRonin2 = true;
      }
      if (Object.prototype.hasOwnProperty.call(tags, 'splash')) setupBonus += 0.35;
      if (Object.prototype.hasOwnProperty.call(tags, 'bomb') && u.shield > 0) setupBonus += 0.25;
      if (u.charge > 0) {
        const capCharge = hasRonin2 ? 10.0 : 3.0;
        setupBonus += 0.20 * Math.min(1.0, u.charge / capCharge);
      }
      if (u.stored > 0 && maxHp > 0) {
        setupBonus += 0.15 * Math.min(1.0, u.stored / (0.4 * maxHp));
      }
    }
    const aliveScore = Math.min(1.0, aliveEquiv / n0);
    const hpScore = Math.min(1.0, effHp / cap0);
    let saveScore;
    if (saveLive || !equippedTeamSave(adapter, board)) {
      saveScore = 1.0;
    } else if (protectedHeal > 0) {
      saveScore = Math.min(0.5, protectedHeal);
    } else {
      saveScore = 0.0;
    }
    const cdRatio = totalSkills > 0 ? (readyNextWave / totalSkills) : 1.0;
    const readinessScore = Math.min(1.0, 0.75 * cdRatio + 0.25 * Math.min(1.0, setupBonus / Math.max(1.0, n0 / 2.0)));
    return Math.max(0.0, Math.min(1.0, 0.45 * aliveScore + 0.27 * hpScore + 0.12 * saveScore + 0.16 * readinessScore));
  }

  function carryFactor(adapter, board, rem, memo) {
    let n0, cap0;
    if (memo instanceof ValueCache) {
      n0 = memo.n[0];
      cap0 = memo.capacity[0];
    } else {
      n0 = 0;
      cap0 = 0;
      for (let i = 0; i < board.units.length; i++) {
        if (adapter.sides[i] === 0) {
          n0 += 1;
          cap0 += adapter.maximum[i];
        }
      }
    }
    const alpha = Math.min(0.26, 0.12 + 0.06 * rem);
    return (1.0 - alpha) + alpha * carryReadiness(adapter, board, n0, cap0);
  }

  function pveAdjustments(adapter, board, counts, w) {
    const live = [0, 0];
    const saves = [0.0, 0.0];
    let splashUnits = null;
    const sides = adapter.sides;
    for (let i = 0; i < board.units.length; i++) {
      const u = board.units[i];
      if (!u.hp) continue;
      const s = sides[i];
      live[s] += 1;
      const tags = u.tags;
      if (Object.prototype.hasOwnProperty.call(tags, 'kill_shield')) {
        const v = Number(tags.kill_shield[1]);
        if (v > saves[s]) saves[s] = v;
      }
      if (Object.prototype.hasOwnProperty.call(tags, 'splash')) {
        if (splashUnits === null) splashUnits = [];
        splashUnits.push([i, u, s, tags]);
      }
    }
    let delta = w.reserve * (saves[0] / counts[0] - saves[1] / counts[1]);
    if (splashUnits !== null) {
      const kits = adapter.kits;
      for (let k = 0; k < splashUnits.length; k++) {
        const [i, u, s, tags] = splashUnits[k];
        const sign = s === 0 ? 1.0 : -1.0;
        const foes = live[1 - s];
        if (foes <= 1) {
          const dur = tags.splash[0];
          const rate = dur < 0 ? 1.0 : Math.min(dur, 3) / 2.0;
          delta -= sign * w.pressure * (rate / counts[s]);
        } else {
          const kit = kits[u.copied >= 0 ? u.copied : i];
          if (kit.indexOf('rako_evo_1') >= 0 && !(u.cd.rako_evo_1 > 0) &&
              !Object.prototype.hasOwnProperty.call(tags, 'silence') &&
              !Object.prototype.hasOwnProperty.call(tags, 'blind') &&
              !Object.prototype.hasOwnProperty.call(tags, 'stun')) {
            delta += sign * w.reserve * (0.14 * Math.min(3, foes - 1) / counts[s]);
          }
        }
      }
    }
    return delta;
  }

  function duelV3Value(adapter, board, opts) {
    const controlTempo = (opts && opts.controlTempo !== undefined) ? opts.controlTempo : true;
    const memo = opts ? opts.memo : null;
    const weights = (opts && opts.weights) ? opts.weights : DEFAULT_WEIGHTS;
    const rem = adapter.remainingWaves || 0;
    const result = adapter.terminal(board);
    if (result !== null) {
      if (rem <= 0) return (1 + result) / 2;
      if (result <= 0) return 0.0;
      return carryFactor(adapter, board, rem, memo);
    }
    const pvp = Boolean(adapter.profiles[0] && adapter.profiles[0].pvp);
    const cover = [0.0, 0.0];
    const x = vector(adapter, board, { controlTempo, memo, cover, heist: pvp });
    x.ready *= 0.35;
    let z = 0.0;
    for (let i = 0; i < WEIGHT_KEYS.length; i++) {
      const k = WEIGHT_KEYS[i];
      z += weights[k] * x[k];
    }
    let counts;
    if (memo instanceof ValueCache) {
      counts = memo.n;
    } else {
      counts = [0, 0];
      for (let i = 0; i < board.units.length; i++) {
        counts[adapter.sides[i]] += 1;
      }
    }
    z += 2.6 * (cover[0] / counts[0] - cover[1] / counts[1]);
    if (!pvp && (rem > 0 || (adapter.totalWaves || 0) > 1)) {
      z += pveAdjustments(adapter, board, counts, weights);
    }
    const base = 1.0 / (1.0 + Math.exp(-Math.max(-25.0, Math.min(25.0, z))));
    return rem > 0 ? base * carryFactor(adapter, board, rem, memo) : base;
  }

  // ---- Own-Side Tactical Action Filters (duel_tactics.py) ----

  function offensive(adapter, board, action) {
    const [skill, target] = action;
    if (skill === 'direct_attack' || skill === 'pass') return false;
    const config = adapter.cfg[skill] || {};
    if (skill.startsWith('lama_') && skill.endsWith('evo_1')) return false;
    if (config.targetTeam === 'both') {
      return target < 0 || adapter.sides[target] !== adapter.sides[board.actor];
    }
    return config.targetTeam === 'other';
  }

  function unitTaunts(adapter, board, i) {
    const kit = adapter.kits[board.units[i].copied >= 0 ? board.units[i].copied : i];
    const out = [];
    for (let k = 0; k < kit.length; k++) {
      const sk = kit[k];
      const data = (adapter.cfg[sk] && adapter.cfg[sk].data) || {};
      if (Object.prototype.hasOwnProperty.call(data, 'taunt')) out.push(sk);
    }
    return out;
  }

  function fragileGuard(adapter, board, actor, queue, taunts) {
    const u = board.units[actor];
    if (Object.prototype.hasOwnProperty.call(u.tags, 'curse')) return true;
    const maxHp = adapter.maximum[actor];
    const burn = typeof adapter.burnTickDamage === 'function' ? adapter.burnTickDamage(board, actor) : 0.0;
    const netHp = u.hp + u.shield - burn;
    const hasImmuneTaunt = taunts.some((t) => {
      const data = (adapter.cfg[t[0]] && adapter.cfg[t[0]].data) || {};
      return Object.prototype.hasOwnProperty.call(data, 'rise') ||
             Object.prototype.hasOwnProperty.call(data, 'leafHide');
    });
    if (hasImmuneTaunt && netHp > 0) return false;
    if (netHp <= 0.22 * maxHp) return true;
    const hasSave = Object.prototype.hasOwnProperty.call(u.tags, 'kill_shield') ||
                    Object.prototype.hasOwnProperty.call(u.tags, 'protected');
    if (netHp > (hasSave ? 0.45 : 0.50) * maxHp) return false;
    const enemyHits = [];
    for (let q = 0; q < queue.length; q++) {
      const idx = queue[q];
      const foe = board.units[idx];
      if (adapter.sides[idx] && foe.hp > 0 && !Object.prototype.hasOwnProperty.call(foe.tags, 'stun')) {
        const prof = adapter.hitProfile(board, idx, actor);
        const hit = prof && prof.mean_if_landed_estimate != null ? Number(prof.mean_if_landed_estimate) : 0.0;
        enemyHits.push(Math.max(0.0, hit));
      }
    }
    let bestMargin = -Infinity;
    for (let t = 0; t < taunts.length; t++) {
      const skill = taunts[t][0];
      const data = (adapter.cfg[skill] && adapter.cfg[skill].data) || {};
      if (Object.prototype.hasOwnProperty.call(data, 'rise') ||
          Object.prototype.hasOwnProperty.call(data, 'leafHide')) {
        return false;
      }
      const reflect = (data.reflect && data.reflect.value != null) ? Number(data.reflect.value) : 0.0;
      const drObj = data.damageReduction || data.damageReduce;
      const dmgRed = (drObj && drObj.value != null) ? Number(drObj.value) : 0.0;
      const shieldGain = ((data.shield && data.shield.value != null) ? Number(data.shield.value) : 0.0) * maxHp;
      let hitSum = 0.0;
      const startIdx = (skill === 'drax_evo_1' && enemyHits.length > 0) ? 1 : 0;
      for (let h = startIdx; h < enemyHits.length; h++) hitSum += enemyHits[h];
      const directThreat = hitSum * Math.max(0.0, 1.0 - reflect) * Math.max(0.0, 1.0 - dmgRed);
      const margin = (netHp + shieldGain) - directThreat;
      if (margin > bestMargin) bestMargin = margin;
    }
    return bestMargin <= 0.0;
  }

  function guardFilter(adapter, board, moves, taunts) {
    const actor = board.actor;
    const order = (board.turn_order && board.turn_order.length) ? board.turn_order : adapter.turnOrder;
    const pos = order.indexOf(actor);
    const queue = [];
    for (let step = 1; step < order.length; step++) {
      const idx = order[(pos + step) % order.length];
      if (board.units[idx].hp) queue.push(idx);
    }
    const other = [];
    let anyOtherTaunt = false;
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      if (adapter.sides[i] === 0) {
        const skills = unitTaunts(adapter, board, i);
        other.push([i, skills]);
        if (skills.length > 0) anyOtherTaunt = true;
      }
    }
    if (!anyOtherTaunt) return [moves, null];
    let enemyPos = -1;
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k];
      if (adapter.sides[i] && !Object.prototype.hasOwnProperty.call(board.units[i].tags, 'stun')) {
        enemyPos = k;
        break;
      }
    }
    const tauntSet = new Set(taunts.map(actionKey));
    const without = moves.filter((m) => !tauntSet.has(actionKey(m)));
    let coveredAfterEnemy = false;
    if (enemyPos >= 0) {
      for (let k = enemyPos + 1; k < queue.length; k++) {
        const i = queue[k];
        if (!adapter.sides[i] && Object.prototype.hasOwnProperty.call(board.units[i].tags, 'taunt')) {
          coveredAfterEnemy = true;
          break;
        }
      }
    }
    if (enemyPos < 0 || coveredAfterEnemy) {
      return without.length ? [without, 'guard_covered'] : [moves, null];
    }
    const beforeEnemy = new Set(queue.slice(0, enemyPos));
    for (let o = 0; o < other.length; o++) {
      const [i, skills] = other[o];
      const u = board.units[i];
      if (beforeEnemy.has(i) &&
          !Object.prototype.hasOwnProperty.call(u.tags, 'stun') &&
          !Object.prototype.hasOwnProperty.call(u.tags, 'silence') &&
          skills.some((k) => !(u.cd[k] > 0))) {
        if (Object.prototype.hasOwnProperty.call(board.units[actor].tags, 'taunt') && without.length) {
          return [without, 'guard_rotate'];
        }
        return [moves, null];
      }
    }
    if (without.length && fragileGuard(adapter, board, actor, queue, taunts)) {
      return [moves, 'guard_fragile'];
    }
    return [taunts, 'guard_due'];
  }

  function liveSide(adapter, board, side) {
    const out = [];
    for (let i = 0; i < board.units.length; i++) {
      if (adapter.sides[i] === side && board.units[i].hp > 0) out.push(i);
    }
    return out;
  }

  function efficientHeal(adapter, board, action) {
    const [skill, target] = action;
    if (skill === 'pass' || skill === 'direct_attack') return false;
    const actor = board.actor;
    const cfg = adapter.cfg[skill] || {};
    const data = cfg.data || {};
    let workBoard = board;
    let amounts = null;
    if (Object.prototype.hasOwnProperty.call(data, 'teamRecovery')) {
      workBoard = board.fork();
      const targets = liveSide(adapter, workBoard, 0);
      for (let t = 0; t < targets.length; t++) adapter.cleanse(workBoard, targets[t]);
      amounts = targets.map((j) => [j, adapter.maximum[j] * data.teamRecovery]);
    } else if (Object.prototype.hasOwnProperty.call(data, 'absorb') && target >= 0 && adapter.sides[target] === 0) {
      amounts = [[target, board.units[actor].stored]];
    } else if (Object.prototype.hasOwnProperty.call(data, 'heal') && cfg.targetTeam === 'same') {
      const targets = target < 0 ? liveSide(adapter, board, 0) : [target];
      const base = adapter.maximum[actor] * (data.heal.value || 0);
      amounts = targets.map((j) => [j, base]);
    } else {
      return false;
    }
    let effective = 0;
    let total = 0;
    for (let a = 0; a < amounts.length; a++) {
      const [j, base] = amounts[a];
      const unit = workBoard.units[j];
      if (unit.hp <= 0) continue;
      const amount = Math.max(0, adapter.healingAmount(workBoard, j, base));
      const gain = Math.min(amount, Math.max(0, adapter.maximum[j] - unit.hp));
      if (gain && Object.prototype.hasOwnProperty.call(unit.tags, 'curse')) return false;
      total += amount;
      effective += gain;
    }
    return total > 0 && effective * 100 >= total * MIN_EFFECTIVE_HEAL_PERCENT;
  }

  function preferHeal(adapter, board, ranked) {
    if (!ranked.length || adapter.sides[board.actor]) return ranked;
    const top = ranked[0];
    if (top.tactics && top.tactics.indexOf('cleanse_stun') >= 0) return ranked;
    for (let index = 0; index < ranked.length; index++) {
      const row = ranked[index];
      const score = row.frontier_score;
      if (score <= 0 || top.frontier_score - score > HEAL_SCORE_MARGIN + 1e-12) break;
      if (top.frontier_score === 1 && score < 1) break;
      if ((top.terminal_mass || 0) >= 1.0 - 1e-12 && (row.terminal_mass || 0) < 1.0 - 1e-12) break;
      if (efficientHeal(adapter, board, row.action)) {
        const choice = Object.assign({}, row, {
          tactics: (row.tactics ? row.tactics.slice() : []).concat(['effective_heal']),
        });
        return [choice].concat(ranked.slice(0, index), ranked.slice(index + 1));
      }
    }
    return ranked;
  }

  function cleanseHazardOrLethal(adapter, board, moves, cleanse) {
    const cleanseSet = new Set(cleanse.map(actionKey));
    const without = moves.filter((m) => !cleanseSet.has(actionKey(m)));
    if (!without.length) return false;
    const actor = board.actor;
    if (cleanse.every((a) => a[0] === 'zoomba_evo_1')) {
      const zData = (adapter.cfg.zoomba_evo_1 && adapter.cfg.zoomba_evo_1.data) || {};
      const rawBase = adapter.maximum[actor] * ((zData.heal && zData.heal.value) || 0);
      for (let j = 0; j < board.units.length; j++) {
        const u = board.units[j];
        if (adapter.sides[j] === 0 && u.hp > 0 &&
            Object.prototype.hasOwnProperty.call(u.tags, 'curse') &&
            u.hp < adapter.maximum[j]) {
          const dmg = Math.min(adapter.maximum[j] - u.hp, Math.max(0, adapter.healingAmount(board, j, rawBase)));
          if (dmg >= u.hp + u.shield || (u.hp + u.shield - dmg) <= 0.18 * adapter.maximum[j]) {
            return true;
          }
        }
      }
    }
    const foes = liveSide(adapter, board, 1);
    if (foes.length === 1) {
      const foe = foes[0];
      const target = board.units[foe];
      if (!Object.prototype.hasOwnProperty.call(target.tags, 'protected') &&
          !Object.prototype.hasOwnProperty.call(target.tags, 'kill_shield') &&
          !Object.prototype.hasOwnProperty.call(target.tags, 'block') &&
          !Object.prototype.hasOwnProperty.call(target.tags, 'leaf_hide')) {
        const needed = target.hp + target.shield;
        if (!Object.prototype.hasOwnProperty.call(board.units[actor].tags, 'blind')) {
          const prof = adapter.hitProfile(board, actor, foe);
          const baseHit = (prof && prof.normal != null) ? prof.normal : 0.0;
          for (let w = 0; w < without.length; w++) {
            const [sk, tgt] = without[w];
            if (tgt !== foe && tgt !== -1) continue;
            if (sk === 'direct_attack' && baseHit >= needed) return true;
            const dmgCfg = (adapter.cfg[sk] && adapter.cfg[sk].data && adapter.cfg[sk].data.damage) || {};
            if (dmgCfg.value && baseHit * dmgCfg.value / 95.0 >= needed) return true;
          }
        }
      }
    }
    return false;
  }

  function tacticalActions(adapter, board, moves, trace) {
    const actor = board.actor;
    if (adapter.sides[actor] || !moves.length || moves[0][0] === 'pass') return moves;
    let current = moves;
    if (Object.prototype.hasOwnProperty.call(board.units[actor].tags, 'blind')) {
      const kept = current.filter((a) => !offensive(adapter, board, a));
      if (trace && kept.length !== current.length) trace.push('blind');
      if (!kept.length) throw new Error('no non-offensive action while blind');
      current = kept;
    }
    const cleanse = [];
    const taunts = [];
    for (let i = 0; i < current.length; i++) {
      const action = current[i];
      const skill = action[0];
      const data = (adapter.cfg[skill] && adapter.cfg[skill].data) || {};
      if (skill === 'zoomba_evo_1' || Object.prototype.hasOwnProperty.call(data, 'teamRecovery')) {
        cleanse.push(action);
      }
      if (Object.prototype.hasOwnProperty.call(data, 'taunt')) {
        taunts.push(action);
      }
    }
    if (cleanse.length) {
      let allyStunned = false;
      for (let i = 0; i < board.units.length; i++) {
        if (adapter.sides[i] === 0 && board.units[i].hp > 0 &&
            Object.prototype.hasOwnProperty.call(board.units[i].tags, 'stun')) {
          allyStunned = true;
          break;
        }
      }
      if (allyStunned) {
        if (cleanseHazardOrLethal(adapter, board, current, cleanse)) {
          if (trace) trace.push('cleanse_guarded');
        } else {
          if (trace) trace.push('cleanse_stun');
          return cleanse;
        }
      }
    }
    if (taunts.length) {
      const [filtered, reason] = guardFilter(adapter, board, current, taunts);
      if (trace && reason) trace.push(reason);
      current = filtered;
    }
    return current;
  }

  // ---- Opponent Policy (duel_opponent.py) ----

  class OpponentPolicy {
    /**
     * @param {Array<[string, string[], Object<string, number>]> | null} rows
     */
    constructor(rows) {
      this.counts = null;
      if (rows && rows.length > 0) {
        this.counts = new Map();
        for (let i = 0; i < rows.length; i++) {
          const [form, legal, observed] = rows[i];
          const sortedLegal = Array.from(new Set(legal)).sort();
          const key = form + '\0' + sortedLegal.join('\x1f');
          this.counts.set(key, observed);
        }
      }
    }

    probabilities(form, actions) {
      if (!actions.length) throw new Error('empty opponent action set');
      const targets = Object.create(null);
      const uniqueSkills = [];
      for (let i = 0; i < actions.length; i++) {
        const sk = actions[i][0];
        if (!targets[sk]) {
          targets[sk] = 1;
          uniqueSkills.push(sk);
        } else {
          targets[sk] += 1;
        }
      }
      let prior = null;
      if (this.counts !== null) {
        const key = form + '\0' + uniqueSkills.slice().sort().join('\x1f');
        prior = this.counts.get(key) || null;
      }
      let total = 0;
      const weights = Object.create(null);
      for (let i = 0; i < uniqueSkills.length; i++) {
        const sk = uniqueSkills[i];
        const w = (prior && prior[sk] ? prior[sk] : 0) + 1;
        weights[sk] = w;
        total += w;
      }
      const probs = new Array(actions.length);
      for (let i = 0; i < actions.length; i++) {
        const sk = actions[i][0];
        probs[i] = weights[sk] / total / targets[sk];
      }
      return probs;
    }
  }

  function continuationPriorities(plans, weights, liveMass, disruptions) {
    let expected = 0.0;
    for (let i = 0; i < plans.length; i++) expected += plans[i].score * weights[i];
    const out = new Array(plans.length);
    for (let i = 0; i < plans.length; i++) {
      const d = disruptions ? disruptions[i] : 0.0;
      out[i] = weights[i] * liveMass[i] * (0.05 + Math.abs(plans[i].score - expected) + d);
    }
    return out;
  }

  // ---- Causal Effects Ledger (duel_effects.py) ----

  const EFFECT_RULES = Object.freeze({
    splash: { trigger: 'action', follow: true },
    attack: { trigger: 'action', follow: true },
    shield_attack: { trigger: 'action', follow: true },
    copy: { trigger: 'action', follow: true },
    rescue: { trigger: 'action', follow: true },
    counter: { trigger: 'action', follow: true },
    taunt: { trigger: 'action', follow: false },
    reflect: { trigger: 'action', follow: false },
    spikes: { trigger: 'action', follow: false },
    stealth: { trigger: 'action', follow: false },
    leech: { trigger: 'action', follow: false },
    burst_shield: { trigger: 'action', follow: false },
    leaf_hide: { trigger: 'action', follow: false },
    damage_reduce: { trigger: 'action', follow: false },
    stun: { trigger: 'duration', follow: false },
    blind: { trigger: 'duration', follow: false },
    silence: { trigger: 'duration', follow: false },
    weaken: { trigger: 'duration', follow: false },
    wound: { trigger: 'duration', follow: false },
    curse: { trigger: 'duration', follow: false },
    defense: { trigger: 'duration', follow: false },
    hot: { trigger: 'duration', follow: false },
    burn: { trigger: 'duration', follow: false },
    bomb: { trigger: 'duration', follow: false },
    bomb_all: { trigger: 'duration', follow: false },
    box: { trigger: 'duration', follow: false },
    protected: { trigger: 'duration', follow: false },
  });

  class Effects {
    constructor(rules) {
      this.rules = rules || EFFECT_RULES;
      this.pending = new Map(); // compositeKey -> [slot, key, rule]
    }

    fork() {
      const child = new Effects(this.rules);
      for (const [k, v] of this.pending.entries()) {
        child.pending.set(k, v);
      }
      return child;
    }

    get size() {
      return this.pending.size;
    }

    due(actor) {
      for (const entry of this.pending.values()) {
        if (entry[0] === actor && entry[2].follow) return true;
      }
      return false;
    }

    guardPending() {
      for (const entry of this.pending.values()) {
        const key = entry[1];
        if (key === 'counter' || key === 'burst_shield' || key === 'protected') return true;
      }
      return false;
    }

    _add(slot, key) {
      const tag = tagKind(key);
      const rule = this.rules[tag];
      if (!rule) return;
      const ck = slot + '\x1f' + key;
      if (!this.pending.has(ck)) {
        this.pending.set(ck, [slot, key, rule]);
      }
    }

    includeControls(board) {
      for (let slot = 0; slot < board.units.length; slot++) {
        const unit = board.units[slot];
        if (!unit.hp) continue;
        if (Object.prototype.hasOwnProperty.call(unit.tags, 'taunt') &&
            Object.prototype.hasOwnProperty.call(unit.tags, 'reflect')) {
          this._add(slot, 'counter');
        }
        if (Object.prototype.hasOwnProperty.call(unit.tags, 'blind')) this._add(slot, 'blind');
        if (Object.prototype.hasOwnProperty.call(unit.tags, 'stun')) this._add(slot, 'stun');
        if (Object.prototype.hasOwnProperty.call(unit.tags, 'protected')) this._add(slot, 'protected');
      }
    }

    step(b, action, after, opts) {
      const origin = Boolean(opts && opts.origin);
      const hold = Boolean(opts && opts.hold);
      const actor = b.actor;
      const linked = this.due(actor) && action[0] !== 'pass';
      const toDelete = [];
      for (const [ck, entry] of this.pending.entries()) {
        const [slot, key, rule] = entry;
        const tag = tagKind(key);
        const u = b.units[slot];
        const v = after.units[slot];
        const acts = actor === slot;
        let present;
        if (tag === 'counter') {
          present = Object.prototype.hasOwnProperty.call(v.tags, 'reflect') || v.charge > 0;
          if (acts && v.hp && v.charge && action[0] !== 'ronin_action_2' &&
              ((u.cd.ronin_action_2 || 0) > 0 || action[0] === 'pass' ||
               Object.prototype.hasOwnProperty.call(u.tags, 'blind') ||
               Object.prototype.hasOwnProperty.call(u.tags, 'silence'))) {
            continue;
          }
        } else if (tag === 'burst_shield') {
          present = v.shield > 0;
        } else if (tag === 'shield_attack') {
          present = v.shield_buffs > 0;
        } else if (tag === 'rescue') {
          present = true;
        } else {
          present = Object.prototype.hasOwnProperty.call(v.tags, key);
        }
        if ((acts && rule.trigger === 'action') || !v.hp || !present ||
            (rule.trigger === 'duration' &&
             Object.prototype.hasOwnProperty.call(u.tags, key) &&
             v.tags[key][0] > u.tags[key][0])) {
          toDelete.push(ck);
        }
      }
      for (let d = 0; d < toDelete.length; d++) this.pending.delete(toDelete[d]);

      if (action[0] === 'ronin_action_1' && after.units[actor].hp &&
          Object.prototype.hasOwnProperty.call(after.units[actor].tags, 'reflect')) {
        this._add(actor, 'counter');
      }
      if (action[0] === 'ronin_action_2' && after.units[actor].shield > b.units[actor].shield) {
        this._add(actor, 'burst_shield');
      }
      if (hold && after.units[actor].hp && after.units[actor].charge) {
        this._add(actor, 'counter');
      }
      for (let slot = 0; slot < after.units.length; slot++) {
        const v = after.units[slot];
        if (v.hp && Object.prototype.hasOwnProperty.call(v.tags, 'protected') &&
            !Object.prototype.hasOwnProperty.call(b.units[slot].tags, 'protected')) {
          this._add(slot, 'protected');
          if (Object.prototype.hasOwnProperty.call(v.tags, 'stun')) {
            this._add(slot, 'stun');
          }
        }
      }
      if (!(origin || linked) || action[0] === 'pass') return;
      for (let slot = 0; slot < after.units.length; slot++) {
        const u = b.units[slot];
        const v = after.units[slot];
        if (!v.hp) continue;
        if (v.shield_buffs > u.shield_buffs) this._add(slot, 'shield_attack');
        if (slot !== actor &&
            Object.prototype.hasOwnProperty.call(u.tags, 'stun') &&
            !Object.prototype.hasOwnProperty.call(v.tags, 'stun')) {
          this._add(slot, 'rescue');
        }
        const vKeys = Object.keys(v.tags);
        for (let k = 0; k < vKeys.length; k++) {
          const key = vKeys[k];
          const [duration, magnitude] = v.tags[key];
          const old = u.tags[key];
          if (old !== undefined && duration <= old[0] && valEqual(magnitude, old[1])) continue;
          if (duration > 0) this._add(slot, key);
        }
      }
    }
  }

  // ---- Pruning, Merging & Action Grouping (duel_pruning.py) ----

  function mergeSuccessors(children) {
    const merged = [];
    for (let c = 0; c < children.length; c++) {
      const [mass, child] = children[c];
      let found = false;
      for (let i = 0; i < merged.length; i++) {
        if (boardEqual(merged[i][1], child)) {
          merged[i][0] += mass;
          found = true;
          break;
        }
      }
      if (!found) merged.push([mass, child]);
    }
    return merged;
  }

  function equivalentPlans(a, b) {
    if (!a.exact || !b.exact || a.edges.length !== b.edges.length) return false;
    for (let i = 0; i < a.edges.length; i++) {
      if (a.edges[i][2] !== null || b.edges[i][2] !== null) return false;
    }
    const unmatched = b.edges.slice();
    for (let i = 0; i < a.edges.length; i++) {
      const [mass, state] = a.edges[i];
      let matchIdx = -1;
      for (let j = 0; j < unmatched.length; j++) {
        if (isClose(mass, unmatched[j][0], 1e-14) && boardEqual(state, unmatched[j][1])) {
          matchIdx = j;
          break;
        }
      }
      if (matchIdx < 0) return false;
      unmatched.splice(matchIdx, 1);
    }
    return a.edges.length > 0;
  }

  function groupActions(plans) {
    const groups = [];
    const aliases = new Map();
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      let rep = null;
      for (let g = 0; g < groups.length; g++) {
        if (equivalentPlans(p, groups[g])) {
          rep = groups[g];
          break;
        }
      }
      if (rep === null) {
        groups.push(p);
        rep = p;
      }
      aliases.set(actionKey(p.action), rep.action);
    }
    return { groups, aliases };
  }

  function unitTotal(unit, kind) {
    let sum = 0;
    const keys = Object.keys(unit.tags);
    for (let i = 0; i < keys.length; i++) {
      if (tagKind(keys[i]) === kind) sum += unit.tags[keys[i]][1];
    }
    return sum;
  }

  function expansionPriority(adapter, board, plan) {
    const [skill, target] = plan.action;
    if (skill === 'pass') return { rank: 0, reason: 'skip' };
    const actor = board.actor;
    const side = adapter.sides[actor];
    const unit = board.units[actor];
    if (skill === 'ronin_action_2' && unit.charge &&
        Object.prototype.hasOwnProperty.call(unit.tags, 'blind') &&
        liveSide(adapter, board, 1 - side).length > 1) {
      return { rank: 95, reason: 'blinded_burst' };
    }
    if (target >= 0) {
      const ks = board.units[target].tags.kill_shield;
      if (ks && ks[1] === 0.1) {
        for (let e = 0; e < plan.edges.length; e++) {
          if (plan.edges[e][0] > 0 &&
              Object.prototype.hasOwnProperty.call(plan.edges[e][1].units[target].tags, 'protected')) {
            return { rank: 96, reason: 'shared_save' };
          }
        }
      }
    }
    const cfg = adapter.cfg[skill] || {};
    const data = cfg.data || {};
    if (skill === 'zoomba_evo_1' || Object.prototype.hasOwnProperty.call(data, 'teamRecovery')) {
      const allies = liveSide(adapter, board, side);
      for (let a = 0; a < allies.length; a++) {
        if (Object.prototype.hasOwnProperty.call(board.units[allies[a]].tags, 'stun')) {
          return { rank: 100, reason: 'restore_turn' };
        }
      }
      for (let a = 0; a < allies.length; a++) {
        const idx = allies[a];
        const au = board.units[idx];
        const t = au.tags;
        if (au.hp < adapter.maximum[idx] ||
            Object.prototype.hasOwnProperty.call(t, 'blind') ||
            Object.prototype.hasOwnProperty.call(t, 'curse') ||
            Object.prototype.hasOwnProperty.call(t, 'burn') ||
            Object.prototype.hasOwnProperty.call(t, 'silence') ||
            Object.prototype.hasOwnProperty.call(t, 'wound') ||
            Object.prototype.hasOwnProperty.call(t, 'weaken') ||
            Object.prototype.hasOwnProperty.call(t, 'less_heal') ||
            (t.defense && t.defense[1] < 0)) {
          return { rank: 80, reason: 'team_recovery' };
        }
      }
      return { rank: 5, reason: 'no_recovery' };
    }
    if (Object.prototype.hasOwnProperty.call(data, 'targetAllBuff') ||
        Object.prototype.hasOwnProperty.call(data, 'damageBuff') ||
        Object.prototype.hasOwnProperty.call(data, 'spikes')) {
      return { rank: 90, reason: 'setup' };
    }
    if (Object.prototype.hasOwnProperty.call(data, 'explosiveShield') ||
        Object.prototype.hasOwnProperty.call(data, 'teamBomb') ||
        Object.prototype.hasOwnProperty.call(data, 'reflect')) {
      return { rank: 86, reason: 'delayed_damage' };
    }
    if (Object.prototype.hasOwnProperty.call(data, 'blind') &&
        Object.prototype.hasOwnProperty.call(data, 'burn')) {
      return { rank: 88, reason: 'blind_and_burn' };
    }
    if (skill !== 'direct_attack' && Object.prototype.hasOwnProperty.call(data, 'damage') &&
        (Object.prototype.hasOwnProperty.call(unit.tags, 'splash') ||
         unit.shield_buffs > 0 || unitTotal(unit, 'attack') > 0)) {
      return { rank: 95, reason: 'payoff' };
    }
    if (Object.prototype.hasOwnProperty.call(data, 'stun') ||
        Object.prototype.hasOwnProperty.call(data, 'blind') ||
        Object.prototype.hasOwnProperty.call(data, 'silence') ||
        Object.prototype.hasOwnProperty.call(data, 'healToDamage')) {
      return { rank: 74, reason: 'control' };
    }
    if (Object.prototype.hasOwnProperty.call(data, 'burn') ||
        Object.prototype.hasOwnProperty.call(data, 'healOvertime') ||
        Object.prototype.hasOwnProperty.call(data, 'taunt')) {
      return { rank: 65, reason: 'duration' };
    }
    if (skill === 'direct_attack') {
      if (target >= 0) {
        for (let e = 0; e < plan.edges.length; e++) {
          if (plan.edges[e][0] > 0 && !plan.edges[e][1].units[target].hp) {
            return { rank: 82, reason: 'possible_finish' };
          }
        }
      }
      if (Object.prototype.hasOwnProperty.call(unit.tags, 'splash')) {
        return { rank: 60, reason: 'splash' };
      }
      return { rank: 10, reason: 'basic' };
    }
    return { rank: 35, reason: 'immediate' };
  }

  class EffectPolicy {
    constructor(opts) {
      this.allyThreshold = (opts && opts.allyThreshold != null) ? opts.allyThreshold : 60;
      this.allyForks = (opts && opts.allyForks != null) ? opts.allyForks : 2;
    }

    select(adapter, board, plans, opts) {
      const anchor = opts.anchor;
      const root = Boolean(opts.root);
      if (plans.length === 1 || adapter.sides[board.actor] !== adapter.sides[anchor]) {
        return plans.slice(0, 1);
      }
      if (root) return plans.slice();
      const main = board.actor === anchor;
      const priorities = plans.map((p) => expansionPriority(adapter, board, p));
      if (!main && !priorities.some((v) => v.rank >= this.allyThreshold)) {
        return plans.slice(0, 1);
      }
      const wait = priorities.some((v) => v.reason === 'setup');
      const compareBurst = priorities.some((v) => v.reason === 'blinded_burst');
      const kept = [];
      const seen = new Set();
      for (let i = 0; i < plans.length; i++) {
        const p = plans[i];
        const v = priorities[i];
        const key = p.action[0] + '\x1f' + v.reason;
        if (seen.has(key)) continue;
        if (!kept.length || main || v.rank >= this.allyThreshold ||
            ((wait || compareBurst) && p.action[0] === 'direct_attack')) {
          kept.push(p);
          seen.add(key);
        }
      }
      if (kept.length === 1 && priorities[0].rank >= this.allyThreshold) {
        kept.push(plans[1]);
      }
      return kept;
    }
  }

  // ---- Expectimax Tree & Iterative Deepening Search (duel_expectimax.py) ----

  function defaultClockSec() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now() / 1000.0;
    }
    return Date.now() / 1000.0;
  }

  function selectCacheKey(board, due) {
    let s = board.actor + '|' + (due ? '1' : '0');
    const units = board.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      s += '#' + u.hp + ',' + u.shield + ',' + u.stored + ',' + u.charge + ',';
      const tKeys = Object.keys(u.tags);
      for (let k = 0; k < tKeys.length; k++) {
        if (k) s += ';';
        s += tKeys[k];
      }
      s += '/';
      const cKeys = Object.keys(u.cd);
      for (let k = 0; k < cKeys.length; k++) {
        if (k) s += ';';
        s += cKeys[k] + '=' + u.cd[cKeys[k]];
      }
    }
    return s;
  }

  class Tree {
    constructor(adapter, board, policy, deadline, clock, evaluateFn, cutoffFn) {
      this.m = adapter;
      this.deadline = deadline;
      this.maxTransitions = (adapter.maxTransitions != null && adapter.maxTransitions > 0)
        ? adapter.maxTransitions
        : Infinity;
      this.clock = clock;
      this.policy = policy;
      this.anchor = board.actor;
      this.root = board;
      this.rootRules = [];
      this.opponent = policy.opponent || null;
      this.side = adapter.sides[board.actor];
      let liveCount = 0;
      for (let i = 0; i < board.units.length; i++) {
        if (board.units[i].hp > 0) liveCount += 1;
      }
      this.horizon = 1 + policy.returns * liveCount;
      this.counts = Object.create(null);
      this.cache = new Map();
      this.cacheSize = 0;
      this.reused = 0;
      this.pruned = 0;
      this.work = 0;
      this.exact = 0;
      this.sampled = 0;
      this.merged = 0;
      this.weights = policy.weights || DEFAULT_WEIGHTS;
      this.fast = Boolean(policy.optimized && evaluateFn === duelV3Value &&
                          (cutoffFn === null || cutoffFn === duelV3Value));
      if (this.fast) {
        const memo = new ValueCache(adapter);
        const weights = this.weights;
        this.evaluate = (m, b) => duelV3Value(m, b, { memo, weights });
        this.cutoff = this.evaluate;
      } else {
        const weights = this.weights;
        this.evaluate = evaluateFn === duelV3Value
          ? (m, b) => duelV3Value(m, b, { weights })
          : evaluateFn;
        this.cutoff = cutoffFn
          ? (cutoffFn === duelV3Value ? (m, b) => duelV3Value(m, b, { weights }) : cutoffFn)
          : this.evaluate;
      }
      this.seedBase = (policy.seed != null ? String(policy.seed) : '0') + '|' + (board.round_num || 0);
      this._distSeq = 0;
    }

    inc(key, delta) {
      this.counts[key] = (this.counts[key] || 0) + (delta || 1);
    }

    check() {
      if (this.clock() >= this.deadline || this.work >= this.maxTransitions) {
        throw new SearchBudgetError('search budget');
      }
    }

    advance(board, action, rng) {
      this.check();
      this.work += 1;
      return this.m.advance(board, action, rng);
    }

    options(board) {
      const actions = this.m.candidates(board);
      if (!actions || !actions.length) throw new Error('no usable action');
      return actions;
    }

    rank(board) {
      const plans = [];
      let moves = this.options(board);
      if (this.policy.tactics) {
        moves = tacticalActions(this.m, board, moves, board === this.root ? this.rootRules : null);
      }
      const cap = (this.m.distributionCap != null && this.m.distributionCap > 0)
        ? this.m.distributionCap
        : Infinity;
      const sampledDraws = (this.m.sampledDraws > 0) ? this.m.sampledDraws : 6;
      const advanceBound = (b, a, r) => this.advance(b, a, r);
      const checkBound = () => this.check();

      for (let i = 0; i < moves.length; i++) {
        const action = moves[i];
        this.check();
        let edges = null;
        let isExact = true;
        if (action[0] === 'direct_attack') {
          this.inc('basics');
          if (this.policy.averageBasics && typeof this.m.basicEdges === 'function') {
            edges = this.m.basicEdges(board, action);
          }
        }
        const averaged = edges !== null;
        if (averaged) {
          this.work += edges.length;
          this.inc('averaged');
          isExact = false;
        } else {
          if (action[0] === 'ronin_action_2' && board.units[board.actor].charge >= 2 &&
              typeof this.m.roninEdges === 'function') {
            edges = this.m.roninEdges(board, action, checkBound);
            if (edges !== null) {
              this.work += edges.length;
              this.exact += 1;
            }
          }
          if (edges === null) {
            const seedTag = this.seedBase + '|a=' + board.actor + '|' + action[0] + ':' + action[1] + '|n=' + (this._distSeq++);
            const dist = distribution(advanceBound, board, action, { cap, sampledDraws, seedTag });
            edges = dist.edges;
            isExact = dist.exact;
            if (isExact) this.exact += 1;
            else this.sampled += 1;
          }
          if (edges.length > 1 && edges.length <= 64) {
            const before = edges.length;
            edges = mergeSuccessors(edges);
            this.merged += before - edges.length;
          }
        }
        const wrappedEdges = new Array(edges.length);
        const weighted = new Array(edges.length);
        let values = null;
        if (this.fast) {
          values = new Array(edges.length);
          for (let e = 0; e < edges.length; e++) {
            const v = this.evaluate(this.m, edges[e][1]);
            values[e] = v;
            weighted[e] = edges[e][0] * v;
            wrappedEdges[e] = [edges[e][0], edges[e][1], null];
          }
        } else {
          for (let e = 0; e < edges.length; e++) {
            const v = this.evaluate(this.m, edges[e][1]);
            weighted[e] = edges[e][0] * v;
            wrappedEdges[e] = [edges[e][0], edges[e][1], null];
          }
        }
        const score = fsum(weighted);
        plans.push({
          action,
          score,
          edges: wrappedEdges,
          exact: isExact && !averaged,
          averaged,
          values,
        });
      }
      const maximize = this.m.sides[board.actor] === 0;
      plans.sort((a, b) => maximize ? (b.score - a.score) : (a.score - b.score));
      return plans;
    }

    decision(board, step, nodes, effects) {
      this.check();
      const term = this.m.terminal(board);
      if (term !== null) {
        this.inc('terminal');
        let score;
        if ((this.m.remainingWaves || 0) > 0) {
          score = term <= 0 ? 0.0 : this.evaluate(this.m, board);
        } else {
          score = (term + 1) / 2;
        }
        return { score, depth: step, terminal: 1.0 };
      }
      if (nodes === 0 || step >= this.policy.maxSteps ||
          (step >= this.horizon && effects.size === 0)) {
        this.inc('cutoff');
        if (nodes === 0 && step < this.policy.maxSteps && (step < this.horizon || effects.size > 0)) {
          this.inc('limited');
        }
        return { score: this.cutoff(this.m, board), depth: step, terminal: 0.0 };
      }
      this.inc('decisions');
      this.counts.deepest = Math.max(this.counts.deepest || 0, step + 1);
      const selected = this.select(board, effects.due(board.actor));
      if (this.opponent !== null && this.m.sides[board.actor] !== this.side && selected.length > 1) {
        return this.reply(board, selected, step, nodes, effects);
      }
      const maximize = this.m.sides[board.actor] === 0;
      if (this.fast && (nodes === 1 || step + 1 >= this.policy.maxSteps)) {
        let pick = selected[0];
        for (let i = 1; i < selected.length; i++) {
          if (maximize ? (selected[i].score > pick.score) : (selected[i].score < pick.score)) {
            pick = selected[i];
          }
        }
        return this.action(board, pick, step, 0, effects, null, null, false);
      }
      const ones = new Array(selected.length).fill(1.0);
      const quotas = split(nodes === null ? null : nodes - 1, ones);
      let best = null;
      for (let i = 0; i < selected.length; i++) {
        const ev = this.action(board, selected[i], step, quotas[i], effects, null, best, false);
        if (ev !== null && (best === null || (maximize ? ev.score > best.score : ev.score < best.score))) {
          best = ev;
        }
      }
      return best;
    }

    _replyDisruptions(board, plans) {
      if (this.m.profiles[0] && this.m.profiles[0].pvp) return null;
      const oppSide = this.m.sides[board.actor];
      const ownSide = 1 - oppSide;
      const allies = [];
      const stunnedFoes = [];
      const allySplash = [];
      const allyTaunt = [];
      for (let i = 0; i < board.units.length; i++) {
        const u = board.units[i];
        if (u.hp <= 0) continue;
        if (this.m.sides[i] === ownSide) {
          allies.push(i);
          if (Object.prototype.hasOwnProperty.call(u.tags, 'splash')) allySplash.push(i);
          if (Object.prototype.hasOwnProperty.call(u.tags, 'taunt')) allyTaunt.push(i);
        } else if (Object.prototype.hasOwnProperty.call(u.tags, 'stun')) {
          stunnedFoes.push(i);
        }
      }
      const bonuses = new Array(plans.length);
      let anyHit = false;
      for (let p = 0; p < plans.length; p++) {
        const edges = plans[p].edges;
        let mass = 0.0;
        for (let e = 0; e < edges.length; e++) {
          const [w, c] = edges[e];
          if (this.m.terminal(c) !== null) continue;
          let disrupted = false;
          for (let k = 0; k < allies.length; k++) {
            const i = allies[k];
            if (!c.units[i].hp ||
                (Object.prototype.hasOwnProperty.call(c.units[i].tags, 'protected') &&
                 !Object.prototype.hasOwnProperty.call(board.units[i].tags, 'protected'))) {
              disrupted = true;
              break;
            }
          }
          if (!disrupted) {
            for (let k = 0; k < allySplash.length; k++) {
              if (!Object.prototype.hasOwnProperty.call(c.units[allySplash[k]].tags, 'splash')) {
                disrupted = true;
                break;
              }
            }
          }
          if (!disrupted) {
            for (let k = 0; k < allyTaunt.length; k++) {
              if (!Object.prototype.hasOwnProperty.call(c.units[allyTaunt[k]].tags, 'taunt')) {
                disrupted = true;
                break;
              }
            }
          }
          if (!disrupted) {
            for (let k = 0; k < stunnedFoes.length; k++) {
              const i = stunnedFoes[k];
              if (c.units[i].hp > 0 && !Object.prototype.hasOwnProperty.call(c.units[i].tags, 'stun')) {
                disrupted = true;
                break;
              }
            }
          }
          if (disrupted) mass += w;
        }
        const bonus = 0.08 * mass;
        if (bonus > 0) anyHit = true;
        bonuses[p] = bonus;
      }
      return anyHit ? bonuses : null;
    }

    replyQuotas(plans, weights, nodes, disruptions) {
      const width = this.policy.replyWidth;
      if (width === null || width === undefined || !nodes) {
        return split(nodes, weights);
      }
      const live = new Array(plans.length);
      for (let p = 0; p < plans.length; p++) {
        const edges = plans[p].edges;
        const ws = [];
        for (let e = 0; e < edges.length; e++) {
          if (this.m.terminal(edges[e][1]) === null) ws.push(edges[e][0]);
        }
        live[p] = fsum(ws);
      }
      const priorities = continuationPriorities(plans, weights, live, disruptions);
      const divisor = disruptions ? 2 : 4;
      const keep = Math.min(width, Math.max(1, Math.floor(nodes / divisor)));
      const positive = [];
      let maxPri = 0.0;
      for (let i = 0; i < priorities.length; i++) {
        if (priorities[i] > 0) {
          positive.push(i);
          if (priorities[i] > maxPri) maxPri = priorities[i];
        }
      }
      // Quantize priorities relative to maxPri (strict total order) so 1-ULP
      // cross-libm Math.exp() midpoint rounding never flips algebraically equal
      // opponent replies; ties deterministically preserve rank() order (a - b).
      const priScale = maxPri > 0 ? 1e12 / maxPri : 0.0;
      positive.sort((a, b) => {
        const qa = Math.round(priorities[a] * priScale);
        const qb = Math.round(priorities[b] * priScale);
        return (qb - qa) || (a - b);
      });
      const order = positive.slice(0, keep);
      const quotas = new Array(plans.length).fill(0);
      if (order.length > 0) {
        const subPriorities = order.map((i) => priorities[i]);
        const subQuotas = split(nodes, subPriorities);
        for (let k = 0; k < order.length; k++) {
          quotas[order[k]] = subQuotas[k];
        }
      }
      let liveCount = 0;
      for (let i = 0; i < live.length; i++) {
        if (live[i]) liveCount += 1;
      }
      this.inc('reply_leaves', liveCount - order.length);
      return quotas;
    }

    reply(board, plans, step, nodes, effects) {
      const actions = plans.map((p) => p.action);
      const form = this.m.form(board, board.actor);
      const weights = this.opponent.probabilities(form, actions);
      const disruptions = this._replyDisruptions(board, plans);
      const childNodes = nodes === null ? null : nodes - 1;
      const quotas = this.replyQuotas(plans, weights, childNodes, disruptions);
      this.inc('opponent_decisions');
      this.inc('opponent_actions', plans.length);
      const width = this.policy.replyWidth;
      const divisor = disruptions ? 2 : 4;
      const capped = (width !== null && width !== undefined &&
                      nodes !== null && nodes - 1 >= divisor * width);
      const scores = new Array(plans.length);
      const depths = new Array(plans.length);
      const terms = new Array(plans.length);
      for (let i = 0; i < plans.length; i++) {
        const r = this.action(board, plans[i], step, quotas[i], effects, null, null, capped && quotas[i] === 0);
        scores[i] = weights[i] * r.score;
        depths[i] = weights[i] * r.depth;
        terms[i] = weights[i] * r.terminal;
      }
      return { score: fsum(scores), depth: fsum(depths), terminal: fsum(terms) };
    }

    select(board, due) {
      const actor = board.actor;
      let cacheKey = null;
      let entry = null;
      if (this.fast) {
        cacheKey = selectCacheKey(board, due);
        entry = this.cache.get(cacheKey) || null;
        if (entry !== null && (entry[0] === board || boardEqual(entry[0], board))) {
          this.reused += 1;
          return entry[1];
        }
      }
      const plans = this.rank(board);
      let selected;
      if (this.m.sides[actor] !== this.side) {
        selected = this.opponent === null ? plans.slice(0, 1) : plans;
      } else {
        selected = this.policy.expansion.select(this.m, board, plans, {
          anchor: due ? actor : this.anchor,
          remaining: this.policy.expansion.allyForks,
          root: false,
        });
        if (due) {
          let payoff = null;
          for (let i = 0; i < plans.length; i++) {
            const sk = plans[i].action[0];
            if (sk === 'ronin_action_2' || sk.endsWith('_evo_1')) {
              payoff = plans[i];
              break;
            }
          }
          if (payoff !== null && selected.indexOf(payoff) < 0) {
            selected = selected.concat([payoff]);
          }
        }
      }
      if (this.fast) {
        let size = 1;
        for (let i = 0; i < selected.length; i++) size += selected[i].edges.length;
        if (this.cacheSize + size <= 6000) {
          if (entry !== null) this.cacheSize -= entry[2];
          this.cache.set(cacheKey, [board, selected, size]);
          this.cacheSize += size;
        }
      }
      return selected;
    }

    action(board, plan, step, nodes, effects, trace, incumbent, fixedLeaf) {
      if (this.fast && trace === null && (nodes === 0 || step + 1 >= this.policy.maxSteps)) {
        const doneMasses = [];
        let anyOpen = false;
        for (let e = 0; e < plan.edges.length; e++) {
          if (this.m.terminal(plan.edges[e][1]) !== null) doneMasses.push(plan.edges[e][0]);
          else anyOpen = true;
        }
        const done = fsum(doneMasses);
        if (!fixedLeaf && step + 1 < this.policy.maxSteps && anyOpen) {
          this.inc('limited');
        }
        this.counts.deepest = Math.max(this.counts.deepest || 0, step + 1);
        return { score: plan.score, depth: step + 1, terminal: done };
      }
      const weights = new Array(plan.edges.length);
      const active = [];
      for (let e = 0; e < plan.edges.length; e++) {
        if (this.m.terminal(plan.edges[e][1]) === null) {
          const w = plan.edges[e][0];
          weights[e] = w;
          if (w) active.push(w);
        } else {
          weights[e] = 0.0;
        }
      }
      const actor = board.units[board.actor];
      const actorKit = this.m.kits[actor.copied >= 0 ? actor.copied : board.actor];
      const hold = Boolean(
        actor.charge &&
        Object.prototype.hasOwnProperty.call(actor.tags, 'blind') &&
        plan.action[0] !== 'ronin_action_2' &&
        actorKit.indexOf('ronin_action_2') >= 0 &&
        liveSide(this.m, board, 1 - this.m.sides[board.actor]).length > 1
      );
      let allocs;
      if (active.length > 1 && nodes &&
          (hold || effects.guardPending() || plan.action[0] === 'ronin_action_2')) {
        let win;
        if (hold) {
          win = 0;
          for (let i = 0; i < board.units.length; i++) if (board.units[i].hp > 0) win += 1;
        } else {
          win = liveSide(this.m, board, 1 - this.side).length;
        }
        allocs = guardSplit(nodes, active, win);
      } else {
        allocs = split(nodes, active);
      }
      let allocPtr = 0;
      const paths = new Array(plan.edges.length);
      for (let idx = 0; idx < plan.edges.length; idx++) {
        const w = plan.edges[idx][0];
        const c = plan.edges[idx][1];
        const cn = weights[idx] ? allocs[allocPtr++] : 0;
        paths[idx] = [w, c, cn, idx];
      }
      const bounded = Boolean(this.fast && incumbent !== null && paths.length > 1);
      const maximize = this.m.sides[board.actor] === 0;
      let total = 0.0;
      let left = 1.0;
      if (bounded) {
        paths.sort((a, b) => b[0] - a[0]);
      }
      const scores = [];
      const depths = [];
      const terms = [];
      for (let p = 0; p < paths.length; p++) {
        const [w, child, childNodes, idx] = paths[p];
        let result;
        if (this.fast && childNodes === 0 && plan.values !== null) {
          const finished = weights[idx] === 0;
          if (!finished && step + 1 < this.policy.maxSteps) {
            this.inc('limited');
          }
          this.counts.deepest = Math.max(this.counts.deepest || 0, step + 1);
          result = { score: plan.values[idx], depth: step + 1, terminal: finished ? 1.0 : 0.0 };
        } else {
          let anyProtected = false;
          for (let u = 0; u < child.units.length; u++) {
            if (Object.prototype.hasOwnProperty.call(child.units[u].tags, 'protected')) {
              anyProtected = true;
              break;
            }
          }
          let ledger;
          if (this.fast && effects.size === 0 && !hold && board.actor !== this.anchor &&
              plan.action[0] !== 'ronin_action_1' && plan.action[0] !== 'ronin_action_2' &&
              !anyProtected) {
            ledger = effects;
          } else {
            ledger = effects.fork();
            ledger.step(board, plan.action, child, { origin: board.actor === this.anchor, hold });
          }
          result = this.decision(child, step + 1, childNodes, ledger);
        }
        scores.push(w * result.score);
        depths.push(w * result.depth);
        terms.push(w * result.terminal);
        if (bounded && scores.length < paths.length) {
          total += w * result.score;
          left -= w;
          if (maximize ? (total + left < incumbent.score - 1e-10) : (total > incumbent.score + 1e-10)) {
            this.pruned += paths.length - scores.length;
            return null;
          }
        }
        if (trace !== null) {
          const hp = new Array(child.units.length);
          const shields = new Array(child.units.length);
          const stunned = [];
          for (let u = 0; u < child.units.length; u++) {
            hp[u] = child.units[u].hp;
            shields[u] = child.units[u].shield;
            if (Object.prototype.hasOwnProperty.call(child.units[u].tags, 'stun')) stunned.push(u);
          }
          trace.push({
            probability: w,
            value: result.score,
            contribution: w * result.score,
            depth: result.depth,
            hp,
            shields,
            stunned,
          });
        }
      }
      return { score: fsum(scores), depth: fsum(depths), terminal: fsum(terms) };
    }
  }

  function evaluateRoot(tree, board, ledger, plan, tier) {
    tree.counts = Object.create(null);
    const edges = [];
    const ev = tree.action(board, plan, 0, tier, ledger, edges, null, false);
    tree.check();
    return [ev, edges, Object.assign({}, tree.counts)];
  }

  function nextTier(tier, fast, rounds) {
    if (fast && (rounds === null || rounds === undefined) && tier >= 64) {
      const bits = Math.floor(Math.log2(tier)) + 1;
      const base = Math.pow(2, bits - 1);
      const mid = base + Math.floor(base / 2);
      return tier < mid ? mid : 2 * base;
    }
    return tier * 2;
  }

  function search(adapter, board, opts) {
    const policyIn = (opts && opts.policy) || {};
    const policy = {
      expectationNodes: policyIn.expectationNodes !== undefined ? policyIn.expectationNodes : 128,
      maxSteps: policyIn.maxSteps !== undefined ? policyIn.maxSteps : 36,
      returns: policyIn.returns !== undefined ? policyIn.returns : 2,
      averageBasics: policyIn.averageBasics !== undefined ? Boolean(policyIn.averageBasics) : true,
      optimized: policyIn.optimized !== undefined ? Boolean(policyIn.optimized) : true,
      opponent: policyIn.opponent !== undefined ? policyIn.opponent : null,
      replyWidth: policyIn.replyWidth !== undefined ? policyIn.replyWidth : null,
      tactics: policyIn.tactics !== undefined ? Boolean(policyIn.tactics) : false,
      expansion: policyIn.expansion || new EffectPolicy(),
      weights: policyIn.weights || DEFAULT_WEIGHTS,
      seed: policyIn.seed !== undefined ? policyIn.seed : 0,
    };
    const deadline = (opts && opts.deadline !== undefined) ? opts.deadline : null;
    const clock = (opts && opts.clock) ? opts.clock : defaultClockSec;
    const evaluateFn = (opts && opts.evaluate) ? opts.evaluate : duelV3Value;
    const cutoffFn = (opts && opts.cutoff !== undefined) ? opts.cutoff : null;
    const rounds = (opts && opts.rounds !== undefined) ? opts.rounds : null;

    if (adapter.terminal(board) !== null) return [];
    if (deadline !== null && (!Number.isFinite(deadline) || clock() >= deadline)) {
      throw new SearchBudgetError('invalid or expired search deadline');
    }
    if (rounds !== null && rounds < 1) {
      throw new Error('invalid refinement count');
    }

    const tree = new Tree(
      adapter,
      board,
      policy,
      deadline === null ? Infinity : deadline,
      clock,
      evaluateFn,
      cutoffFn
    );
    const plans = tree.rank(board);
    const { groups: roots, aliases } = groupActions(plans);
    const ledger = new Effects();
    ledger.includeControls(board);

    let tier = policy.expectationNodes;
    if (tree.fast && deadline !== null && tier !== null && rounds === null) {
      tier = Math.min(tier, 8);
    }
    const firstTier = tier;
    let tiers = 0;
    let lastTier = 0;
    let completed = null;

    while (true) {
      const batch = new Map();
      try {
        for (let r = 0; r < roots.length; r++) {
          const plan = roots[r];
          batch.set(actionKey(plan.action), evaluateRoot(tree, board, ledger, plan, tier));
        }
      } catch (err) {
        if (err instanceof SearchBudgetError) {
          if (deadline === null && !Number.isFinite(tree.maxTransitions)) {
            throw err;
          }
          break;
        }
        throw err;
      }
      completed = batch;
      lastTier = tier;
      tiers += 1;
      let anyLimited = false;
      for (const [, , stats] of batch.values()) {
        if (stats.limited) {
          anyLimited = true;
          break;
        }
      }
      if (deadline === null || tier === null || tier >= MAX_SAFE_TIER ||
          roots.length < 2 || (rounds !== null && tiers >= rounds) || !anyLimited) {
        break;
      }
      tier = nextTier(tier, tree.fast, rounds);
    }

    if (completed === null) {
      completed = new Map();
      tree.deadline = Infinity;
      tree.maxTransitions = Infinity;
      for (let r = 0; r < roots.length; r++) {
        const plan = roots[r];
        const edges = [];
        const ev = tree.action(board, plan, 0, 0, ledger, edges, null, false);
        completed.set(actionKey(plan.action), [ev, edges, {}]);
      }
    }

    let rows = [];
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      const key = aliases.get(actionKey(p.action));
      const [ev, edges, metrics] = completed.get(actionKey(key));
      const row = {
        action: p.action,
        representative: key,
        frontier_score: ev.score,
        tactical_score: p.score,
        paired: tiers,
        chance_samples: 0,
        sampled: tree.sampled,
        transitions_used: tree.work,
        exact: tree.exact,
        merged: tree.merged,
        reused: tree.reused,
        pruned: tree.pruned,
        completed_nodes: lastTier,
        grouped: plans.length - roots.length,
        screened: 0,
        planned: roots.length,
        expanded: tiers ? completed.size : 0,
        first_cap: firstTier,
        returns: policy.returns,
        max_steps: policy.maxSteps,
        metrics: Object.assign({}, metrics),
        branches: edges,
        mean_depth: ev.depth,
        terminal_mass: ev.terminal,
      };
      if (tree.rootRules.length) {
        row.tactics = tree.rootRules.slice();
      }
      rows.push(row);
    }

    const loss = Number(tree.side);
    if (rows.length > 1 && rows.every((r) => r.frontier_score === loss)) {
      const settled = rows.every((r) => isClose(r.terminal_mass, 1.0, 1e-12));
      rows.sort((a, b) => (a.terminal_mass - b.terminal_mass) || (b.mean_depth - a.mean_depth));
      rows[0].metrics[settled ? 'zero_terminal' : 'zero_cutoff'] = 1;
      return rows;
    }
    const maximize = tree.side === 0;
    rows.sort((a, b) => maximize ? (b.frontier_score - a.frontier_score) : (a.frontier_score - b.frontier_score));
    return policy.tactics ? preferHeal(adapter, board, rows) : rows;
  }

  return Object.freeze({
    DEFAULT_WEIGHTS,
    SearchBudgetError,
    pyRound,
    fsum,
    tagKind,
    valEqual,
    unitEqual,
    boardEqual,
    createSfc32Rng,
    Choices,
    distribution,
    split,
    guardSplit,
    ValueCache,
    vector,
    carryReadiness,
    duelV3Value,
    offensive,
    tacticalActions,
    preferHeal,
    OpponentPolicy,
    continuationPriorities,
    EFFECT_RULES,
    Effects,
    mergeSuccessors,
    equivalentPlans,
    groupActions,
    expansionPriority,
    EffectPolicy,
    Tree,
    search,
  });
}));

/* Interactive 3v3 / 5v5 Battle Simulator UI & Friendly Turn-by-Turn Replay Viewer.
 * Pure vanilla JS, zero backend, works identically on http:// and file://.
 */
(() => {
  const rootEl = document.getElementById("battle-sim-app");
  const dataEl = document.getElementById("page-data");
  const Engine = globalThis.ZeeBattleEngine;
  if (!rootEl || !dataEl || !Engine) return;

  const DATA = JSON.parse(dataEl.textContent);
  const LOCALE = document.documentElement.lang.startsWith("zh") ? "zh" : "en";
  const isZh = LOCALE === "zh";
  const ROOT = DATA._root || "";

  const ZEES = DATA.zees.species;
  const ZEES_BY_ID = Object.fromEntries(ZEES.map((z) => [z.id, z]));
  const SIM = DATA.sim;
  const ELEMENTS = DATA.elements;
  const EQ_BY_ID = Object.fromEntries(SIM.equipment.map((e) => [e.id, e]));
  const SKILLS = SIM.skills;

  const ELEM_COLORS = {
    fire: "#d9534f", grass: "#2f9e5b", water: "#2b7de9",
    dark_matter: "#7c4dff", astral: "#0097a7", radiant: "#d49b1a", neutral: "#6b7d75",
    Fire: "#d9534f", Grass: "#2f9e5b", Water: "#2b7de9",
    "Dark Matter": "#7c4dff", Astral: "#0097a7", Radiant: "#d49b1a", Neutral: "#6b7d75",
  };
  const ELEM_ZH = {
    fire: "火", grass: "草", water: "水", dark_matter: "暗物质", astral: "星界", radiant: "光辉", neutral: "无属性",
    Fire: "火", Grass: "草", Water: "水", "Dark Matter": "暗物质", Astral: "星界", Radiant: "光辉", Neutral: "无属性",
  };
  const ROLE_ZH = { Damage: "输出", Tank: "坦克", Support: "辅助" };

  const STATUS_META = {
    taunt: { icon: "🛡️", zh: "嘲讽", en: "Taunt", cls: "st-buff" },
    stun: { icon: "💫", zh: "眩晕", en: "Stun", cls: "st-debuff" },
    blind: { icon: "🙈", zh: "致盲", en: "Blind", cls: "st-debuff" },
    burn: { icon: "🔥", zh: "灼烧", en: "Burn", cls: "st-debuff" },
    stealth: { icon: "👻", zh: "潜行", en: "Stealth", cls: "st-buff" },
    silence: { icon: "🚫", zh: "沉默", en: "Silence", cls: "st-debuff" },
    curse: { icon: "💀", zh: "诅咒", en: "Curse", cls: "st-debuff" },
    wound: { icon: "🩹", zh: "重伤", en: "Wound", cls: "st-debuff" },
    reflect: { icon: "🪞", zh: "反伤", en: "Reflect", cls: "st-buff" },
    block: { icon: "🫧", zh: "格挡", en: "Block", cls: "st-buff" },
    thorns: { icon: "🌵", zh: "反晕盾", en: "Thorns", cls: "st-buff" },
    box: { icon: "📦", zh: "藏箱", en: "Box", cls: "st-buff" },
    bomb: { icon: "💣", zh: "爆盾", en: "Bomb", cls: "st-buff" },
    hot: { icon: "💚", zh: "回血", en: "HoT", cls: "st-buff" },
    attack: { icon: "⚔️", zh: "加攻", en: "ATK+", cls: "st-buff" },
    shield_attack: { icon: "🪨", zh: "盾增攻", en: "ShieldATK+", cls: "st-buff" },
    weaken: { icon: "📉", zh: "减攻", en: "ATK-", cls: "st-debuff" },
    defense: { icon: "🔻", zh: "减防", en: "DEF-", cls: "st-debuff" },
    splash: { icon: "🌌", zh: "群袭", en: "Splash", cls: "st-buff" },
    leech: { icon: "🩸", zh: "吸血", en: "Leech", cls: "st-buff" },
    protected: { icon: "👼", zh: "免死护盾", en: "Saved", cls: "st-save" },
    kill_shield: { icon: "🕊️", zh: "免死待命", en: "Save Ready", cls: "st-meta" },
    damage_reduce: { icon: "🍂", zh: "减伤40%", en: "DMG-40%", cls: "st-buff" },
    leaf_hide: { icon: "🍃", zh: "落叶伏击", en: "Leaf Hide", cls: "st-save" },
    copy: { icon: "🎭", zh: "变形", en: "Copy", cls: "st-buff" },
  };

  const TRAIT_STAT_OPTS = [
    ["none", isZh ? "无词条" : "None"],
    ["hp", "HP %"],
    ["dmg", "DMG %"],
    ["def", "DEF %"],
    ["crt", "CRIT %"],
    ["spd", "SPD +"],
  ];

  const el = (tag, attrs = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? "" : String(v));
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child != null && child !== false) node.append(child);
    }
    return node;
  };

  const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString(isZh ? "zh-CN" : "en-US"));
  const fmtPct = (v, digits = 1) => `${(v * 100).toFixed(digits)}%`;
  const zeeImg = (id, stage = "evo1") => {
    const rec = DATA.media?.zees?.[id];
    const rel = rec ? (rec[stage] || rec.evo1 || rec.evo2 || "") : "";
    return rel ? `${ROOT}${rel}` : "";
  };
  const itemImg = (id) => {
    const rel = DATA.media?.items?.[String(id)];
    return rel ? `${ROOT}${rel}` : "";
  };
  const skillLabel = (skId) => {
    if (skId === "pass") return isZh ? "跳过回合（眩晕/潜伏）" : "Skipped (Stunned/Hidden)";
    if (skId === "burn_kill") return isZh ? "🔥 回合初灼烧终结" : "🔥 Opening Burn Finish";
    if (skId === "fall_season") return isZh ? "🍂 落叶季 (Fall Season)" : "🍂 Fall Season";
    if (skId === "flatten") return isZh ? "💥 泰山压顶 (Flatten)" : "💥 Flatten";
    const s = SKILLS[skId];
    if (!s) return skId;
    return isZh ? `${s.name_zh} (${s.name_en})` : s.name_en;
  };
  const emptyTraits = () => [
    { stat: "none", level: 0 },
    { stat: "none", level: 0 },
    { stat: "none", level: 0 },
    { stat: "none", level: 0 },
  ];
  const cloneTraits = (arr) => {
    const base = emptyTraits();
    if (!Array.isArray(arr)) return base;
    for (let i = 0; i < Math.min(4, arr.length); i++) {
      if (arr[i]) base[i] = { stat: arr[i].stat || "none", level: Number(arr[i].level) || 0 };
    }
    return base;
  };

  const DEFAULT_EXTRA_5V5 = ["zoomba", "gongo", "drax", "taka", "chomp"];

  function ensureTeamSize(team, size) {
    const next = team.slice(0, size).map((u) => ({
      id: u.id,
      level: u.level || 99,
      traits: cloneTraits(u.traits),
    }));
    while (next.length < size) {
      next.push({ id: DEFAULT_EXTRA_5V5[next.length % DEFAULT_EXTRA_5V5.length], level: next[0]?.level || 99, traits: emptyTraits() });
    }
    return next;
  }

  const AI_LABELS = {
    auto: isZh ? "标准自动模式" : "Standard Auto-Play",
    spell: isZh ? "偏好技能自动" : "Skill-First Auto",
    focus: isZh ? "智能集火自动" : "Smart Focus Auto",
    tactical: isZh ? "聪明手操（模拟老玩家）" : "Smart Manual (Experienced Player)",
    expectimax: isZh ? "极限思考（多回合深算 · 较慢）" : "Master AI (Deep Thinking · Slower)",
  };
  const AI_SHORT = {
    auto: isZh ? "标准自动" : "Standard Auto",
    spell: isZh ? "偏好技能" : "Skill-First",
    focus: isZh ? "智能集火" : "Smart Focus",
    tactical: isZh ? "聪明手操" : "Smart Manual",
    expectimax: isZh ? "极限思考" : "Master AI",
  };
  const WB_DEFAULT_TEAM = [
    { id: "matoka", level: 99, traits: [{ stat: "dmg", level: 10 }, { stat: "dmg", level: 10 }, { stat: "dmg", level: 10 }, { stat: "dmg", level: 10 }] },
    { id: "fipsa", level: 99, traits: [{ stat: "dmg", level: 10 }, { stat: "dmg", level: 10 }, { stat: "dmg", level: 10 }, { stat: "crt", level: 10 }] },
    { id: "matoka", level: 99, traits: [{ stat: "hp", level: 10 }, { stat: "hp", level: 10 }, { stat: "hp", level: 10 }, { stat: "dmg", level: 10 }] },
    { id: "fipsa", level: 99, traits: [{ stat: "dmg", level: 5 }, { stat: "dmg", level: 5 }, { stat: "dmg", level: 5 }, { stat: "crt", level: 5 }] },
    { id: "chaka", level: 99, traits: [{ stat: "crt", level: 10 }, { stat: "crt", level: 10 }, { stat: "crt", level: 10 }, { stat: "crt", level: 10 }] },
  ];

  const isWorldBossCfg = (cfg) => Boolean(cfg && cfg.format === "world_boss");
  const isExpectimaxCfg = (cfg) => !isWorldBossCfg(cfg) && Boolean(cfg && ((cfg.sideA && cfg.sideA.ai === "expectimax") || (cfg.sideB && cfg.sideB.ai === "expectimax")));
  const canUseWorker = () => typeof Worker !== "undefined" && location.protocol !== "file:";
  const getWorkerUrl = () => {
    const rel = DATA._assets && DATA._assets.worker ? DATA._assets.worker : "battle-sim-worker.js";
    return `${ROOT}${rel}`;
  };

  /* ---------- Simulator Application State ---------- */
  const state = {
    format: "3v3",
    defenderBonus: false,
    speedTie: "random",
    wbTeamSize: 5,
    wbSwapPolicy: "flatten_shield",
    tamingPct: 0.1,
    batchCount: 100,
    seed: 2026,
    sideA: {
      ai: "auto",
      ninaStart: "dmg",
      gear: { mask: "100220061", shirt: "100220086", pants: "100220084", weapon: "100220042", offhand: "100620000", ring: "103010009", necklace: "103010010" },
      team: [
        { id: "matoka", level: 99, traits: emptyTraits() },
        { id: "niska", level: 99, traits: emptyTraits() },
        { id: "sacred-inaji", level: 99, traits: emptyTraits() },
      ],
    },
    sideB: {
      ai: "auto",
      ninaStart: "dmg",
      gear: { mask: "100220062", shirt: "100220086", pants: "100220084", weapon: "100220042", offhand: "100220041", ring: "103010009", necklace: "103010010" },
      team: [
        { id: "karu", level: 99, traits: emptyTraits() },
        { id: "yutu", level: 99, traits: emptyTraits() },
        { id: "zoomba", level: 99, traits: emptyTraits() },
      ],
    },
    batchResult: null,
    resultsStale: false,
    configVersion: 0,
    openTraits: new Set(),
    openFormulas: new Set(),
    formulaCardOpen: false,
    calc: {
      atkKey: "A-0",
      defKey: "B-0",
      skillId: "direct_attack",
      lowTarget: false,
      blind: false,
      tempAtkPct: 0,
      tempDefPct: 0,
    },
    matchFilter: "all",
    matchSort: "index",
    matchPage: 0,
    activeMatchIndex: 1,
    activeReplay: null,
    replayStep: 0,
    logFilter: "all",
    logUnitFilter: "all",
    playTimer: null,
    playSpeed: 900,
    // Async Web Worker lifecycle (monotonic IDs prevent stale-message overwrites)
    activeRunId: 0,
    activeReplayRunId: 0,
    batchWorkers: [],
    replayWorker: null,
    runningProgress: null,
  };

  function terminateBatchWorkers() {
    for (const w of state.batchWorkers) {
      try { w.terminate(); } catch { /* ignore */ }
    }
    state.batchWorkers = [];
  }

  function terminateReplayWorker() {
    if (state.replayWorker) {
      try { state.replayWorker.terminate(); } catch { /* ignore */ }
      state.replayWorker = null;
    }
  }

  function cancelActiveRun() {
    state.activeRunId += 1;
    terminateBatchWorkers();
    if (state.runningProgress) {
      state.runningProgress.cancelled = true;
      renderProgressBanner();
    }
  }

  function stopAutoPlay() {
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
      const btn = document.getElementById("sim-play-btn");
      if (btn) btn.textContent = isZh ? "▶ 自动播放" : "▶ Play";
    }
  }

  function markConfigChanged() {
    state.configVersion += 1;
    stopAutoPlay();
    syncBatchLimitUI();
    if (state.batchResult && !state.resultsStale) {
      state.resultsStale = true;
      renderBatchResults();
    }
    renderFormulaCard();
    renderBuilders();
  }

  function snapshotConfig() {
    if (state.format === "world_boss") {
      const wbSize = Math.max(1, Math.min(5, Math.round(Number(state.wbTeamSize) || state.sideA.team.length || 5)));
      return {
        format: "world_boss",
        tamingPct: state.tamingPct,
        wbSwapPolicy: state.wbSwapPolicy,
        sideA: {
          ai: state.sideA.ai === "expectimax" || state.sideA.ai === "focus" ? "auto" : state.sideA.ai,
          ninaStart: state.sideA.ninaStart,
          gear: Object.assign({}, state.sideA.gear),
          team: ensureTeamSize(state.sideA.team, wbSize),
        },
        sideB: null,
      };
    }
    const size = state.format === "5v5" ? 5 : 3;
    return {
      format: state.format,
      defenderBonus: state.defenderBonus,
      speedTie: state.speedTie,
      sideA: {
        ai: state.sideA.ai,
        ninaStart: state.sideA.ninaStart,
        gear: Object.assign({}, state.sideA.gear),
        team: ensureTeamSize(state.sideA.team, size),
      },
      sideB: {
        ai: state.sideB.ai,
        ninaStart: state.sideB.ninaStart,
        gear: Object.assign({}, state.sideB.gear),
        team: ensureTeamSize(state.sideB.team, size),
      },
    };
  }

  function formatTraitBadge(traits) {
    const tr = Engine.evalTraitPowerUps(traits, SIM.trait_levels);
    const parts = [];
    if (tr.hpPct > 0) parts.push(`HP+${(tr.hpPct * 100).toFixed(1).replace(/\.0$/, "")}%`);
    if (tr.dmgPct > 0) parts.push(`DMG+${(tr.dmgPct * 100).toFixed(1).replace(/\.0$/, "")}%`);
    if (tr.defPct > 0) parts.push(`DEF+${(tr.defPct * 100).toFixed(1).replace(/\.0$/, "")}%`);
    if (tr.crtPct > 0) parts.push(`CRT×${(1 + tr.crtPct).toFixed(2)}`);
    if (tr.spdFlat > 0) parts.push(`SPD+${tr.spdFlat}`);
    return parts.length ? parts.join(" · ") : (isZh ? "未加点 (Lv.0)" : "None (Lv.0)");
  }

  /* ---------- Build 3-Step Progressive Wizard ---------- */
  const wbPresets = (SIM.world_boss && SIM.world_boss.presets) || [];
  const presetSelect = el("select", { id: "sim-preset-select", class: "sim-select", "aria-label": isZh ? "快速载入预设模板" : "Load Preset Template" });

  function getActiveBattleType() {
    if (state.format === "world_boss") return "world_boss";
    if (state.format === "5v5") return "5v5";
    return state.defenderBonus ? "heist" : "3v3";
  }

  function rebuildPresetOptions() {
    const curType = getActiveBattleType();
    const curVal = presetSelect.value;
    const heistPresets = SIM.match_presets.filter((p) => p.format === "3v3" && p.defender_bonus);
    const pvp3Presets = SIM.match_presets.filter((p) => p.format === "3v3" && !p.defender_bonus);
    const pvp5Presets = SIM.match_presets.filter((p) => p.format === "5v5");

    const groups = [
      { key: "3v3", label: isZh ? "⚔️ 3v3 对战 / 地牢模板" : "⚔️ 3v3 Dungeon & PvP Presets", list: pvp3Presets },
      { key: "heist", label: isZh ? "🏰 Heist 3v3 攻防模板 (B 队 +20%)" : "🏰 Heist 3v3 Raid Presets (Team B +20%)", list: heistPresets },
      { key: "5v5", label: isZh ? "🛡️ 5v5 副本 / 团战模板" : "🛡️ 5v5 Dungeon & Team Presets", list: pvp5Presets },
      { key: "world_boss", label: isZh ? "🌳 单刷世界 BOSS (Mulcher) 模板" : "🌳 Solo World Boss (Mulcher) Presets", list: wbPresets },
    ];
    // Put current battle type's templates first so players see relevant presets immediately
    groups.sort((a, b) => (a.key === curType ? -1 : b.key === curType ? 1 : 0));

    const opts = [
      el("option", { value: "", text: isZh ? "— 一键载入推荐模板（可选）—" : "— Quick-Load Recommended Preset (Optional) —" }),
    ];
    for (const g of groups) {
      if (!g.list.length) continue;
      opts.push(el("optgroup", { label: g.label }, g.list.map((p) => el("option", { value: p.id, text: isZh ? p.label_zh : p.label_en }))));
    }
    presetSelect.replaceChildren(...opts);
    if (curVal && presetSelect.querySelector(`option[value="${curVal}"]`)) {
      presetSelect.value = curVal;
    }
  }

  function makeScenarioCard(key, icon, title, sub) {
    return el("button", {
      type: "button",
      class: "sim-mode-card",
      "data-fmt": key,
      "aria-pressed": "false",
    }, [
      el("span", { class: "sim-mode-title", text: `${icon} ${title}` }),
      el("small", { class: "sim-mode-sub", text: sub }),
    ]);
  }

  const fmt3Btn = makeScenarioCard("3v3", "⚔️", isZh ? "3v3 对战" : "3v3 Battle", isZh ? "普通地牢 · 公平 PvP" : "Classic Dungeons · Fair PvP");
  const fmtHeistBtn = makeScenarioCard("heist", "🏰", isZh ? "Heist 3v3 攻防" : "Heist 3v3 Raid", isZh ? "掠夺金库 · B 队守军 +20%" : "Vault Raid · Defender +20%");
  const fmt5Btn = makeScenarioCard("5v5", "🛡️", isZh ? "5v5 副本 / 团战" : "5v5 Team Battle", isZh ? "暗影 5v5 · 洞窟 · 全明星" : "Umbra 5v5 · Caves · All-Star");
  const fmtWbBtn = makeScenarioCard("world_boss", "🌳", isZh ? "单刷世界 BOSS" : "Solo World Boss", isZh ? "1–5 宠车轮战单挑 Mulcher" : "1–5 Zee Relay vs Mulcher");

  // World Boss dedicated controls (shown only when battle type === "world_boss")
  const wbSizeBtns = [1, 2, 3, 4, 5].map((cnt) =>
    el("button", {
      type: "button", class: "mini-lv-btn", "data-wbsize": String(cnt),
      "aria-pressed": String(state.wbTeamSize === cnt),
      text: isZh ? `${cnt} 宠` : `${cnt}`,
      onclick: () => setWbTeamSize(cnt),
    })
  );
  const wbSwapSel = el("select", { class: "sim-select sm", id: "sim-wb-swap", "aria-label": isZh ? "零回合换宠策略" : "Zero-Turn Swap Policy" }, [
    ["flatten_shield", isZh ? "换宠：重击挡刀 + 保帕查 >80%" : "Swap: Flatten Shield + Pacha >80%"],
    ["pacha_80", isZh ? "换宠：跌破 80% 即换满血" : "Swap: Keep Pacha >80% HP"],
    ["none", isZh ? "换宠：不主动换（阵亡自动替补）" : "Swap: None (Replace on KO)"],
  ].map(([v, txt]) => {
    const o = el("option", { value: v, text: txt });
    if (state.wbSwapPolicy === v) o.selected = true;
    return o;
  }));
  wbSwapSel.addEventListener("change", () => { state.wbSwapPolicy = wbSwapSel.value; markConfigChanged(); });

  const wbTamingSel = el("select", { class: "sim-select sm", id: "sim-wb-taming", "aria-label": isZh ? "驯兽 PvE 加成" : "Taming PvE Bonus" }, [
    ["0.1", isZh ? "驯兽加成：+10% (Lv.99)" : "Taming: +10% (Lv.99)"],
    ["0.05", isZh ? "驯兽加成：+5% (Lv.50)" : "Taming: +5% (Lv.50)"],
    ["0", isZh ? "驯兽加成：0% (新手)" : "Taming: 0% (Lv.0)"],
  ].map(([v, txt]) => {
    const o = el("option", { value: v, text: txt });
    if (Math.abs(state.tamingPct - Number(v)) < 1e-6) o.selected = true;
    return o;
  }));
  wbTamingSel.addEventListener("change", () => { state.tamingPct = Number(wbTamingSel.value) || 0; markConfigChanged(); });

  const wbControlsGroup = el("div", { class: "sim-wiz-wb-row", id: "sim-wb-controls", hidden: true }, [
    el("div", { class: "sim-group" }, [
      el("span", { class: "filter-label", text: isZh ? "出战人数" : "Relay Size" }),
      ...wbSizeBtns,
    ]),
    wbSwapSel,
    wbTamingSel,
  ]);
  const copyABBtn = el("button", {
    type: "button", class: "pill-btn", text: isZh ? "📋 A→B 复制" : "📋 Copy A→B",
    title: isZh ? "将 A 队阵容与装备复制到 B 队，方便单件装备对比测试" : "Copy Team A roster & gear to Team B for A/B gear testing",
    onclick: () => {
      state.sideB = {
        ai: state.sideA.ai,
        ninaStart: state.sideA.ninaStart,
        gear: Object.assign({}, state.sideA.gear),
        team: state.sideA.team.map((u) => ({ id: u.id, level: u.level, traits: cloneTraits(u.traits) })),
      };
      markConfigChanged();
    },
  });
  const swapSidesBtn = el("button", {
    type: "button", class: "pill-btn", text: isZh ? "⇄ 互换双方" : "⇄ Swap",
    onclick: () => {
      const tmp = state.sideA;
      state.sideA = state.sideB;
      state.sideB = tmp;
      markConfigChanged();
    },
  });
  const pvpQuickBtns = el("div", { class: "sim-group", id: "sim-pvp-quick-btns" }, [copyABBtn, swapSidesBtn]);

  const batchInput = el("input", {
    id: "sim-batch-count", type: "number", min: "1", max: "1000", step: "1", value: String(state.batchCount),
    class: "sim-num-input", "aria-label": isZh ? "批量模拟局数" : "Batch Count",
  });
  const seedInput = el("input", {
    id: "sim-seed-input", type: "number", step: "1", value: String(state.seed),
    class: "sim-num-input sim-seed-input", "aria-label": isZh ? "随机种子" : "Random Seed",
  });

  const step2HintEl = el("span", { class: "sim-wiz-hint", id: "sim-step2-hint" });

  const toolbar = el("section", { class: "controls-panel sim-wizard" }, [
    // Step 1: Choose Battle Type
    el("div", { class: "sim-wiz-step" }, [
      el("div", { class: "sim-wiz-head" }, [
        el("span", { class: "sim-wiz-num", text: "1" }),
        el("strong", { text: isZh ? "选择战斗类型" : "Choose Battle Type" }),
        el("span", { class: "sim-wiz-hint", text: isZh ? "同速默认随机先手" : "Speed ties flip 50/50" }),
      ]),
      el("div", { class: "sim-mode-grid" }, [fmt3Btn, fmtHeistBtn, fmt5Btn, fmtWbBtn]),
    ]),

    // Step 2: Quick Template & Mode Settings
    el("div", { class: "sim-wiz-step" }, [
      el("div", { class: "sim-wiz-head" }, [
        el("span", { class: "sim-wiz-num", text: "2" }),
        el("strong", { text: isZh ? "套用模板或微调下方阵容" : "Load a Preset or Tune Lineup Below" }),
        step2HintEl,
      ]),
      el("div", { class: "sim-wiz-row" }, [
        presetSelect,
        pvpQuickBtns,
      ]),
      wbControlsGroup,
    ]),

    // Step 3: Run Simulation
    el("div", { class: "sim-wiz-step sim-wiz-run" }, [
      el("div", { class: "sim-wiz-head" }, [
        el("span", { class: "sim-wiz-num", text: "3" }),
        el("strong", { text: isZh ? "开始模拟" : "Run Simulation" }),
        el("span", { class: "sim-wiz-hint", text: isZh ? "配置好下方装备与宠物后，点击运行查看胜率与逐手战报" : "Click to see win rates, telemetry & turn-by-turn replay" }),
      ]),
      el("div", { class: "sim-toolbar-row sim-run-row" }, [
        el("div", { class: "sim-group" }, [
          el("button", {
            type: "button", id: "sim-run-single", class: "sim-btn-primary",
            text: isZh ? "▶ 运行单局模拟" : "▶ Run 1 Match",
            onclick: () => executeSimulation(1),
          }),
          el("button", {
            type: "button", id: "sim-run-batch", class: "sim-btn-accent",
            text: isZh ? `⚡ 批量模拟 (${state.batchCount} 局)` : `⚡ Run Batch (${state.batchCount})`,
            onclick: () => executeSimulation(state.batchCount),
          }),
        ]),
        el("div", { class: "sim-group" }, [
          el("span", { class: "filter-label", text: isZh ? "局数" : "Runs" }),
          ...[20, 50, 100, 300, 500].map((n) =>
            el("button", {
              type: "button", class: "mini-lv-btn sim-count-chip", "data-count": String(n),
              "aria-pressed": String(state.batchCount === n), text: `${n}`,
              onclick: () => setBatchCount(n),
            })
          ),
          batchInput,
        ]),
        el("details", { class: "sim-seed-details" }, [
          el("summary", { text: isZh ? "⚙️ 复现编号" : "⚙️ Match Code" }),
          el("div", { class: "sim-seed-pop" }, [
            seedInput,
            el("button", {
              type: "button", class: "mini-lv-btn", text: "🎲",
              title: isZh ? "随机生成新编号" : "Randomize Match Code",
              onclick: () => {
                state.seed = Math.floor(Math.random() * 900000) + 10000;
                seedInput.value = String(state.seed);
              },
            }),
          ]),
        ]),
      ]),
      el("div", { id: "sim-expectimax-hint", class: "alert-banner info", style: "margin:.45rem 0 0;padding:.55rem .8rem;font-size:.86rem", hidden: true }),
    ]),
  ]);

  function maxBatchLimit() {
    return isExpectimaxCfg(state) ? 100 : 1000;
  }

  function syncBatchLimitUI() {
    const cap = maxBatchLimit();
    batchInput.max = String(cap);
    if (state.batchCount > cap) {
      setBatchCount(cap);
    }
    const hint = document.getElementById("sim-expectimax-hint");
    if (hint) {
      const expOn = isExpectimaxCfg(state);
      hint.hidden = !expOn;
      if (expOn) {
        hint.textContent = canUseWorker()
          ? (isZh
              ? "🧠 已开启「极限思考」：将在后台计算，不卡页面（单批最多 100 局，可随时取消）。"
              : "🧠 Master AI enabled: calculates in the background so the page stays smooth (up to 100 matches/batch, cancel anytime).")
          : (isZh
              ? "⚠️ 直接双击本地文件打开时，浏览器不允许后台多核计算。「极限思考」请在线上攻略站使用；其他 4 档模式可正常本地运行。"
              : "⚠️ Opening this page directly from your disk blocks background calculation. Use the online site for Master AI; the other 4 modes work offline.");
      }
    }
    for (const chip of toolbar.querySelectorAll(".sim-count-chip")) {
      const n = Number(chip.dataset.count);
      chip.disabled = n > cap;
    }
  }

  function setBatchCount(n) {
    const cap = maxBatchLimit();
    const clean = Math.max(1, Math.min(cap, Math.round(Number(n) || 1)));
    state.batchCount = clean;
    batchInput.value = String(clean);
    const btn = document.getElementById("sim-run-batch");
    if (btn) btn.textContent = isZh ? `⚡ 批量模拟 (${clean} 局)` : `⚡ Run Batch (${clean})`;
    for (const chip of toolbar.querySelectorAll(".sim-count-chip")) {
      chip.setAttribute("aria-pressed", String(Number(chip.dataset.count) === clean));
    }
  }

  batchInput.addEventListener("change", () => setBatchCount(batchInput.value));
  seedInput.addEventListener("change", () => {
    const v = Math.round(Number(seedInput.value));
    if (Number.isFinite(v)) state.seed = v;
  });

  fmt3Btn.addEventListener("click", () => setBattleType("3v3"));
  fmtHeistBtn.addEventListener("click", () => setBattleType("heist"));
  fmt5Btn.addEventListener("click", () => setBattleType("5v5"));
  fmtWbBtn.addEventListener("click", () => setBattleType("world_boss"));

  function syncFormatVisibility() {
    const curType = getActiveBattleType();
    const isWb = curType === "world_boss";
    fmt3Btn.setAttribute("aria-pressed", String(curType === "3v3"));
    fmtHeistBtn.setAttribute("aria-pressed", String(curType === "heist"));
    fmt5Btn.setAttribute("aria-pressed", String(curType === "5v5"));
    fmtWbBtn.setAttribute("aria-pressed", String(isWb));
    wbControlsGroup.hidden = !isWb;
    pvpQuickBtns.hidden = isWb;
    step2HintEl.textContent = curType === "heist"
      ? (isZh ? "已自动开启 B 队守军 +20% 全属性加成" : "Team B +20% Heist Defender bonus enabled automatically")
      : isWb
        ? (isZh ? "自由选择 1–5 宠车轮战与零回合换宠策略" : "Configure 1–5 Zee relay size, swap policy & Taming")
        : (isZh ? "先选现成模板最快，也可直接在下方逐件调整装备与词条" : "Pick a preset to start fast, or customize gear & traits below");
    for (const b of wbSizeBtns) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.wbsize) === state.wbTeamSize));
    }
    wbSwapSel.value = state.wbSwapPolicy;
    wbTamingSel.value = String(state.tamingPct);
    rebuildPresetOptions();
  }

  function setWbTeamSize(cnt) {
    const clean = Math.max(1, Math.min(5, Math.round(Number(cnt) || 1)));
    state.wbTeamSize = clean;
    state.sideA.team = ensureTeamSize(state.sideA.team, clean);
    syncFormatVisibility();
    markConfigChanged();
  }

  function setBattleType(bt) {
    const wasWb = state.format === "world_boss";
    state.speedTie = "random";
    if (bt === "world_boss") {
      state.format = "world_boss";
      state.defenderBonus = false;
      if (!wasWb && wbPresets.length) {
        const p0 = wbPresets[0];
        state.wbTeamSize = p0.team.length;
        state.wbSwapPolicy = p0.swap_policy || "flatten_shield";
        state.tamingPct = p0.taming_pct != null ? p0.taming_pct : 0.1;
        state.sideA = {
          ai: p0.ai || "auto",
          ninaStart: p0.nina_start || "dmg",
          gear: Object.assign({}, p0.gear),
          team: p0.team.map((u) => ({ id: u.id, level: u.level || 99, traits: cloneTraits(u.traits) })),
        };
        presetSelect.value = p0.id;
      } else {
        state.sideA.team = ensureTeamSize(state.sideA.team, state.wbTeamSize);
      }
      state.calc.atkKey = "A-0";
      state.calc.defKey = "B-0";
    } else if (bt === "heist") {
      state.format = "3v3";
      state.defenderBonus = true;
      state.sideA.team = ensureTeamSize(state.sideA.team, 3);
      state.sideB.team = ensureTeamSize(state.sideB.team, 3);
      presetSelect.value = "";
    } else if (bt === "5v5") {
      state.format = "5v5";
      state.defenderBonus = false;
      state.sideA.team = ensureTeamSize(state.sideA.team, 5);
      state.sideB.team = ensureTeamSize(state.sideB.team, 5);
      presetSelect.value = "";
    } else {
      state.format = "3v3";
      state.defenderBonus = false;
      state.sideA.team = ensureTeamSize(state.sideA.team, 3);
      state.sideB.team = ensureTeamSize(state.sideB.team, 3);
      presetSelect.value = "";
    }
    syncFormatVisibility();
    markConfigChanged();
  }

  function applyMatchPreset(pid, shouldRender = true) {
    const wbP = wbPresets.find((x) => x.id === pid);
    if (wbP) {
      state.format = "world_boss";
      state.defenderBonus = false;
      state.wbTeamSize = Math.max(1, Math.min(5, wbP.team.length));
      state.wbSwapPolicy = wbP.swap_policy || "pacha_80";
      state.tamingPct = wbP.taming_pct != null ? wbP.taming_pct : 0.1;
      state.sideA = {
        ai: wbP.ai || "auto",
        ninaStart: wbP.nina_start || "dmg",
        gear: Object.assign({}, wbP.gear),
        team: wbP.team.map((u) => ({ id: u.id, level: u.level || 99, traits: cloneTraits(u.traits) })),
      };
      state.calc.atkKey = "A-0";
      state.calc.defKey = "B-0";
      syncFormatVisibility();
      presetSelect.value = pid;
      if (shouldRender) markConfigChanged();
      return true;
    }
    const p = SIM.match_presets.find((x) => x.id === pid);
    if (!p) return false;
    state.format = p.format;
    state.defenderBonus = Boolean(p.defender_bonus);
    const size = state.format === "5v5" ? 5 : 3;
    state.sideA = {
      ai: p.sideA.ai || "auto",
      ninaStart: p.sideA.nina_start || "dmg",
      gear: Object.assign({}, p.sideA.gear),
      team: ensureTeamSize(p.sideA.team, size),
    };
    state.sideB = {
      ai: p.sideB.ai || "auto",
      ninaStart: p.sideB.nina_start || "dmg",
      gear: Object.assign({}, p.sideB.gear),
      team: ensureTeamSize(p.sideB.team, size),
    };
    syncFormatVisibility();
    presetSelect.value = pid;
    if (shouldRender) markConfigChanged();
    return true;
  }

  presetSelect.addEventListener("change", () => {
    applyMatchPreset(presetSelect.value, true);
  });

  const formulaWrap = el("div", { id: "sim-formula-wrap" });
  const buildersWrap = el("div", { class: "sim-sides-grid", id: "sim-builders" });
  const resultsWrap = el("section", { class: "sim-results-wrap", id: "sim-results", hidden: true });
  const replayWrap = el("section", { class: "sim-replay-wrap", id: "sim-replay", hidden: true });

  rootEl.replaceChildren(formulaWrap, toolbar, buildersWrap, resultsWrap, replayWrap);

  /* ---------- Collapsible Damage Formula Card + Live Single-Hit Expected Calculator ---------- */
  function collectLiveRosterEntries() {
    const isWb = state.format === "world_boss";
    const entries = [];
    const sides = isWb ? [["sideA", 0, "A"]] : [["sideA", 0, "A"], ["sideB", 1, "B"]];
    for (const [sideKey, sideIdx, sideTag] of sides) {
      const sc = state[sideKey];
      const size = isWb ? Math.max(1, Math.min(5, state.wbTeamSize)) : (state.format === "5v5" ? 5 : 3);
      sc.team = ensureTeamSize(sc.team, size);
      const teamElems = sc.team.map((u) => (ZEES_BY_ID[u.id] ? ZEES_BY_ID[u.id].element : "Neutral"));
      const gearEval = Engine.evalEquipment(sc.gear, teamElems, SIM);
      const isDefender = !isWb && sideIdx === 1 && state.defenderBonus;
      sc.team.forEach((slotSpec, rIdx) => {
        const zee = ZEES_BY_ID[slotSpec.id] || ZEES[0];
        const kitInfo = SIM.species_kits[zee.id];
        if (!kitInfo) return;
        const panel = Engine.computeUnitPanel(zee, kitInfo, slotSpec.level, slotSpec.traits, gearEval, {
          defenderBonus: isDefender,
          defenderBonusPct: SIM.defender_bonus_pct || 0.2,
          tamingPct: isWb ? state.tamingPct : 0,
          ninaStart: sc.ninaStart,
          traitCurve: SIM.trait_levels,
        });
        const evoName = slotSpec.level >= 51 && zee.evo2 && zee.evo2 !== zee.name ? zee.evo2 : zee.name;
        const activeKit = (slotSpec.level >= 51 || kitInfo.single_stage) ? kitInfo.evo2 : kitInfo.evo1;
        entries.push({
          key: `${sideTag}-${rIdx}`,
          sideTag,
          sideIdx,
          slotNum: rIdx + 1,
          zee,
          name: evoName,
          level: slotSpec.level,
          element: zee.element,
          panel,
          gearEval,
          activeKit,
          isWorldBoss: false,
        });
      });
    }
    if (isWb) {
      const wbCfg = SIM.world_boss || { name_zh: "莫彻尔 Mulcher", name_en: "Mulcher", level: 70, element: "Grass", hp: 120000, atk: 850, def: 300, basic_dodge: 0.15 };
      const bossPanel = Engine.buildWorldBossPanel(wbCfg);
      entries.push({
        key: "B-0",
        sideTag: "BOSS",
        sideIdx: 1,
        slotNum: 1,
        zee: { id: "mulcher", name: wbCfg.name_en || "Mulcher", element: wbCfg.element || "Grass" },
        name: isZh ? "莫彻尔 Mulcher" : "Mulcher",
        level: wbCfg.level || 70,
        element: wbCfg.element || "Grass",
        panel: bossPanel,
        gearEval: { flags: { lowHpExecute: null, basicPierce: 0, noDodge: false, abilityDodge: 0 } },
        activeKit: ["fall_season", "flatten"],
        isWorldBoss: true,
      });
    }
    return entries;
  }

  function getDamageSkillsForEntry(entry) {
    if (entry.isWorldBoss) {
      const wbMoves = (SIM.world_boss && SIM.world_boss.moves) || {};
      const pFall = (wbMoves.fall_season && wbMoves.fall_season.power) || 50;
      const pFlat = (wbMoves.flatten && wbMoves.flatten.power) || 300;
      return [
        {
          id: "flatten",
          power: pFlat,
          isBasic: false,
          canCrit: false,
          weight: null,
          bounce: null,
          label: isZh ? `泰山压顶 Flatten (威力 ${pFlat} · 每第3回重击 · 不暴击)` : `Flatten (Power ${pFlat} · Every 3rd Round · No Crit)`,
        },
        {
          id: "fall_season",
          power: pFall,
          isBasic: false,
          canCrit: false,
          weight: null,
          bounce: null,
          label: isZh ? `落叶季 Fall Season (威力 ${pFall} · 常规轻击 · 不暴击)` : `Fall Season (Power ${pFall} · Light AoE · No Crit)`,
        },
      ];
    }
    const out = [];
    for (const skId of entry.activeKit) {
      const sk = SKILLS[skId];
      if (!sk) continue;
      const d = sk.data || {};
      if (d.damage && d.damage.value > 0) {
        const isBasic = skId === "direct_attack";
        out.push({
          id: skId,
          power: d.damage.value,
          isBasic,
          canCrit: isBasic,
          weight: d.damage.weight || null,
          bounce: d.damage.bounceModifier != null ? d.damage.bounceModifier : null,
          label: isZh
            ? `${sk.name_zh} (威力 ${d.damage.value}${isBasic ? " · 普攻可暴击" : ""}${d.damage.weight ? " · 1–3段" : ""}${d.damage.bounceModifier != null ? " · 弹射" : ""})`
            : `${sk.name_en} (Power ${d.damage.value}${isBasic ? " · Basic Crit" : ""}${d.damage.weight ? " · 1–3 hits" : ""}${d.damage.bounceModifier != null ? " · Bounce" : ""})`,
        });
      } else if (d.leafHide && d.leafHide.aoePower > 0) {
        out.push({
          id: skId,
          power: d.leafHide.aoePower,
          isBasic: false,
          canCrit: Boolean(d.leafHide.canCrit),
          weight: null,
          bounce: null,
          label: isZh
            ? `${sk.name_zh} · 破叶群攻 (威力 ${d.leafHide.aoePower} · 可暴击)`
            : `${sk.name_en} · Ambush AoE (Power ${d.leafHide.aoePower} · Can Crit)`,
        });
      }
    }
    if (!out.length) {
      out.push({
        id: "direct_attack",
        power: 95,
        isBasic: true,
        canCrit: true,
        weight: null,
        bounce: null,
        label: isZh ? "普通攻击 (威力 95 · 普攻可暴击)" : "Direct Attack (Power 95 · Basic Crit)",
      });
    }
    return out;
  }

  function renderFormulaCard() {
    const entries = collectLiveRosterEntries();
    if (!entries.length) return;
    let atkEntry = entries.find((e) => e.key === state.calc.atkKey) || entries[0];
    let defEntry = entries.find((e) => e.key === state.calc.defKey)
      || entries.find((e) => e.sideIdx !== atkEntry.sideIdx)
      || entries[entries.length - 1];
    state.calc.atkKey = atkEntry.key;
    state.calc.defKey = defEntry.key;

    const dmgSkills = getDamageSkillsForEntry(atkEntry);
    let activeSkill = dmgSkills.find((s) => s.id === state.calc.skillId) || dmgSkills[0];
    state.calc.skillId = activeSkill.id;

    const calcRes = Engine.previewExpectedHit(atkEntry.panel, defEntry.panel, {
      skillId: activeSkill.id,
      power: activeSkill.power,
      isBasic: activeSkill.isBasic,
      canCrit: activeSkill.canCrit,
      attackerElement: atkEntry.element,
      defenderElement: defEntry.element,
      attackerFlags: atkEntry.gearEval.flags,
      defenderFlags: defEntry.gearEval.flags,
      lowTarget: state.calc.lowTarget,
      blind: state.calc.blind,
      atkDelta: state.calc.tempAtkPct,
      defDelta: state.calc.tempDefPct,
      includeOpening: true,
    }, SIM, ELEMENTS);

    const matchLabel = calcRes.match === "strong"
      ? (isZh ? `克制 ×${calcRes.factor.toFixed(4)}` : `Strong ×${calcRes.factor.toFixed(4)}`)
      : calcRes.match === "weak"
        ? (isZh ? `被克 ×${calcRes.factor.toFixed(4)}` : `Weak ×${calcRes.factor.toFixed(4)}`)
        : (isZh ? "中性 ×1.00" : "Neutral ×1.00");

    const dodgeNote = calcRes.dodgeReason === "blind"
      ? (isZh ? "致盲覆盖 50% 闪避" : "Blind overrides: 50% miss")
      : calcRes.dodgeReason === "no_dodge"
        ? (isZh ? "灵魂之盾必中 (0% 闪避)" : "Shield of Souls: 0% dodge")
        : calcRes.dodgeReason === "basic_crt"
          ? (isZh ? `目标面板 CRIT ${fmtPct(calcRes.dodgeRate, 1)} 普攻闪避` : `Target CRIT ${fmtPct(calcRes.dodgeRate, 1)} basic dodge`)
          : calcRes.dodgeReason === "ability_dodge"
            ? (isZh ? `狐花套 ${fmtPct(calcRes.dodgeRate, 0)} 技能闪避` : `Foxblossom ${fmtPct(calcRes.dodgeRate, 0)} skill dodge`)
            : (isZh ? "常规技能无自然闪避 (必中)" : "Skills ignore natural dodge");

    const multiHitAvg = activeSkill.weight
      ? activeSkill.weight.reduce((acc, w, idx) => acc + w * (idx + 1), 0)
      : 1;

    const atkSel = el("select", { class: "sim-select sm", id: "sim-calc-atk", "aria-label": isZh ? "试算攻击方" : "Calculator Attacker" },
      entries.map((e) => {
        const o = el("option", {
          value: e.key,
          text: `${e.sideTag}#${e.slotNum} ${e.name} (L${e.level} · ${isZh ? ELEM_ZH[e.element] || e.element : e.element})`,
        });
        if (e.key === atkEntry.key) o.selected = true;
        return o;
      })
    );
    atkSel.addEventListener("change", () => {
      state.calc.atkKey = atkSel.value;
      const nextAtk = entries.find((e) => e.key === atkSel.value);
      if (nextAtk && defEntry.sideIdx === nextAtk.sideIdx) {
        const foe = entries.find((e) => e.sideIdx !== nextAtk.sideIdx);
        if (foe) state.calc.defKey = foe.key;
      }
      renderFormulaCard();
    });

    const defSel = el("select", { class: "sim-select sm", id: "sim-calc-def", "aria-label": isZh ? "试算目标" : "Calculator Target" },
      entries.map((e) => {
        const o = el("option", {
          value: e.key,
          text: `${e.sideTag}#${e.slotNum} ${e.name} (L${e.level} · ${isZh ? ELEM_ZH[e.element] || e.element : e.element})`,
        });
        if (e.key === defEntry.key) o.selected = true;
        return o;
      })
    );
    defSel.addEventListener("change", () => {
      state.calc.defKey = defSel.value;
      renderFormulaCard();
    });

    const skillSel = el("select", { class: "sim-select sm", id: "sim-calc-skill", "aria-label": isZh ? "试算技能" : "Calculator Skill" },
      dmgSkills.map((s) => {
        const o = el("option", { value: s.id, text: s.label });
        if (s.id === activeSkill.id) o.selected = true;
        return o;
      })
    );
    skillSel.addEventListener("change", () => {
      state.calc.skillId = skillSel.value;
      renderFormulaCard();
    });

    const tempAtkSel = el("select", { class: "sim-select sm", id: "sim-calc-temp-atk", "aria-label": isZh ? "战中攻修正" : "In-Battle ATK Mod" }, [
      [0, isZh ? "战中攻修正：无" : "Temp ATK: 0%"],
      [0.2, isZh ? "破盾 1 层 (+20% 攻)" : "Shatter ×1 (+20% ATK)"],
      [0.4, isZh ? "破盾 2 层 (+40% 攻)" : "Shatter ×2 (+40% ATK)"],
      [0.5, isZh ? "加攻 Buff (+50% 攻)" : "ATK Buff (+50% ATK)"],
      [-0.3, isZh ? "减攻 Weaken (-30% 攻)" : "Weaken (-30% ATK)"],
    ].map(([v, txt]) => {
      const o = el("option", { value: String(v), text: txt });
      if (Math.abs(state.calc.tempAtkPct - v) < 1e-6) o.selected = true;
      return o;
    }));
    tempAtkSel.addEventListener("change", () => {
      state.calc.tempAtkPct = Number(tempAtkSel.value) || 0;
      renderFormulaCard();
    });

    const tempDefSel = el("select", { class: "sim-select sm", id: "sim-calc-temp-def", "aria-label": isZh ? "目标防修正" : "Target DEF Mod" }, [
      [0, isZh ? "目标防修正：无" : "Target DEF: 0%"],
      [-0.2, isZh ? "减防 1 层 (-20% 防)" : "DEF Down (-20%)"],
      [-0.4, isZh ? "减防 2 层 (-40% 防)" : "DEF Down (-40%)"],
      [-0.6, isZh ? "减防 3 层 (-60% 防)" : "DEF Down (-60%)"],
    ].map(([v, txt]) => {
      const o = el("option", { value: String(v), text: txt });
      if (Math.abs(state.calc.tempDefPct - v) < 1e-6) o.selected = true;
      return o;
    }));
    tempDefSel.addEventListener("change", () => {
      state.calc.tempDefPct = Number(tempDefSel.value) || 0;
      renderFormulaCard();
    });

    const lowChk = el("input", { type: "checkbox", id: "sim-calc-low", checked: state.calc.lowTarget });
    lowChk.addEventListener("change", () => {
      state.calc.lowTarget = lowChk.checked;
      renderFormulaCard();
    });
    const blindChk = el("input", { type: "checkbox", id: "sim-calc-blind", checked: state.calc.blind });
    blindChk.addEventListener("change", () => {
      state.calc.blind = blindChk.checked;
      renderFormulaCard();
    });

    const hasMace = Boolean(atkEntry.gearEval.flags.lowHpExecute);
    const traceLine1 = isZh
      ? `有效攻 A = (${Math.round(calcRes.atkBaseFlat)} 裸面板+固定装) × ${calcRes.atkMult.toFixed(3)} = ${calcRes.A.toFixed(1)} ｜ 有效防 B = (${Math.round(calcRes.defBaseFlat)} 裸面板+固定装) × ${calcRes.defMult.toFixed(3)}${calcRes.pierce > 0 ? ` × (1 - ${Math.round(calcRes.pierce * 100)}% 穿防)` : ""} = ${calcRes.B.toFixed(1)}`
      : `Effective ATK A = (${Math.round(calcRes.atkBaseFlat)} base+flat) × ${calcRes.atkMult.toFixed(3)} = ${calcRes.A.toFixed(1)} | Effective DEF B = (${Math.round(calcRes.defBaseFlat)} base+flat) × ${calcRes.defMult.toFixed(3)}${calcRes.pierce > 0 ? ` × (1 - ${Math.round(calcRes.pierce * 100)}% pierce)` : ""} = ${calcRes.B.toFixed(1)}`;
    const traceLine2 = isZh
      ? `代入：${calcRes.A.toFixed(1)} × (${calcRes.A.toFixed(1)} / ${(calcRes.A + calcRes.B).toFixed(1)}) × ${(calcRes.power / 50).toFixed(2)} [威力${calcRes.power}] × ${calcRes.factor.toFixed(4)} [${matchLabel.split(" ")[0]}] = ${calcRes.raw.toFixed(1)}（向上取整 → ${fmt(calcRes.normal)}）；再乘暴击 (×${(1 + calcRes.critRate).toFixed(3)}) 与命中 (×${calcRes.hitRate.toFixed(3)}) = ${calcRes.expectedPerTurn.toFixed(1)} / 单段`
      : `Plug-in: ${calcRes.A.toFixed(1)} × (${calcRes.A.toFixed(1)} / ${(calcRes.A + calcRes.B).toFixed(1)}) × ${(calcRes.power / 50).toFixed(2)} [Pwr ${calcRes.power}] × ${calcRes.factor.toFixed(4)} = ${calcRes.raw.toFixed(1)} (ceil → ${fmt(calcRes.normal)}); × (1+${fmtPct(calcRes.critRate, 1)}) crit × ${fmtPct(calcRes.hitRate, 1)} hit = ${calcRes.expectedPerTurn.toFixed(1)} / hit`;

    const detailsNode = el("details", {
      class: "sim-formula-card",
      id: "sim-formula-card",
      open: state.formulaCardOpen,
      ontoggle: (ev) => {
        state.formulaCardOpen = ev.currentTarget.open;
      },
    }, [
      el("summary", { class: "sim-formula-summary" }, [
        el("span", {
          text: isZh
            ? "📐 伤害计算公式、有效攻防 (A / B) 拆解与实时单发试算器"
            : "📐 Damage Formula, Effective ATK / DEF (A & B) Breakdown & Live Hit Calculator",
        }),
        el("span", {
          class: "badge badge-mono",
          text: isZh ? "融合暴击 & 闪避 · 联动下方阵容" : "Crit + Dodge Fused · Live Synced",
        }),
      ]),
      el("div", { class: "sim-formula-body" }, [
        // 1. Unified Core Expected Damage Formula (Single Full-Width Equation + Clean 2-Row Table)
        el("div", { class: "sim-formula-sec" }, [
          el("h3", { text: isZh ? "1. 核心单手期望伤害公式（已融合暴击与闪避）" : "1. Unified Expected Damage Formula (Crit + Dodge Fused)" }),
          el("div", { class: "sim-formula-eq sim-formula-single" }, [
            el("code", {
              class: "sim-eq-code unified",
              id: "sim-unified-eq",
              text: isZh
                ? "单手期望伤害 = A × [ A / (A + B) ] × (威力 / 50) × 属性克制 × (1 + 暴击率) × (1 - 闪避率)"
                : "Expected DMG = A × [ A / (A + B) ] × (Power / 50) × Element × (1 + CritRate) × (1 - DodgeRate)",
            }),
            el("div", { class: "table-scroll" }, [
              el("table", { class: "sim-eq-table" }, [
                el("thead", {}, el("tr", {}, [
                  isZh ? "攻击类型" : "Attack Type",
                  isZh ? "威力 / 50" : "Power / 50",
                  isZh ? "暴击项 (1 + 暴击率)" : "Crit Term (1 + CritRate)",
                  isZh ? "闪避项 (1 - 闪避率)" : "Dodge Term (1 - DodgeRate)",
                ].map((h) => el("th", { text: h })))),
                el("tbody", {}, [
                  el("tr", {}, [
                    el("td", {}, el("strong", { class: "sim-eq-tag", text: isZh ? "普攻 (Direct Attack)" : "Basic Attack" })),
                    el("td", { "data-label": isZh ? "威力 / 50" : "Power / 50", text: isZh ? "固定威力 95（×1.9）" : "Fixed Power 95 (×1.9)" }),
                    el("td", { "data-label": isZh ? "暴击项" : "Crit Term", text: isZh ? "可暴击（2 倍）：按攻方面板 CRIT 算（如 20% 暴击 → ×1.20）" : "Can 2× Crit: uses attacker CRIT (e.g. 20% → ×1.20)" }),
                    el("td", { "data-label": isZh ? "闪避项" : "Dodge Term", text: isZh ? "可被闪避：按目标面板 CRIT 算（如 15% → ×0.85）；攻方戴灵魂之盾必中（×1）" : "Uses defender CRIT (e.g. 15% → ×0.85); Shield of Souls makes it ×1 (0% dodge)" }),
                  ]),
                  el("tr", {}, [
                    el("td", {}, el("strong", { class: "sim-eq-tag", text: isZh ? "主动技能 (Active Skills)" : "Active Skills" })),
                    el("td", { "data-label": isZh ? "威力 / 50" : "Power / 50", text: isZh ? "按技能威力算（如威力 110 → ×2.2）" : "Uses skill Power (e.g. 110 → ×2.2)" }),
                    el("td", { "data-label": isZh ? "暴击项" : "Crit Term", text: isZh ? "常规不暴击（直接按 ×1 算）；极少数特例如 Moku 落叶伏击可 2 倍暴击" : "No crit (simply ×1); rare hits like Moku Fall Back rise can 2× crit" }),
                    el("td", { "data-label": isZh ? "闪避项" : "Dodge Term", text: isZh ? "无视普通闪避（×1）；仅目标穿狐花套会被闪 10%（×0.90），戴灵魂之盾仍必中（×1）" : "Ignores basic dodge (×1); only Foxblossom set dodges 10% (×0.90), bypassed by NoDodge" }),
                  ]),
                ]),
              ]),
            ]),
          ]),
          el("p", {
            class: "sim-formula-micro",
            text: isZh
              ? "※ 其中 A / (A + B) 是攻防折算系数（攻防相等时正好 50%，攻击远高于防御时趋近 100%）。实战单发跳字只会跳「0（闪避）」「基础伤害（向上取整，1 倍）」或「暴击 2 倍」，上述公式算的是长期场均期望。若攻击方中了「致盲」，命中率临时变成 50%；命中后再依次结算减伤、反伤分摊、阿努纳奇面具单手 40% 血封顶与护盾吸收（羊驼盒爆、Trumpy 储伤、爆盾、大脚怪破盾溅射走各自机制）。"
              : "※ A / (A + B) is the ATK-vs-DEF scaling factor (exactly 50% when A = B, approaching 100% when A >> B). Actual hits show 0 (dodge), rounded-up base (1×), or 2× crit; the formula gives long-run average damage. Blind temporarily overrides hit rate to 50%. Post-hit order: DMG Reduce → Reflect split → Anunnaki Mask 40% single-turn cap → Shield/HP.",
          }),
        ]),

        // 2. Effective Attack A & Effective Defense B + 3 Newcomer Examples
        el("div", { class: "sim-formula-sec" }, [
          el("h3", { text: isZh ? "2. 有效攻击 A 与有效防御 B 怎么算？（先加固定值，再乘百分比加算池）" : "2. How Effective ATK (A) & Effective DEF (B) Are Computed (Flat First, Then Additive % Pool)" }),
          el("div", { class: "sim-ab-box" }, [
            el("div", { class: "sim-ab-row" }, [
              el("strong", { class: "sim-ab-key", text: isZh ? "有效攻击 A =" : "Effective A =" }),
              el("code", {
                class: "sim-eq-code inline",
                text: isZh
                  ? "(宠裸攻 + 装备固定攻) × (1 + 词条攻% + 装备攻% + 玩法加成% + 套装/被动/战中加减攻%)"
                  : "(Base Zee ATK + Flat Gear ATK) × (1 + Trait ATK% + Gear ATK% + Mode Bonus% + Set / Passive / Buff ATK%)",
              }),
            ]),
            el("div", { class: "sim-ab-row" }, [
              el("strong", { class: "sim-ab-key", text: isZh ? "有效防御 B =" : "Effective B =" }),
              el("code", {
                class: "sim-eq-code inline",
                text: isZh
                  ? "(宠裸防 + 装备固定防) × (1 + 词条防% + 装备防% + 玩法加成% + 号角防态/战中减防%) × (1 - 穿防率)"
                  : "(Base Zee DEF + Flat Gear DEF) × (1 + Trait DEF% + Gear DEF% + Mode Bonus% + Stance / DEF-Down%) × (1 - Pierce)",
              }),
            ]),
          ]),
          el("ul", { class: "sim-takeaway-list" }, [
            el("li", {
              text: isZh
                ? "【各项来源说明】「宠裸攻/防」由物种、等级与二阶进化（Lv.51+）决定；「词条%」来自 4 词条 Power Up；「玩法加成%」仅在对应模式生效——Heist 攻防中 B 队防守方自带 +20% 全属性，大世界 PvE（如世界 BOSS）中驯兽技能最高 +10% 血攻防，普通公平 PvP 为 0%。"
                : "[Where Each Term Comes From] Base Zee stats scale by species, level & EVO2 (Lv.51+); Trait% is from 4-Trait Power Ups; Mode Bonus% applies only where relevant (+20% Heist Defender bonus for Team B, or up to +10% PvE Taming in open-world/World Boss; 0% in symmetric PvP).",
            }),
            el("li", {
              text: isZh
                ? "【同池加算会稀释 vs 独立乘区】灵魂钉头锤（目标 <50% 血 +60% 攻）、三属性套（帕查火/乌瓦齐水/乌鲁米草，自身 >80% 血 +40% 攻）、号角 Nina Wach'a（攻防交替 +25%）、鸟人套（+10% 攻）、大脚怪面具破盾（全队 +20%/层）全部加算进同一个百分比池（减攻/减防再多也不会低于原属性 5%）；而宝藏武器普攻穿防 25%、暴击 (1 + 暴击率)、灵魂之盾必中 (1 - 闪避率) 与属性克制都是独立乘区，不会被高攻百分比稀释。"
                : "[Additive Dilution vs Independent Multipliers] Mace of Souls (<50% target +60%), Element Sets (Pacha/Uwatsi/Ullumi >80% HP +40%), Nina Wach'a (±25% stance), Bird Set (+10%), and Sasquatch Shatter (+20%/stack) all add into one % pool (debuffs floor at 5%). Treasure 25% basic pierce, Crit (1+CritRate), Shield of Souls (1-DodgeRate), and Element are separate multipliers.",
            }),
            el("li", {
              text: isZh
                ? "【实测核验说明】主干公式与固定 2 倍暴击由满级 Heist 与世界 BOSS 实盘录像反推验证（中性命中误差普遍 ≤ 1 点血）；属性克制（克制 ×1.14 / 中性 ×1.0 / 被克 ×0.88）为地牢实测均值，非官方公开源码。"
                : "[Verification Note] Core A²/(A+B) scaling and 2× crit are reverse-validated from live Lv.99 Heist & World Boss replays (typical error ≤ 1 HP on neutral hits); element factors (1.14× / 1.0× / 0.88×) are empirical dungeon averages, not published game source.",
            }),
          ]),
          el("div", { class: "sim-examples-grid" }, [
            el("div", { class: "sim-ex-card" }, [
              el("strong", { class: "sim-ex-title", text: isZh ? "例子 1 · 普攻怎么算 & 灵魂之盾值多少？" : "Example 1 · Basic Hit & Shield of Souls Value" }),
              el("p", {
                text: isZh
                  ? "双方有效攻防都是 1,000、无克制，攻方暴击 20%、目标暴击（兼普攻闪避）15%。"
                  : "Both sides have 1,000 ATK/DEF (neutral), 20% attacker CRIT, 15% defender CRIT (basic dodge).",
              }),
              el("p", {
                class: "mono sim-ex-math",
                text: isZh
                  ? "基础 = 1000 × 0.5 × 1.9 = 950（跳 0 / 950 / 1,900）\n无灵魂盾期望 = 950 × 1.20 × 0.85 = 969\n戴灵魂盾期望 = 950 × 1.20 × 1 = 1,140（净赚 +17.6%）"
                  : "Base = 1000 × 0.5 × 1.9 = 950 (rolls 0 / 950 / 1,900)\nNo Shield EV = 950 × 1.20 × 0.85 = 969\nWith Shield EV = 950 × 1.20 × 1 = 1,140 (+17.6% gain)",
              }),
            ]),
            el("div", { class: "sim-ex-card" }, [
              el("strong", { class: "sim-ex-title", text: isZh ? "例子 2 · 主动技能克制伤害怎么算？" : "Example 2 · Elemental Active Skill Hit" }),
              el("p", {
                text: isZh
                  ? "同样攻防各 1,000，火打草克制（×1.1435），放一个威力 110 的主动技能（如 Matoka 怒火冲撞），目标未穿狐花套。"
                  : "Same 1,000 ATK/DEF, Fire vs Grass (×1.1435), casting a Power 110 skill (e.g. Matoka Seeing Red) vs non-Foxblossom.",
              }),
              el("p", {
                class: "mono sim-ex-math",
                text: isZh
                  ? "1000 × 0.5 × (110/50) × 1.1435 × 1 × 1 = 1,258\n（常规技能不暴击也不被普闪，稳稳打出 1,258）"
                  : "1000 × 0.5 × (110/50) × 1.1435 × 1 × 1 = 1,258\n(No crit, no basic dodge — steady 1,258 every cast)",
              }),
            ]),
            el("div", { class: "sim-ex-card" }, [
              el("strong", { class: "sim-ex-title", text: isZh ? "例子 3 · 为什么高增伤叠加会「稀释」？" : "Example 3 · Why Additive ATK% Gets Diluted" }),
              el("p", {
                text: isZh
                  ? "同样再多加 +25% 攻击（比如号角攻态），打 1,000 防御目标的无克制普攻基础伤害对比："
                  : "Adding the same +25% ATK (e.g. Nina stance) vs a 1,000 DEF neutral target on basic attack:",
              }),
              el("p", {
                class: "mono sim-ex-math",
                text: isZh
                  ? "0% 增伤起步（A: 1000→1250）：950 → 1,320（+38.9%）\n已有 +100% 时（A: 2000→2250）：2,534 → 2,960（仅 +16.8%）"
                  : "From 0% ATK% (A: 1000→1250): 950 → 1,320 (+38.9%)\nAt +100% ATK% (A: 2000→2250): 2,534 → 2,960 (+16.8% only)",
              }),
            ]),
          ]),
        ]),

        // 3. Live Interactive Single-Hit Expected Damage Calculator
        el("div", { class: "sim-formula-sec sim-calc-box", id: "sim-live-calc" }, [
          el("div", { class: "sim-calc-head" }, [
            el("h3", { style: "margin:0", text: isZh ? "3. 实时单发伤害 & 期望试算器（自动读取下方当前配装与面板）" : "3. Live Single-Hit & Expected Damage Calculator (Synced with Lineups Below)" }),
            el("span", { class: "badge badge-official", text: matchLabel }),
          ]),
          el("div", { class: "sim-calc-controls" }, [
            el("label", { class: "sim-calc-field" }, [el("span", { text: isZh ? "攻击方" : "Attacker" }), atkSel]),
            el("label", { class: "sim-calc-field" }, [el("span", { text: isZh ? "目标" : "Target" }), defSel]),
            el("label", { class: "sim-calc-field" }, [el("span", { text: isZh ? "技能 / 普攻" : "Skill / Basic" }), skillSel]),
            el("label", { class: "sim-calc-field" }, [el("span", { text: isZh ? "战中攻修正" : "Temp ATK" }), tempAtkSel]),
            el("label", { class: "sim-calc-field" }, [el("span", { text: isZh ? "目标防修正" : "Target DEF" }), tempDefSel]),
          ]),
          el("div", { class: "sim-calc-toggles" }, [
            el("label", { class: `sim-calc-chk${hasMace ? " active-gear" : ""}` }, [
              lowChk,
              el("span", {
                text: isZh
                  ? `目标 < 50% 血${hasMace ? "（已戴灵魂锤：激活 +60% 攻）" : "（当前未戴灵魂锤）"}`
                  : `Target < 50% HP${hasMace ? " (Mace equipped: +60% ATK)" : " (no Mace equipped)"}`,
              }),
            ]),
            el("label", { class: "sim-calc-chk" }, [
              blindChk,
              el("span", { text: isZh ? "攻击方致盲（临时 50% 丢失）" : "Attacker Blinded (50% miss)" }),
            ]),
          ]),
          el("div", { class: "sim-calc-kpis" }, [
            el("div", { class: "sim-calc-kpi" }, [
              el("span", { class: "sim-calc-kpi-k", text: isZh ? "普通命中跳字 (1×)" : "Normal Hit (1×)" }),
              el("strong", { class: "sim-calc-kpi-v mono", id: "sim-calc-out-normal", text: fmt(calcRes.normal) }),
              el("small", { class: "sim-calc-kpi-sub", text: isZh ? `攻防系数 A/(A+B) = ${(calcRes.A / Math.max(1, calcRes.A + calcRes.B) * 100).toFixed(1)}%` : `A/(A+B) = ${(calcRes.A / Math.max(1, calcRes.A + calcRes.B) * 100).toFixed(1)}%` }),
            ]),
            el("div", { class: "sim-calc-kpi" }, [
              el("span", { class: "sim-calc-kpi-k", text: isZh ? "暴击命中跳字 (2×)" : "Crit Hit (2×)" }),
              el("strong", { class: "sim-calc-kpi-v mono", id: "sim-calc-out-crit", text: calcRes.canCrit ? fmt(calcRes.critical) : (isZh ? "不可暴击" : "No Crit") }),
              el("small", { class: "sim-calc-kpi-sub", text: calcRes.canCrit ? (isZh ? `攻方暴击率 ${fmtPct(calcRes.critRate, 1)}` : `ATK CRIT ${fmtPct(calcRes.critRate, 1)}`) : (isZh ? "常规技能直伤不暴击" : "Standard skill cannot crit") }),
            ]),
            el("div", { class: "sim-calc-kpi" }, [
              el("span", { class: "sim-calc-kpi-k", text: isZh ? "命中率 / 闪避率" : "Hit / Dodge Rate" }),
              el("strong", { class: "sim-calc-kpi-v mono", id: "sim-calc-out-hitrate", text: `${fmtPct(calcRes.hitRate, 1)} / ${fmtPct(calcRes.dodgeRate, 1)}` }),
              el("small", { class: "sim-calc-kpi-sub", text: dodgeNote }),
            ]),
            el("div", { class: "sim-calc-kpi highlight" }, [
              el("span", { class: "sim-calc-kpi-k", text: isZh ? "融合暴击 & 闪避单手期望" : "Expected DMG (Crit+Dodge)" }),
              el("strong", { class: "sim-calc-kpi-v mono", id: "sim-calc-out-ev", text: `${fmt(Math.round(calcRes.expectedPerTurn))}` }),
              el("small", {
                class: "sim-calc-kpi-sub",
                text: activeSkill.weight
                  ? (isZh ? `单段均值 · ${multiHitAvg.toFixed(1)} 段合计约 ${fmt(Math.round(calcRes.expectedPerTurn * multiHitAvg))}` : `Per hit · ~${fmt(Math.round(calcRes.expectedPerTurn * multiHitAvg))} avg (${multiHitAvg.toFixed(1)} hits)`)
                  : (activeSkill.bounce != null
                      ? (isZh ? "首段期望（后续弹射每段 -15%）" : "First hit EV (bounces -15% each)")
                      : (isZh ? `命中后均伤 ${fmt(Math.round(calcRes.expectedOnHit))}` : `On-hit avg ${fmt(Math.round(calcRes.expectedOnHit))}`)),
              }),
            ]),
          ]),
          el("div", { class: "sim-calc-trace mono" }, [
            el("div", { text: traceLine1 }),
            el("div", { text: traceLine2 }),
          ]),
        ]),
      ]),
    ]);

    formulaWrap.replaceChildren(detailsNode);
  }

  /* ---------- Side Team & Equipment Builders ---------- */
  function buildTraitEditor(traitsArr, onChange) {
    const wrap = el("div", { class: "trait-editor compact" });
    const quickBar = el("div", { class: "trait-quick-row" }, [
      [isZh ? "清零 L0" : "Reset L0", [["none", 0], ["none", 0], ["none", 0], ["none", 0]]],
      ["4×HP L10", [["hp", 10], ["hp", 10], ["hp", 10], ["hp", 10]]],
      ["4×DMG L10", [["dmg", 10], ["dmg", 10], ["dmg", 10], ["dmg", 10]]],
      [isZh ? "3攻1速 L10" : "3ATK+1SPD L10", [["dmg", 10], ["dmg", 10], ["dmg", 10], ["spd", 10]]],
      [isZh ? "2血2防 L10" : "2HP+2DEF L10", [["hp", 10], ["hp", 10], ["def", 10], ["def", 10]]],
      [isZh ? "全升 Lv.20" : "All Lv.20", null],
    ].map(([lbl, preset]) =>
      el("button", {
        type: "button", class: "mini-lv-btn", text: lbl,
        onclick: () => {
          const next = preset
            ? preset.map(([stat, level]) => ({ stat, level }))
            : traitsArr.map((t) => ({ stat: t.stat === "none" ? "dmg" : t.stat, level: 20 }));
          onChange(next);
        },
      })
    ));

    const slotsGrid = el("div", { class: "trait-slots-grid" });
    for (let i = 0; i < 4; i++) {
      const cur = traitsArr[i] || { stat: "none", level: 0 };
      const sel = el("select", { class: "trait-sel", "aria-label": `Trait ${i + 1} Stat` },
        TRAIT_STAT_OPTS.map(([v, t]) => {
          const o = el("option", { value: v, text: t });
          if (cur.stat === v) o.selected = true;
          return o;
        })
      );
      const lvSel = el("select", { class: "trait-lv-sel", "aria-label": `Trait ${i + 1} Level` },
        Array.from({ length: 21 }, (_, lv) => {
          const o = el("option", { value: String(lv), text: `Lv.${lv}` });
          if (Number(cur.level) === lv) o.selected = true;
          return o;
        })
      );
      sel.addEventListener("change", () => {
        const next = cloneTraits(traitsArr);
        next[i].stat = sel.value;
        if (sel.value === "none") next[i].level = 0;
        else if (next[i].level === 0) next[i].level = 10;
        onChange(next);
      });
      lvSel.addEventListener("change", () => {
        const next = cloneTraits(traitsArr);
        next[i].level = Number(lvSel.value);
        if (next[i].level > 0 && next[i].stat === "none") next[i].stat = "hp";
        if (next[i].level === 0) next[i].stat = "none";
        onChange(next);
      });
      slotsGrid.append(el("div", { class: "trait-slot-item" }, [
        el("span", { class: "trait-slot-idx", text: isZh ? `词条${i + 1}` : `#${i + 1}` }),
        sel,
        lvSel,
      ]));
    }
    wrap.append(quickBar, slotsGrid);
    return wrap;
  }

  function renderSideBuilder(sideKey, sideIdx) {
    const sc = state[sideKey];
    const isWb = state.format === "world_boss";
    const size = isWb ? Math.max(1, Math.min(5, state.wbTeamSize)) : (state.format === "5v5" ? 5 : 3);
    sc.team = ensureTeamSize(sc.team, size);
    const teamElems = sc.team.map((u) => (ZEES_BY_ID[u.id] ? ZEES_BY_ID[u.id].element : "Neutral"));
    const gearEval = Engine.evalEquipment(sc.gear, teamElems, SIM);
    const isDefender = !isWb && sideIdx === 1 && state.defenderBonus;
    const tamingPct = isWb ? state.tamingPct : 0;

    const sideTitle = isWb
      ? (isZh ? `单刷车轮战队伍（${sc.team.length} / 5 宠）` : `Solo Relay Team (${sc.team.length} / 5 Zees)`)
      : sideIdx === 0
        ? (isZh ? (state.defenderBonus ? "A 队 · 进攻方" : "A 队（左方）") : (state.defenderBonus ? "Team A · Attacker" : "Team A"))
        : (isZh ? (state.defenderBonus ? "B 队 · 守军 (+20%)" : "B 队（右方）") : (state.defenderBonus ? "Team B · Defender (+20%)" : "Team B"));

    const aiOptions = isWb
      ? [
          ["auto", isZh ? "标准自动（大世界实盘强制自动）" : "Standard Auto (Live Forced Auto)"],
          ["spell", isZh ? "假设性偏好技能（仅供对照）" : "Hypothetical Skill-First (Compare Only)"],
          ["tactical", isZh ? "假设性聪明手操（大世界强制自动，仅供对照）" : "Hypothetical Manual (Live Is Auto-Only)"],
        ]
      : [
          ["auto", AI_LABELS.auto],
          ["spell", AI_LABELS.spell],
          ["focus", AI_LABELS.focus],
          ["tactical", AI_LABELS.tactical],
          ["expectimax", AI_LABELS.expectimax],
        ];
    if (isWb && !aiOptions.some(([v]) => v === sc.ai)) sc.ai = "auto";
    const aiSel = el("select", { class: "sim-select sm", "aria-label": `${sideTitle} AI` }, aiOptions.map(([v, txt]) => {
      const o = el("option", { value: v, text: txt });
      if (sc.ai === v) o.selected = true;
      return o;
    }));
    aiSel.addEventListener("change", () => { sc.ai = aiSel.value; markConfigChanged(); });

    const gearPresetSel = el("select", { class: "sim-select sm", "aria-label": isZh ? "一键配装" : "Gear Preset" }, [
      el("option", { value: "", text: isZh ? "一键套用配装…" : "Quick Gear Set…" }),
      ...SIM.gear_presets.map((gp) => el("option", { value: gp.id, text: isZh ? gp.label_zh : gp.label_en })),
    ]);
    gearPresetSel.addEventListener("change", () => {
      const gp = SIM.gear_presets.find((x) => x.id === gearPresetSel.value);
      if (!gp) return;
      sc.gear = Object.assign({}, gp.slots);
      markConfigChanged();
    });

    // 7-Slot Equipment Grid
    const gearGrid = el("div", { class: "sim-gear-grid" });
    for (const slotMeta of SIM.slots) {
      const slotId = slotMeta.id;
      const curId = sc.gear[slotId] || "";
      const candidates = SIM.equipment.filter((e) => e.slot === slotId);
      const imgSrc = curId ? itemImg(curId) : "";

      const sel = el("select", { class: "sim-gear-sel", "aria-label": `${sideTitle} ${slotMeta.label_en}` }, [
        el("option", { value: "", text: isZh ? "— 空槽 —" : "— Empty —" }),
        ...candidates.map((item) => {
          const statShort = item.stats.map(([st, k, v]) => `${st.toUpperCase()}${v >= 0 ? "+" : ""}${k === "pct" ? Math.round(v * 100) + "%" : v}`).join(" ");
          const label = isZh
            ? `${item.name_zh}${item.name_zh !== item.name_en ? ` (${item.name_en})` : ""}${statShort ? ` · ${statShort}` : ""}`
            : `${item.name_en}${statShort ? ` · ${statShort}` : ""}`;
          const o = el("option", { value: item.id, text: label });
          if (curId === item.id) o.selected = true;
          return o;
        }),
      ]);
      sel.addEventListener("change", () => {
        sc.gear[slotId] = sel.value;
        markConfigChanged();
      });

      gearGrid.append(el("div", { class: "sim-gear-slot" }, [
        el("div", { class: "sim-gear-slot-head" }, [
          imgSrc
            ? el("img", { class: "sim-gear-icon", src: imgSrc, alt: EQ_BY_ID[curId]?.name_en || slotId, width: "26", height: "26", loading: "lazy" })
            : el("span", { class: "sim-gear-empty-icon", text: "◇" }),
          el("span", { class: "sim-gear-label", text: isZh ? slotMeta.label_zh : slotMeta.label_en }),
        ]),
        sel,
      ]));
    }

    // Nina Wach'a stance switch (only shown when Nina is equipped)
    let ninaBar = null;
    if (sc.gear.offhand === "100620000") {
      ninaBar = el("div", { class: "sim-nina-bar" }, [
        el("span", { text: isZh ? "🎺 号角首轮姿态：" : "🎺 Nina Round-1 Stance:" }),
        el("button", {
          type: "button", class: "mini-lv-btn", "aria-pressed": String(sc.ninaStart !== "def"),
          text: isZh ? "首轮 +25% 攻" : "R1 +25% ATK",
          onclick: () => { sc.ninaStart = "dmg"; markConfigChanged(); },
        }),
        el("button", {
          type: "button", class: "mini-lv-btn", "aria-pressed": String(sc.ninaStart === "def"),
          text: isZh ? "首轮 +25% 防" : "R1 +25% DEF",
          onclick: () => { sc.ninaStart = "def"; markConfigChanged(); },
        }),
      ]);
    }

    // Active Set Bonuses & Passives Badges
    const passivePills = [];
    for (const s of gearEval.activeSets) {
      passivePills.push(el("span", { class: "badge badge-official", title: isZh ? s.desc_zh : s.desc_en, text: `✦ ${isZh ? s.name_zh : s.name_en}: ${isZh ? s.desc_zh : s.desc_en}` }));
    }
    for (const w of gearEval.setWarnings) {
      passivePills.push(el("span", { class: "badge badge-warn", text: `⚠️ ${isZh ? w.zh : w.en}` }));
    }
    for (const item of gearEval.wornItems) {
      for (const p of item.passives) {
        passivePills.push(el("span", { class: "badge badge-mono", text: `${isZh ? item.name_zh : item.name_en}: ${isZh ? p.label_zh : p.label_en}` }));
      }
    }

    // Team Quick Level & Traits Bar
    const teamQuickBar = el("div", { class: "sim-team-quick" }, [
      el("span", { class: "filter-label", text: isZh ? "全队等级" : "Team Lv." }),
      ...[50, 51, 60, 99].map((lv) =>
        el("button", {
          type: "button", class: "mini-lv-btn", text: `L${lv}`,
          onclick: () => {
            sc.team.forEach((u) => { u.level = lv; });
            markConfigChanged();
          },
        })
      ),
      el("span", { class: "filter-label", style: "margin-left:.4rem", text: isZh ? "全队词条" : "Team Traits" }),
      ...[
        [isZh ? "清零" : "L0", [["none", 0], ["none", 0], ["none", 0], ["none", 0]]],
        [isZh ? "4血L10" : "4×HP L10", [["hp", 10], ["hp", 10], ["hp", 10], ["hp", 10]]],
        [isZh ? "4攻L10" : "4×DMG L10", [["dmg", 10], ["dmg", 10], ["dmg", 10], ["dmg", 10]]],
      ].map(([lbl, preset]) =>
        el("button", {
          type: "button", class: "mini-lv-btn", text: lbl,
          onclick: () => {
            sc.team.forEach((u) => { u.traits = preset.map(([stat, level]) => ({ stat, level })); });
            markConfigChanged();
          },
        })
      ),
    ]);

    // Roster Cards (1-5 in World Boss, or 3 / 5 in PvP) with Live Equipped Panel
    const rosterList = el("div", { class: "sim-roster-list" });
    sc.team.forEach((slotSpec, rIdx) => {
      const zee = ZEES_BY_ID[slotSpec.id] || ZEES[0];
      const kitInfo = SIM.species_kits[zee.id];
      const panel = Engine.computeUnitPanel(zee, kitInfo, slotSpec.level, slotSpec.traits, gearEval, {
        defenderBonus: isDefender,
        defenderBonusPct: SIM.defender_bonus_pct || 0.2,
        tamingPct,
        ninaStart: sc.ninaStart,
        traitCurve: SIM.trait_levels,
      });
      const color = ELEM_COLORS[zee.element] || "var(--accent)";
      const portraitSrc = zeeImg(zee.id, panel.base.stage);
      const evoName = slotSpec.level >= 51 && zee.evo2 && zee.evo2 !== zee.name ? zee.evo2 : zee.name;
      const activeKit = (slotSpec.level >= 51 || kitInfo.single_stage) ? kitInfo.evo2 : kitInfo.evo1;

      const zeeSel = el("select", { class: "sim-zee-sel", "aria-label": `${sideTitle} Slot ${rIdx + 1} Zee` },
        ZEES.map((z) => {
          const evoSuffix = z.evo2 && z.evo2 !== z.name ? ` → ${z.evo2}` : "";
          const elText = isZh ? ELEM_ZH[z.element] || z.element : z.element;
          const o = el("option", { value: z.id, text: `${z.name}${evoSuffix} [${elText}]` });
          if (z.id === zee.id) o.selected = true;
          return o;
        })
      );
      zeeSel.addEventListener("change", () => {
        slotSpec.id = zeeSel.value;
        markConfigChanged();
      });

      const lvInp = el("input", {
        type: "number", min: "1", max: "99", step: "1", value: String(slotSpec.level),
        class: "sim-lv-input", "aria-label": `${sideTitle} Slot ${rIdx + 1} Level`,
      });
      lvInp.addEventListener("change", () => {
        slotSpec.level = Math.max(1, Math.min(99, Math.round(Number(lvInp.value) || 1)));
        markConfigChanged();
      });

      const fmtDelta = (fin, baseVal, suffix = "") => {
        const d = Math.round((fin - baseVal) * 10) / 10;
        if (Math.abs(d) < 0.05) return "";
        return `${d > 0 ? "+" : ""}${d}${suffix}`;
      };

      const statItems = [
        ["HP", fmt(panel.final.hp), fmtDelta(panel.final.hp, panel.base.hp), `${isZh ? "裸" : "Base"} ${fmt(panel.base.hp)}`],
        ["DMG", fmt(panel.final.openingDmg), fmtDelta(panel.final.openingDmg, panel.base.dmg), `${isZh ? "裸" : "Base"} ${fmt(panel.base.dmg)}`],
        ["DEF", fmt(panel.final.openingDef), fmtDelta(panel.final.openingDef, panel.base.def), `${isZh ? "裸" : "Base"} ${fmt(panel.base.def)}`],
        ["CRIT", fmtPct(panel.final.crt, 1), fmtDelta(Math.round(panel.final.crt * 1000) / 10, Math.round(panel.base.crt * 1000) / 10, "%"), `${isZh ? "裸" : "Base"} ${fmtPct(panel.base.crt, 0)}`],
        ["SPD", String(panel.final.spd), fmtDelta(panel.final.spd, panel.base.spd), `${isZh ? "裸" : "Base"} ${panel.base.spd}`],
      ];

      // Conditional bonus notes on panel
      const condNotes = [];
      if (panel.elemBonusActive) {
        condNotes.push(isZh ? `属性套 >80%HP 已计入 +40% 攻` : `Elem Set >80%HP (+40% ATK incl.)`);
      }
      if (panel.ninaOpenDmg > 0) condNotes.push(isZh ? `号角攻态 +25% 攻已计入` : `Nina +25% ATK incl.`);
      if (panel.ninaOpenDef > 0) condNotes.push(isZh ? `号角防态 +25% 防已计入` : `Nina +25% DEF incl.`);
      if (panel.final.executeDmg != null) {
        condNotes.push(isZh ? `灵魂锤目标<50%血面板攻: ${fmt(panel.final.executeDmg)}` : `Mace <50% target ATK: ${fmt(panel.final.executeDmg)}`);
      }
      if (panel.base.estimated) {
        condNotes.push(isZh ? `Rako 攻防速暂未公布，此处为参考估算值` : `Rako ATK/DEF/SPD not yet published — using estimated values`);
      }

      const breakdownText = [
        `HP: (${panel.base.hp} + ${panel.gearFlat.hp}) × ${(1 + panel.traits.hpPct + panel.gearPct.hp + panel.defenderPct + (panel.tamingPct || 0)).toFixed(3)} = ${panel.final.hp}`,
        `DMG: (${panel.base.dmg} + ${panel.gearFlat.dmg}) × ${(1 + panel.traits.dmgPct + panel.gearPct.dmg + panel.defenderPct + (panel.tamingPct || 0) + panel.birdPct + panel.elemOpeningPct + panel.ninaOpenDmg).toFixed(3)} = ${panel.final.openingDmg}`,
        `DEF: (${panel.base.def} + ${panel.gearFlat.def}) × ${(1 + panel.traits.defPct + panel.gearPct.def + panel.defenderPct + (panel.tamingPct || 0) + panel.ninaOpenDef).toFixed(3)} = ${panel.final.openingDef}`,
        `CRT: ${fmtPct(panel.base.crt, 1)} × (1+${fmtPct(panel.traits.crtPct, 1)}) × ${(1 + panel.gearPct.crt + panel.defenderPct).toFixed(2)} = ${fmtPct(panel.final.crt, 1)}`,
        `SPD: (${panel.base.spd} + ${panel.traits.spdFlat} + ${panel.gearFlat.spd}) × ${(1 + panel.gearPct.spd + panel.defenderPct).toFixed(2)} = ${panel.final.spd}`,
      ];

      const removeSlotBtn = (isWb && sc.team.length > 1)
        ? el("button", {
            type: "button",
            class: "mini-lv-btn sim-slot-del",
            title: isZh ? "移除该出战宠" : "Remove Zee",
            text: "✕",
            onclick: () => {
              sc.team.splice(rIdx, 1);
              state.wbTeamSize = sc.team.length;
              syncFormatVisibility();
              markConfigChanged();
            },
          })
        : null;

      rosterList.append(el("article", { class: "sim-unit-card", style: `border-left-color:${color}` }, [
        el("div", { class: "sim-unit-top" }, [
          portraitSrc ? el("img", { class: "sim-unit-img", src: portraitSrc, alt: evoName, width: "44", height: "44", loading: "lazy" }) : null,
          el("div", { class: "sim-unit-picker" }, [
            el("div", { class: "sim-unit-row" }, [
              el("span", { class: "sim-slot-num", text: isWb && rIdx === 0 ? (isZh ? "首发" : "Lead") : `#${rIdx + 1}` }),
              zeeSel,
              el("label", { class: "sim-lv-wrap" }, [el("span", { text: "Lv" }), lvInp]),
              removeSlotBtn,
            ]),
            el("div", { class: "sim-unit-badges" }, [
              el("span", { class: "badge badge-mono" }, [
                el("span", { class: "elem-dot", style: `background:${color}` }),
                document.createTextNode(isZh ? ELEM_ZH[zee.element] || zee.element : zee.element),
              ]),
              el("span", { class: "badge badge-mono", text: isZh ? ROLE_ZH[zee.role] || zee.role : zee.role }),
              el("span", { class: "badge badge-mono", text: panel.base.stage === "evo2" ? (isZh ? "二阶" : "EVO2") : (isZh ? "一阶" : "EVO1") }),
              panel.base.estimated ? el("span", { class: "badge badge-warn", text: isZh ? "估" : "Est." }) : null,
            ]),
          ]),
        ]),
        el("div", { class: "sim-panel-grid" }, statItems.map(([lbl, val, delta, baseTip]) =>
          el("div", { class: "sim-stat-cell", title: baseTip }, [
            el("span", { class: "sim-stat-k", text: lbl }),
            el("strong", { class: "sim-stat-v", text: val }),
            el("small", { class: `sim-stat-d${delta.startsWith("-") ? " neg" : ""}`, text: delta || baseTip }),
          ])
        )),
        condNotes.length ? el("div", { class: "sim-cond-strip" }, condNotes.map((n) => el("span", { text: n }))) : null,
        el("details", {
          class: "sim-sub-details",
          open: state.openTraits.has(`${sideKey}-${rIdx}`),
          ontoggle: (ev) => {
            const k = `${sideKey}-${rIdx}`;
            if (ev.currentTarget.open) state.openTraits.add(k);
            else state.openTraits.delete(k);
          },
        }, [
          el("summary", {}, [
            el("span", { text: isZh ? "⚡ 4 词条 Power Up" : "⚡ 4-Trait Power Up" }),
            el("span", { class: "badge badge-mono", text: formatTraitBadge(slotSpec.traits) }),
          ]),
          buildTraitEditor(slotSpec.traits, (next) => {
            slotSpec.traits = next;
            state.openTraits.add(`${sideKey}-${rIdx}`);
            markConfigChanged();
          }),
        ]),
        el("details", {
          class: "sim-sub-details",
          open: state.openFormulas.has(`${sideKey}-${rIdx}`),
          ontoggle: (ev) => {
            const k = `${sideKey}-${rIdx}`;
            if (ev.currentTarget.open) state.openFormulas.add(k);
            else state.openFormulas.delete(k);
          },
        }, [
          el("summary", {}, [
            el("span", { text: isZh ? `📊 属性计算明细 & 技能 (${activeKit.length})` : `📊 Stat Breakdown & Skills (${activeKit.length})` }),
          ]),
          el("div", { class: "sim-breakdown-box" }, [
            el("ul", { class: "sim-formula-list" }, breakdownText.map((line) => el("li", { text: line }))),
            el("div", { class: "sim-kit-pills" }, activeKit.map((sk) => {
              const s = SKILLS[sk];
              return el("span", { class: "badge badge-mono", text: `${isZh ? s.name_zh : s.name_en}${s.cd ? ` (CD ${s.cd})` : ""}` });
            })),
          ]),
        ]),
      ]));
    });

    const addSlotBar = (isWb && sc.team.length < 5)
      ? el("div", { class: "sim-wb-add-row" }, [
          el("button", {
            type: "button",
            class: "pill-btn",
            id: "sim-wb-add-btn",
            text: isZh ? `＋ 添加第 ${sc.team.length + 1} 只出战宠（最多 5 只）` : `＋ Add Zee #${sc.team.length + 1} (Up to 5)`,
            onclick: () => setWbTeamSize(sc.team.length + 1),
          }),
        ])
      : null;

    return el("section", { class: `sim-side-card side-${sideIdx === 0 ? "a" : "b"}` }, [
      el("div", { class: "sim-side-head" }, [
        el("div", {}, [
          el("h2", { text: sideTitle }),
          el("p", {
            class: "sim-side-sub",
            text: isWb
              ? (isZh
                  ? `每次 1 只在场单挑 Mulcher · 零回合换宠不占出手 · 驯兽 PvE +${Math.round(tamingPct * 100)}% 已计入面板`
                  : `1 active Zee vs Mulcher · Zero-turn bench swap · Taming +${Math.round(tamingPct * 100)}% included`)
              : (isZh ? "萨满 7 槽装备对全队生效 · 实时联动下方 Zee 面板" : "7-slot Shaman gear applies team-wide · Live stats below"),
          }),
        ]),
        el("div", { class: "sim-side-ctrls" }, [aiSel, gearPresetSel]),
      ]),
      gearGrid,
      ninaBar,
      passivePills.length ? el("div", { class: "sim-passive-strip" }, passivePills) : null,
      teamQuickBar,
      rosterList,
      addSlotBar,
    ]);
  }

  function renderWorldBossCard() {
    const wb = SIM.world_boss || {
      name_zh: "莫彻尔 Mulcher（世界 BOSS）",
      name_en: "Mulcher (World Boss)",
      level: 70, element: "Grass", hp: 120000, atk: 850, def: 300, basic_dodge: 0.15, crit_rate: 0.0,
      moves: {
        fall_season: { name_zh: "落叶季 (Fall Season)", name_en: "Fall Season", power: 50, cadence_zh: "第 1、2 回合（r % 3 ≠ 0）轻伤", cadence_en: "Rounds 1 & 2 (r % 3 != 0) light hit" },
        flatten: { name_zh: "泰山压顶 (Flatten)", name_en: "Flatten", power: 300, cadence_zh: "每第 3 回合（r % 3 == 0）提前 1 回合预告重击（6×）", cadence_en: "Every 3rd round (r % 3 == 0) telegraphed 6× heavy hit" },
      },
    };
    const mvFall = wb.moves.fall_season;
    const mvFlat = wb.moves.flatten;
    return el("section", { class: "sim-side-card side-b sim-wb-boss-card", id: "sim-wb-boss-card" }, [
      el("div", { class: "sim-side-head" }, [
        el("div", {}, [
          el("h2", { text: isZh ? `🌳 ${wb.name_zh}` : `🌳 ${wb.name_en}` }),
          el("p", {
            class: "sim-side-sub",
            text: isZh
              ? "大世界 Lv.70 草系世界首领 · 1.21.2 实盘 200+ 场精准校准参数"
              : "Open-world Lv.70 Grass World Boss · Calibrated from 200+ v1.21.2 live logs",
          }),
        ]),
        el("span", { class: "badge badge-verified", text: isZh ? "实测 0 误差校准" : "Live-Calibrated" }),
      ]),
      el("div", { class: "sim-panel-grid sim-wb-stat-grid" }, [
        [isZh ? "总血量 HP" : "Max HP", fmt(wb.hp), isZh ? "半血斩杀线 60,000" : "Mace <50% at 60,000"],
        [isZh ? "有效攻击 A" : "Effective ATK", fmt(wb.atk), isZh ? "永不暴击 (0%)" : "0% Crit Rate"],
        [isZh ? "有效防御 B" : "Effective DEF", fmt(wb.def), isZh ? "可被减防/穿防" : "DEF-Down works"],
        [isZh ? "普攻闪避" : "Basic Dodge", fmtPct(wb.basic_dodge, 0), isZh ? "技能 0% · 灵魂盾破除" : "0% vs Skills / NoDodge"],
        [isZh ? "属性 / 免疫" : "Element / Immune", isZh ? "草系" : "Grass", isZh ? "火/星界克制 · 免疫眩晕" : "Weak to Fire/Astral · NoStun"],
      ].map(([k, v, sub]) =>
        el("div", { class: "sim-stat-cell" }, [
          el("span", { class: "sim-stat-k", text: k }),
          el("strong", { class: "sim-stat-v", text: v }),
          el("small", { class: "sim-stat-d", text: sub }),
        ])
      )),
      el("div", { class: "sim-wb-box" }, [
        el("h3", { text: isZh ? "⏱️ 确定性 3 回合出招周期（实盘 100% 吻合）" : "⏱️ Deterministic 3-Round Move Cadence (100% Live Verified)" }),
        el("div", { class: "sim-wb-moves" }, [
          el("div", { class: "sim-wb-move" }, [
            el("div", { class: "sim-wb-move-head" }, [
              el("strong", { text: isZh ? `🍂 ${mvFall.name_zh}` : `🍂 ${mvFall.name_en}` }),
              el("span", { class: "badge badge-mono", text: `${isZh ? "威力" : "Power"} ${mvFall.power}` }),
            ]),
            el("p", { text: isZh ? mvFall.cadence_zh : mvFall.cadence_en }),
          ]),
          el("div", { class: "sim-wb-move heavy" }, [
            el("div", { class: "sim-wb-move-head" }, [
              el("strong", { text: isZh ? `💥 ${mvFlat.name_zh}` : `💥 ${mvFlat.name_en}` }),
              el("span", { class: "badge badge-warn", text: `${isZh ? "威力" : "Power"} ${mvFlat.power} (6×)` }),
            ]),
            el("p", { text: isZh ? mvFlat.cadence_zh : mvFlat.cadence_en }),
          ]),
        ]),
      ]),
      el("div", { class: "sim-wb-box" }, [
        el("h3", { text: isZh ? "⚙️ 1.21.2 单刷回合结算链 & 换宠机制" : "⚙️ v1.21.2 Solo Round Order & Zero-Turn Swap" }),
        el("ul", { class: "sim-wb-rules" }, [
          el("li", { text: isZh ? "0️⃣ 回合前零回合换宠：切换替补不消耗出手回合，换入宠当回合立刻攻击。" : "0️⃣ Pre-round zero-turn swap: bench Zee attacks immediately on the same round." }),
          el("li", { text: isZh ? "1️⃣ 回合初结算：主机脉冲 → 吸血先于灼烧 → 灼烧按来源归集跳血（可直接击杀 Boss 免吃反击）。" : "1️⃣ OpeningStatuses: Mainframe pulse → Leech before Burn → Burn ticks (can finish Boss before it moves)." }),
          el("li", { text: isZh ? "2️⃣ 玩家主动出手：100% 先于 Boss 行动；可挂灼烧、致盲（50% 丢失）、减防、减攻；Boss 免疫眩晕/沉默。" : "2️⃣ Player Action: always acts before Boss; Burn, Blind (50% miss), DEF-Down, Weaken work; Stun/Silence immune." }),
          el("li", { text: isZh ? "3️⃣ Boss 出手 & 反伤：不触发自然暴击；反伤与灵魂免死、阿努纳奇 40% 封顶正常生效。" : "3️⃣ Boss Move & Reflect: 0% crit; Reflect, Soulkeeper lethal save & Anunnaki 40% cap apply." }),
        ]),
      ]),
      el("div", { class: "sim-wb-box" }, [
        el("h3", { text: isZh ? "🎁 官方核心掉落亮点（每 30 分钟刷新 · 伤害第一拿箱）" : "🎁 Official Drop Highlights (30m Respawn · Top DMG Box)" }),
        el("p", {
          class: "sim-eq-note",
          text: isZh
            ? "Moku Egg 1.00% · Mulch Pile 召唤物 0.75% · Tentaflora Seed 0.88% · Vulcan's Coal 1.75% · Sunflare/Moonbloom 种子各 ~18%。"
            : "Moku Egg 1.00% · Mulch Pile 0.75% · Tentaflora Seed 0.88% · Vulcan's Coal 1.75% · Sunflare/Moonbloom Seeds ~18% each.",
        }),
      ]),
    ]);
  }

  function renderBuilders() {
    if (state.format === "world_boss") {
      buildersWrap.replaceChildren(
        renderSideBuilder("sideA", 0),
        renderWorldBossCard()
      );
      return;
    }
    buildersWrap.replaceChildren(
      renderSideBuilder("sideA", 0),
      renderSideBuilder("sideB", 1)
    );
  }

  function renderProgressBanner() {
    const p = state.runningProgress;
    if (!p) return;
    resultsWrap.hidden = false;
    const pct = p.total > 0 ? Math.min(100, Math.round((p.done / p.total) * 100)) : 0;
    const sec = ((performance.now() - p.startedAt) / 1000).toFixed(1);
    const bar = el("div", {
      id: "sim-progress-box",
      class: "sim-winbar-box",
      style: "margin-bottom:1rem;padding:1rem;border:1px solid var(--line);border-radius:12px;background:var(--surface)",
    }, [
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:.75rem;flex-wrap:wrap;margin-bottom:.5rem" }, [
        el("strong", {
          id: "sim-progress-label",
          text: p.error
            ? (isZh ? `❌ 后台计算失败：${p.error}` : `❌ Calculation failed: ${p.error}`)
            : p.cancelled
              ? (isZh ? `⏹ 已取消计算（已完成 ${p.done} / ${p.total} 局）` : `⏹ Calculation cancelled (${p.done} / ${p.total} matches completed)`)
              : (isZh
                  ? `🧠 极限思考后台计算中：${p.done} / ${p.total} 局 (${pct}%) · 已用 ${sec}s`
                  : `🧠 Master AI calculating: ${p.done} / ${p.total} (${pct}%) · ${sec}s`),
        }),
        (!p.cancelled && !p.error)
          ? el("button", {
              type: "button",
              id: "sim-cancel-btn",
              class: "mini-lv-btn",
              text: isZh ? "⏹ 取消计算" : "⏹ Cancel",
              onclick: () => cancelActiveRun(),
            })
          : null,
      ]),
      el("div", { style: "height:10px;border-radius:999px;background:var(--line);overflow:hidden" }, [
        el("div", {
          id: "sim-progress-fill",
          style: `height:100%;width:${pct}%;background:${p.cancelled ? "var(--muted)" : "var(--accent)"};transition:width .15s ease`,
        }),
      ]),
    ]);
    if (!state.batchResult) {
      resultsWrap.replaceChildren(bar);
    } else {
      const existing = document.getElementById("sim-progress-box");
      if (existing) existing.replaceWith(bar);
      else resultsWrap.prepend(bar);
    }
  }

  /* ---------- Execute Simulation & Render Results ---------- */
  function executeSimulation(rawCount) {
    stopAutoPlay();
    terminateBatchWorkers();
    terminateReplayWorker();
    state.activeRunId += 1;
    state.activeReplayRunId += 1;
    const myRunId = state.activeRunId;
    const myCfgVer = state.configVersion;

    const cfg = snapshotConfig();
    const useExpectimax = isExpectimaxCfg(cfg);
    const count = Math.max(1, Math.min(useExpectimax ? 100 : 1000, Math.round(Number(rawCount) || 1)));

    if (useExpectimax && !canUseWorker()) {
      state.runningProgress = null;
      resultsWrap.hidden = false;
      resultsWrap.replaceChildren(el("div", {
        class: "alert-banner",
        id: "sim-file-origin-notice",
        text: isZh
          ? "⚠️ 直接双击本地文件打开时，浏览器不允许后台多核计算。为避免页面卡住，「极限思考」请在线上攻略站使用；其他 4 档模式（含聪明手操）可直接本地运行。"
          : "⚠️ Opening this page directly from your disk blocks background calculation. Please use the online site for Master AI; the other 4 modes work offline.",
      }));
      resultsWrap.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (!useExpectimax) {
      state.runningProgress = null;
      const t0 = performance.now();
      const batch = isWorldBossCfg(cfg)
        ? Engine.runWorldBossBatch(cfg, DATA.zees, SIM, ELEMENTS, count, state.seed)
        : Engine.runBatch(cfg, DATA.zees, SIM, ELEMENTS, count, state.seed);
      const elapsedMs = performance.now() - t0;

      state.batchResult = { batch, cfg, elapsedMs };
      state.resultsStale = false;
      state.matchFilter = "all";
      state.matchSort = "index";
      state.matchPage = 0;

      renderBatchResults();
      openMatchReplay(batch.matches[0], cfg);

      resultsWrap.hidden = false;
      replayWrap.hidden = false;
      if (count === 1) {
        replayWrap.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        resultsWrap.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    // Async Web Worker Pool for Bounded Expectimax (zero main-thread freeze)
    const hw = (typeof navigator !== "undefined" && navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : 2;
    const poolSize = Math.max(1, Math.min(4, count, hw));
    const seed0 = Number.isFinite(Number(state.seed)) ? Math.round(Number(state.seed)) : 1000;
    const t0 = performance.now();

    const buckets = Array.from({ length: poolSize }, () => []);
    for (let i = 1; i <= count; i++) {
      buckets[(i - 1) % poolSize].push(i);
    }

    state.runningProgress = { runId: myRunId, done: 0, total: count, workers: poolSize, startedAt: t0, cancelled: false, error: null };
    renderProgressBanner();
    resultsWrap.scrollIntoView({ behavior: "smooth", block: "start" });

    const collected = [];
    let finishedWorkers = 0;
    const workerUrl = getWorkerUrl();

    for (let wIdx = 0; wIdx < poolSize; wIdx++) {
      const worker = new Worker(workerUrl);
      state.batchWorkers.push(worker);
      const myIndices = buckets[wIdx];

      worker.onmessage = (ev) => {
        if (state.activeRunId !== myRunId) return;
        const msg = ev.data;
        if (!msg) return;
        if (msg.type === "ready") {
          worker.postMessage({ type: "runChunk", runId: myRunId, cfg, indices: myIndices, baseSeed: seed0 });
          return;
        }
        if (msg.runId !== myRunId) return;
        if (msg.type === "progress") {
          if (state.runningProgress && state.runningProgress.runId === myRunId) {
            state.runningProgress.done += msg.delta || 1;
            renderProgressBanner();
          }
          return;
        }
        if (msg.type === "chunkDone") {
          for (let k = 0; k < msg.results.length; k++) collected.push(msg.results[k]);
          finishedWorkers += 1;
          if (finishedWorkers === poolSize) {
            terminateBatchWorkers();
            const elapsedMs = performance.now() - t0;
            const batch = Engine.aggregateMatches(collected, seed0);
            state.runningProgress = null;
            state.batchResult = { batch, cfg, elapsedMs };
            state.resultsStale = state.configVersion !== myCfgVer;
            state.matchFilter = "all";
            state.matchSort = "index";
            state.matchPage = 0;
            renderBatchResults();
            resultsWrap.hidden = false;
            replayWrap.hidden = false;
            // Automatically open Match #1 replay asynchronously via Replay Worker!
            openMatchReplay(batch.matches[0], cfg);
          }
          return;
        }
        if (msg.type === "error") {
          terminateBatchWorkers();
          if (state.runningProgress && state.runningProgress.runId === myRunId) {
            state.runningProgress.error = msg.error || "Unknown error";
            renderProgressBanner();
          }
        }
      };

      worker.onerror = (err) => {
        if (state.activeRunId !== myRunId) return;
        terminateBatchWorkers();
        if (state.runningProgress && state.runningProgress.runId === myRunId) {
          state.runningProgress.error = err && err.message ? err.message : "Worker load failed";
          renderProgressBanner();
        }
      };

      worker.postMessage({ type: "init", zees: DATA.zees, sim: SIM, elements: ELEMENTS });
    }
  }

  function renderWorldBossBatchResults(batch, cfg, elapsedMs) {
    const isSingle = batch.count === 1;
    const cPct = Math.round(batch.clearRate * 1000) / 10;
    const wPct = Math.round((batch.wipes / batch.count) * 1000) / 10;
    const tPct = Math.round((batch.timeouts / batch.count) * 1000) / 10;
    const swapLabels = {
      flatten_shield: isZh ? "重击挡刀 + 保帕查" : "Flatten Shield + Pacha",
      pacha_80: isZh ? "保帕查 >80%" : "Keep Pacha >80%",
      none: isZh ? "不主动换宠" : "No Manual Swap",
    };
    const timeNote = elapsedMs >= 1000 ? ` · ${(elapsedMs / 1000).toFixed(1)}s` : "";

    const header = el("div", { class: "sim-sec-head" }, [
      el("div", {}, [
        el("h2", { text: isZh ? (isSingle ? "🌳 单刷世界 BOSS · 单局结果" : `🌳 单刷世界 BOSS 统计（共 ${batch.count} 局）`) : (isSingle ? "🌳 Solo World Boss Result" : `🌳 Solo World Boss Stats (${batch.count} Runs)`) }),
        el("p", {
          class: "sim-side-sub",
          text: isZh
            ? `${batch.teamSize} 宠车轮战 vs Mulcher (120,000 HP) · ${AI_SHORT[cfg.sideA.ai] || cfg.sideA.ai} · ${swapLabels[cfg.wbSwapPolicy] || cfg.wbSwapPolicy} · 驯兽 +${Math.round((cfg.tamingPct || 0) * 100)}% · 编号 ${batch.baseSeed}${timeNote}`
            : `${batch.teamSize}-Zee Relay vs Mulcher (120,000 HP) · ${AI_SHORT[cfg.sideA.ai] || cfg.sideA.ai} · ${swapLabels[cfg.wbSwapPolicy] || cfg.wbSwapPolicy} · Taming +${Math.round((cfg.tamingPct || 0) * 100)}% · Code ${batch.baseSeed}${timeNote}`,
        }),
      ]),
    ]);

    const winBar = el("div", { class: "sim-winbar-box" }, [
      el("div", { class: "sim-winbar-labels" }, [
        el("strong", { class: "side-a-ink", text: `${isZh ? "单刷击杀 Mulcher" : "Solo Clears"}: ${batch.clears} / ${batch.count} (${cPct}%)` }),
        batch.timeouts > 0 ? el("span", { class: "muted-ink", text: `${isZh ? "超时(120R)" : "Timeout"}: ${batch.timeouts} (${tPct}%)` }) : null,
        el("strong", { class: "side-b-ink", text: `${isZh ? "全队阵亡" : "Team Wipes"}: ${batch.wipes} / ${batch.count} (${wPct}%)` }),
      ]),
      el("div", { class: "sim-winbar-track" }, [
        el("div", { class: "sim-winbar-a", style: `width:${cPct}%` }),
        batch.timeouts > 0 ? el("div", { class: "sim-winbar-d", style: `width:${tPct}%` }) : null,
        el("div", { class: "sim-winbar-b", style: `width:${wPct}%` }),
      ]),
    ]);

    const kpis = el("div", { class: "sim-kpi-grid" }, [
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "单刷通关率" : "Solo Clear Rate" }),
        el("div", { class: "kpi-val side-a-ink", text: `${cPct}%` }),
        el("div", {
          class: "kpi-sub",
          text: isSingle
            ? (batch.clears ? (isZh ? `击杀成功 · 存活 ${batch.avgAliveOnClear.toFixed(0)}/${batch.teamSize}` : `Cleared · ${batch.avgAliveOnClear.toFixed(0)}/${batch.teamSize} alive`) : (isZh ? `Boss 残血 ${fmt(batch.avgBossRemHp)}` : `Boss left ${fmt(batch.avgBossRemHp)} HP`))
            : (isZh ? `波动范围 ${fmtPct(batch.ciClear[0], 1)}–${fmtPct(batch.ciClear[1], 1)} · 场均阵亡 ${batch.avgDeaths.toFixed(2)}` : `Range ${fmtPct(batch.ciClear[0], 1)}–${fmtPct(batch.ciClear[1], 1)} · Avg KO ${batch.avgDeaths.toFixed(2)}`),
        }),
      ]),
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "平均击杀回合" : "Avg Clear Rounds" }),
        el("div", { class: "kpi-val", text: batch.clears ? `${batch.avgClearRounds.toFixed(1)} R` : "—" }),
        el("div", {
          class: "kpi-sub",
          text: batch.clears
            ? (isZh ? `范围 ${batch.minClearRounds}–${batch.maxClearRounds}R · 灼烧终结 ${fmtPct(batch.burnKillRate, 0)}` : `Range ${batch.minClearRounds}–${batch.maxClearRounds}R · Burn KO ${fmtPct(batch.burnKillRate, 0)}`)
            : (isZh ? `场均坚持 ${batch.avgRounds.toFixed(1)}R · Boss 剩 ${fmt(batch.avgBossRemHp)} HP` : `Survived ${batch.avgRounds.toFixed(1)}R · Boss left ${fmt(batch.avgBossRemHp)}`),
        }),
      ]),
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "场均回合 DPS" : "Avg DPS / Round" }),
        el("div", { class: "kpi-val", text: `${fmt(batch.avgDpsPerRound)}/R` }),
        el("div", {
          class: "kpi-sub",
          text: isZh
            ? `直伤 ${fmt(batch.avgDirectDmg)} · 灼烧 ${fmt(batch.avgBurnDmg)}${batch.avgReflectDmg ? ` · 反伤 ${fmt(batch.avgReflectDmg)}` : ""}`
            : `Direct ${fmt(batch.avgDirectDmg)} · Burn ${fmt(batch.avgBurnDmg)}${batch.avgReflectDmg ? ` · Refl ${fmt(batch.avgReflectDmg)}` : ""}`,
        }),
      ]),
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "帕查 >80% 覆盖 / 换宠" : "Pacha >80% / Swaps" }),
        el("div", { class: "kpi-val", text: batch.pachaCoverage != null ? fmtPct(batch.pachaCoverage, 0) : `${batch.avgSwaps.toFixed(1)}×` }),
        el("div", {
          class: "kpi-sub",
          text: batch.pachaCoverage != null
            ? (isZh ? `场均零回合换宠 ${batch.avgSwaps.toFixed(1)} 次 · 场均总伤 ${fmt(batch.avgTotalDmg)}` : `Avg ${batch.avgSwaps.toFixed(1)} swaps · Total DMG ${fmt(batch.avgTotalDmg)}`)
            : (isZh ? `未穿帕查套 · 场均总伤 ${fmt(batch.avgTotalDmg)}` : `No Pacha Set · Total DMG ${fmt(batch.avgTotalDmg)}`),
        }),
      ]),
    ]);

    const unitTable = el("details", { class: "sim-panel-details", open: true }, [
      el("summary", { text: isZh ? "📈 各出战宠贡献（按来源精准归集灼烧 · 出战回合 / 均伤 / 直伤 / 灼烧 / 承伤 / 治疗 / 存活率）" : "📈 Per-Zee World Boss Telemetry (Source-Attributed Burn / Direct / Taken / Heal / Survival)" }),
      el("div", { class: "table-scroll", style: "margin-top:.6rem" }, [
        el("table", { class: "sim-table" }, [
          el("thead", {}, el("tr", {}, [
            isZh ? "槽位 / Zee" : "Slot / Zee",
            isZh ? "出战回合" : "Active R",
            isZh ? "场均总伤" : "Avg Total",
            isZh ? "直伤" : "Direct",
            isZh ? "灼烧 (归源)" : "Burn (Own)",
            isZh ? "在场 DPS" : "Active DPS",
            isZh ? "承伤 / 治疗" : "Taken / Heal",
            isZh ? "存活率" : "Survival",
          ].map((h) => el("th", { text: h })))),
          el("tbody", {}, batch.unitStats.map((u, i) => {
            const src = zeeImg(u.id, u.stage);
            return el("tr", {}, [
              el("td", {}, el("div", { class: "sim-unit-cell" }, [
                el("span", { class: "sim-side-dot a", text: String(i + 1) }),
                src ? el("img", { src, alt: u.name, width: "24", height: "24", class: "sim-mini-img" }) : null,
                el("strong", { text: `${u.name} (L${u.level})` }),
              ])),
              el("td", { class: "mono", text: `${u.avgRoundsActive.toFixed(1)}R` }),
              el("td", { class: "mono", text: fmt(u.avgDmg) }),
              el("td", { class: "mono", text: fmt(u.avgDirectDmg) }),
              el("td", { class: "mono", text: fmt(u.avgBurnDmg) }),
              el("td", { class: "mono", text: `${fmt(u.avgDpsWhenActive)}/R` }),
              el("td", { class: "mono", text: `${fmt(u.avgTaken)} / +${fmt(u.avgHeal)}` }),
              el("td", { class: "mono", text: fmtPct(u.survivalRate, 0) }),
            ]);
          })),
        ]),
      ]),
    ]);

    const staleBanner = state.resultsStale
      ? el("div", {
          class: "alert-banner",
          style: "margin-top:0;margin-bottom:.85rem",
          text: isZh
            ? "⚠️ 当前阵容、装备或换宠策略已改动，下方显示的是上一次模拟的旧结果；请重新运行模拟。"
            : "⚠️ Lineup, gear, or swap policy changed since this run—run again to refresh.",
        })
      : null;
    const matchExplorer = el("div", { class: "sim-match-explorer", id: "sim-match-list" });
    resultsWrap.replaceChildren(staleBanner || "", header, winBar, kpis, unitTable, matchExplorer);
    renderMatchExplorer();
  }

  function renderBatchResults() {
    if (!state.batchResult) return;
    const { batch, cfg, elapsedMs } = state.batchResult;
    if (batch.mode === "world_boss") {
      renderWorldBossBatchResults(batch, cfg, elapsedMs);
      return;
    }
    const isSingle = batch.count === 1;
    const aPct = Math.round(batch.winRateA * 1000) / 10;
    const bPct = Math.round(batch.winRateB * 1000) / 10;
    const dPct = Math.round(batch.drawRate * 1000) / 10;

    const timeNote = elapsedMs >= 1000
      ? (isZh ? ` · 用时 ${(elapsedMs / 1000).toFixed(1)}s` : ` · ${(elapsedMs / 1000).toFixed(1)}s`)
      : "";
    const aiModeTag = `A: ${AI_SHORT[cfg.sideA.ai] || cfg.sideA.ai} vs B: ${AI_SHORT[cfg.sideB.ai] || cfg.sideB.ai}`;
    const header = el("div", { class: "sim-sec-head" }, [
      el("div", {}, [
        el("h2", { text: isZh ? (isSingle ? "单局模拟结果" : `批量模拟统计（共 ${batch.count} 局）`) : (isSingle ? "Single Match Result" : `Batch Statistics (${batch.count} Matches)`) }),
        el("p", {
          class: "sim-side-sub",
          text: isZh
            ? `${cfg.format} · ${aiModeTag} · ${cfg.defenderBonus ? "Heist 攻防 (B 队 +20%)" : "公平 PvP"} · ${cfg.speedTie === "sideA" ? "同速 A 队先手" : cfg.speedTie === "sideB" ? "同速 B 队先手" : "同速随机先手"} · 对局编号 ${batch.baseSeed}${timeNote}`
            : `${cfg.format} · ${aiModeTag} · ${cfg.defenderBonus ? "Heist (Team B +20%)" : "Symmetric PvP"} · ${cfg.speedTie === "sideA" ? "Speed Tie: Team A" : cfg.speedTie === "sideB" ? "Speed Tie: Team B" : "Speed Tie: Random"} · Code ${batch.baseSeed}${timeNote}`,
        }),
      ]),
    ]);

    // Tug-of-war Win Rate Bar
    const winBar = el("div", { class: "sim-winbar-box" }, [
      el("div", { class: "sim-winbar-labels" }, [
        el("strong", { class: "side-a-ink", text: `${isZh ? "A 队胜" : "Team A Wins"}: ${batch.winsA} / ${batch.count} (${aPct}%)` }),
        batch.draws > 0 ? el("span", { class: "muted-ink", text: `${isZh ? "平局" : "Draws"}: ${batch.draws} (${dPct}%)` }) : null,
        el("strong", { class: "side-b-ink", text: `${isZh ? "B 队胜" : "Team B Wins"}: ${batch.winsB} / ${batch.count} (${bPct}%)` }),
      ]),
      el("div", { class: "sim-winbar-track" }, [
        el("div", { class: "sim-winbar-a", style: `width:${aPct}%` }),
        batch.draws > 0 ? el("div", { class: "sim-winbar-d", style: `width:${dPct}%` }) : null,
        el("div", { class: "sim-winbar-b", style: `width:${bPct}%` }),
      ]),
    ]);

    const kpis = el("div", { class: "sim-kpi-grid" }, [
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "A 队胜率" : "Team A Win Rate" }),
        el("div", { class: "kpi-val side-a-ink", text: `${aPct}%` }),
        el("div", { class: "kpi-sub", text: isSingle ? (batch.winsA ? (isZh ? "本局获胜" : "Winner") : (isZh ? "本局落败" : "Defeated")) : (isZh ? `波动范围约 ${fmtPct(batch.ciA[0], 1)}–${fmtPct(batch.ciA[1], 1)}` : `Est. range: ${fmtPct(batch.ciA[0], 1)}–${fmtPct(batch.ciA[1], 1)}`) }),
      ]),
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "B 队胜率" : "Team B Win Rate" }),
        el("div", { class: "kpi-val side-b-ink", text: `${bPct}%` }),
        el("div", { class: "kpi-sub", text: isSingle ? (batch.winsB ? (isZh ? "本局获胜" : "Winner") : (isZh ? "本局落败" : "Defeated")) : (isZh ? `波动范围约 ${fmtPct(batch.ciB[0], 1)}–${fmtPct(batch.ciB[1], 1)}` : `Est. range: ${fmtPct(batch.ciB[0], 1)}–${fmtPct(batch.ciB[1], 1)}`) }),
      ]),
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "平均回合 / 手数" : "Avg Rounds / Turns" }),
        el("div", { class: "kpi-val", text: `${batch.avgRounds.toFixed(1)}R · ${batch.avgTurns.toFixed(1)}T` }),
        el("div", { class: "kpi-sub", text: isZh ? `最短 ${batch.minTurns} 手 · 最长 ${batch.maxTurns} 手` : `Range: ${batch.minTurns}–${batch.maxTurns} turns` }),
      ]),
      el("div", { class: "kpi-card" }, [
        el("div", { class: "kpi-label", text: isZh ? "胜场平均剩余" : "Avg Winning Margin" }),
        el("div", { class: "kpi-val", text: batch.winsA >= batch.winsB ? `${batch.avgAliveOnWinA.toFixed(1)} / ${cfg.format === "5v5" ? 5 : 3}` : `${batch.avgAliveOnWinB.toFixed(1)} / ${cfg.format === "5v5" ? 5 : 3}` }),
        el("div", {
          class: "kpi-sub",
          text: isZh
            ? `A胜剩 ${batch.avgHpPctOnWinA.toFixed(0)}% HP · B胜剩 ${batch.avgHpPctOnWinB.toFixed(0)}% HP`
            : `A win ${batch.avgHpPctOnWinA.toFixed(0)}% HP · B win ${batch.avgHpPctOnWinB.toFixed(0)}% HP`,
        }),
      ]),
    ]);

    // Per-Zee Telemetry Table
    const unitTable = el("details", { class: "sim-panel-details", open: true }, [
      el("summary", { text: isZh ? "📈 全员场均战斗贡献（伤害 / 承伤 / 治疗 / 护盾 / 击杀 / 存活率）" : "📈 Per-Zee Average Stats (DMG / Taken / Heal / Shield / Kills / Survival)" }),
      el("div", { class: "table-scroll", style: "margin-top:.6rem" }, [
        el("table", { class: "sim-table" }, [
          el("thead", {}, el("tr", {}, [
            isZh ? "阵营 / Zee" : "Side / Zee",
            isZh ? "场均输出" : "Avg DMG",
            isZh ? "场均承伤" : "Avg Taken",
            isZh ? "场均治疗" : "Avg Heal",
            isZh ? "场均护盾" : "Avg Shield",
            isZh ? "场均击杀" : "Avg Kills",
            isZh ? "存活率" : "Survival",
          ].map((h) => el("th", { text: h })))),
          el("tbody", {}, batch.unitStats.map((u) => {
            const src = zeeImg(u.id, u.stage);
            return el("tr", {}, [
              el("td", {}, el("div", { class: "sim-unit-cell" }, [
                el("span", { class: `sim-side-dot ${u.side === 0 ? "a" : "b"}`, text: u.side === 0 ? "A" : "B" }),
                src ? el("img", { src, alt: u.name, width: "24", height: "24", class: "sim-mini-img" }) : null,
                el("strong", { text: `${u.name} (L${u.level})` }),
              ])),
              el("td", { class: "mono", text: fmt(u.avgDmg) }),
              el("td", { class: "mono", text: fmt(u.avgTaken) }),
              el("td", { class: "mono", text: fmt(u.avgHeal) }),
              el("td", { class: "mono", text: fmt(u.avgShield) }),
              el("td", { class: "mono", text: u.avgKills.toFixed(2) }),
              el("td", { class: "mono", text: fmtPct(u.survivalRate, 0) }),
            ]);
          })),
        ]),
      ]),
    ]);

    // Match List Explorer (only needed when count > 1, or compact for count === 1)
    const staleBanner = state.resultsStale
      ? el("div", {
          class: "alert-banner",
          style: "margin-top:0;margin-bottom:.85rem",
          text: isZh
            ? "⚠️ 当前阵容、装备或规则已改动，下方显示的是上一次模拟的旧结果；请重新点击「运行单局模拟」或「批量模拟」。"
            : "⚠️ Lineup, gear, or rules changed since this run—results below are from the previous configuration. Run again to refresh.",
        })
      : null;
    const matchExplorer = el("div", { class: "sim-match-explorer", id: "sim-match-list" });
    resultsWrap.replaceChildren(staleBanner || "", header, winBar, kpis, unitTable, matchExplorer);
    renderMatchExplorer();
  }

  function renderMatchExplorer() {
    const box = document.getElementById("sim-match-list");
    if (!box || !state.batchResult) return;
    const { batch, cfg } = state.batchResult;
    if (batch.count <= 1) {
      box.hidden = true;
      return;
    }
    box.hidden = false;

    let rows = batch.matches.filter((m) => {
      if (state.matchFilter === "a") return m.winner === 1;
      if (state.matchFilter === "b") return m.winner === -1;
      if (state.matchFilter === "draw") return m.winner === 0;
      return true;
    });
    if (state.matchSort === "short") rows = rows.slice().sort((x, y) => x.turns - y.turns || x.index - y.index);
    else if (state.matchSort === "long") rows = rows.slice().sort((x, y) => y.turns - x.turns || x.index - y.index);

    const perPage = 20;
    const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
    state.matchPage = Math.max(0, Math.min(state.matchPage, totalPages - 1));
    const slice = rows.slice(state.matchPage * perPage, (state.matchPage + 1) * perPage);

    const isWb = batch.mode === "world_boss";
    const filterRow = el("div", { class: "sim-explorer-bar" }, [
      el("h3", { style: "margin:0;font-size:1rem", text: isZh ? `全部局次明细（点击任意一局查看完整战斗日志）` : `All ${batch.count} Matches (Click any match to inspect full battle log)` }),
      el("div", { class: "sim-group" }, [
        ...([
          ["all", isZh ? `全部 (${batch.count})` : `All (${batch.count})`],
          ["a", isWb ? (isZh ? `通关 (${batch.clears})` : `Clears (${batch.clears})`) : (isZh ? `A 胜 (${batch.winsA})` : `A Wins (${batch.winsA})`)],
          ["b", isWb ? (isZh ? `团灭 (${batch.wipes})` : `Wipes (${batch.wipes})`) : (isZh ? `B 胜 (${batch.winsB})` : `B Wins (${batch.winsB})`)],
          ...((isWb ? batch.timeouts : batch.draws) ? [["draw", isWb ? (isZh ? `超时 (${batch.timeouts})` : `Timeout (${batch.timeouts})`) : (isZh ? `平局 (${batch.draws})` : `Draws (${batch.draws})`)]] : []),
        ].map(([k, lbl]) =>
          el("button", {
            type: "button", class: "mini-lv-btn", "aria-pressed": String(state.matchFilter === k), text: lbl,
            onclick: () => { state.matchFilter = k; state.matchPage = 0; renderMatchExplorer(); },
          })
        )),
        el("select", {
          class: "sim-select sm",
          "aria-label": isZh ? "排序方式" : "Sort Matches",
          onchange: (ev) => { state.matchSort = ev.target.value; state.matchPage = 0; renderMatchExplorer(); },
        }, [
          ["index", isZh ? "按局次顺序" : "Match Order"],
          ["short", isWb ? (isZh ? "最快击杀优先" : "Fastest First") : (isZh ? "最短对局优先" : "Shortest First")],
          ["long", isWb ? (isZh ? "最久鏖战优先" : "Longest First") : (isZh ? "最长鏖战优先" : "Longest First")],
        ].map(([v, t]) => {
          const o = el("option", { value: v, text: t });
          if (state.matchSort === v) o.selected = true;
          return o;
        })),
      ]),
    ]);

    const tbl = isWb
      ? el("div", { class: "table-scroll", style: "margin-top:.6rem" }, [
          el("table", { class: "sim-table sim-match-table" }, [
            el("thead", {}, el("tr", {}, [
              isZh ? "局次" : "Run",
              isZh ? "结果" : "Result",
              isZh ? "回合数" : "Rounds",
              isZh ? "存活 / 换宠" : "Alive / Swaps",
              isZh ? "场均 DPS" : "DPS / R",
              isZh ? "Boss 剩余 / 终结" : "Boss Left / Finish",
              isZh ? "操作" : "Action",
            ].map((h) => el("th", { text: h })))),
            el("tbody", {}, slice.map((m) => {
              const active = state.activeMatchIndex === m.index;
              const badgeCls = m.winner === 1 ? "verdict-a" : m.winner === -1 ? "verdict-b" : "verdict-d";
              const badgeTxt = m.winner === 1 ? (isZh ? "击杀通关" : "Cleared") : m.winner === -1 ? (isZh ? "全队阵亡" : "Wiped") : (isZh ? "超时" : "Timeout");
              const finNote = m.winner === 1
                ? (m.killPhase === "burn_opening" ? (isZh ? "🔥 回合初灼烧收尾" : "🔥 Burn Finish") : m.killPhase === "reflect" ? (isZh ? "🪞 反伤收尾" : "🪞 Reflect Finish") : (isZh ? "⚔️ 主动技能击杀" : "⚔️ Active Kill"))
                : `${fmt(m.bossRemainingHp)} / ${fmt(m.bossMaxHp)}`;
              return el("tr", {
                class: active ? "active-match-row" : "",
                onclick: () => {
                  openMatchReplay(m, cfg);
                  replayWrap.scrollIntoView({ behavior: "smooth", block: "start" });
                },
              }, [
                el("td", { class: "mono", text: `#${m.index}` }),
                el("td", {}, el("span", { class: `sim-verdict ${badgeCls}`, text: badgeTxt })),
                el("td", { class: "mono", text: `${m.rounds}R` }),
                el("td", { class: "mono", text: `${m.aliveAtEnd}/${m.teamSize} · 🔄${m.swaps}` }),
                el("td", { class: "mono", text: `${fmt(m.dpsPerRound)}/R` }),
                el("td", { text: finNote }),
                el("td", {}, el("button", {
                  type: "button", class: "mini-lv-btn",
                  text: active ? (isZh ? "正在查看" : "Viewing") : (isZh ? "📖 战报" : "📖 Log"),
                })),
              ]);
            })),
          ]),
        ])
      : el("div", { class: "table-scroll", style: "margin-top:.6rem" }, [
      el("table", { class: "sim-table sim-match-table" }, [
        el("thead", {}, el("tr", {}, [
          isZh ? "局次" : "Match",
          isZh ? "胜负" : "Result",
          isZh ? "回合 / 手数" : "Rounds / Turns",
          isZh ? "A 队终局" : "Team A End",
          isZh ? "B 队终局" : "Team B End",
          isZh ? "对局高光" : "Highlights",
          isZh ? "操作" : "Action",
        ].map((h) => el("th", { text: h })))),
        el("tbody", {}, slice.map((m) => {
          const active = state.activeMatchIndex === m.index;
          const badgeCls = m.winner === 1 ? "verdict-a" : m.winner === -1 ? "verdict-b" : "verdict-d";
          const badgeTxt = m.winner === 1 ? (isZh ? "A 队胜" : "Team A") : m.winner === -1 ? (isZh ? "B 队胜" : "Team B") : (isZh ? "平局" : "Draw");
          const hl = [];
          if (m.highlights.lethalSaves) hl.push(isZh ? `👼免死×${m.highlights.lethalSaves}` : `Save×${m.highlights.lethalSaves}`);
          if (m.highlights.shatters) hl.push(isZh ? `💥破盾×${m.highlights.shatters}` : `Shatter×${m.highlights.shatters}`);
          if (m.highlights.crits) hl.push(isZh ? `⚡暴击×${m.highlights.crits}` : `Crit×${m.highlights.crits}`);
          return el("tr", {
            class: active ? "active-match-row" : "",
            onclick: () => {
              openMatchReplay(m, cfg);
              replayWrap.scrollIntoView({ behavior: "smooth", block: "start" });
            },
          }, [
            el("td", { class: "mono", text: `#${m.index}` }),
            el("td", {}, el("span", { class: `sim-verdict ${badgeCls}`, text: badgeTxt })),
            el("td", { class: "mono", text: `${m.rounds}R · ${m.turns}T` }),
            el("td", { class: "mono", text: `${m.aAlive}/${m.aTotal} (${m.aHpPct}%)` }),
            el("td", { class: "mono", text: `${m.bAlive}/${m.bTotal} (${m.bHpPct}%)` }),
            el("td", { text: hl.join(" · ") || "—" }),
            el("td", {}, el("button", {
              type: "button", class: "mini-lv-btn",
              text: active ? (isZh ? "正在查看" : "Viewing") : (isZh ? "📖 战报" : "📖 Log"),
            })),
          ]);
        })),
      ]),
    ]);

    const pager = totalPages > 1 ? el("div", { class: "sim-pager" }, [
      el("button", { type: "button", class: "mini-lv-btn", disabled: state.matchPage === 0, text: isZh ? "◀ 上一页" : "◀ Prev", onclick: () => { state.matchPage -= 1; renderMatchExplorer(); } }),
      el("span", { class: "mono", text: `${state.matchPage + 1} / ${totalPages}` }),
      el("button", { type: "button", class: "mini-lv-btn", disabled: state.matchPage >= totalPages - 1, text: isZh ? "下一页 ▶" : "Next ▶", onclick: () => { state.matchPage += 1; renderMatchExplorer(); } }),
    ]) : null;

    box.replaceChildren(filterRow, tbl, pager || "");
  }

  /* ---------- Friendly Battle Log Viewer & Interactive Replay ---------- */
  function openMatchReplay(matchSummary, cfg) {
    stopAutoPlay();
    terminateReplayWorker();
    state.activeReplayRunId += 1;
    const myReplayRunId = state.activeReplayRunId;
    state.activeMatchIndex = matchSummary.index;
    renderMatchExplorer();

    if (isExpectimaxCfg(cfg) && canUseWorker()) {
      replayWrap.hidden = false;
      replayWrap.replaceChildren(el("div", {
        id: "sim-replay-loading",
        class: "alert-banner info",
        text: isZh
          ? `⏳ 正在后台生成第 #${matchSummary.index} 局（编号 ${matchSummary.seed}）完整逐手战报，页面保持流畅可操作…`
          : `⏳ Generating Match #${matchSummary.index} (Code ${matchSummary.seed}) turn-by-turn replay in the background…`,
      }));

      const worker = new Worker(getWorkerUrl());
      state.replayWorker = worker;
      worker.onmessage = (ev) => {
        if (state.activeReplayRunId !== myReplayRunId) return;
        const msg = ev.data;
        if (!msg) return;
        if (msg.type === "ready") {
          worker.postMessage({
            type: "replay",
            runId: myReplayRunId,
            matchIndex: matchSummary.index,
            seed: matchSummary.seed,
            cfg,
          });
          return;
        }
        if (msg.runId !== myReplayRunId) return;
        if (msg.type === "replayDone") {
          terminateReplayWorker();
          state.activeReplay = { matchIndex: msg.matchIndex, replay: msg.replay, cfg };
          state.replayStep = msg.replay.log.length - 1;
          state.logFilter = "all";
          state.logUnitFilter = "all";
          renderReplayViewer();
          return;
        }
        if (msg.type === "error") {
          terminateReplayWorker();
          replayWrap.replaceChildren(el("div", {
            class: "alert-banner",
            text: isZh ? `❌ 战报回放生成失败：${msg.error}` : `❌ Replay failed: ${msg.error}`,
          }));
        }
      };
      worker.onerror = (err) => {
        if (state.activeReplayRunId !== myReplayRunId) return;
        terminateReplayWorker();
        replayWrap.replaceChildren(el("div", {
          class: "alert-banner",
          text: isZh ? `❌ 战报回放生成失败，请重试` : `❌ Replay failed, please try again`,
        }));
      };
      worker.postMessage({ type: "init", zees: DATA.zees, sim: SIM, elements: ELEMENTS });
      return;
    }

    const replay = isWorldBossCfg(cfg)
      ? Engine.simulateWorldBossMatch(cfg, DATA.zees, SIM, ELEMENTS, { seed: matchSummary.seed, recordLog: true })
      : Engine.simulateMatch(cfg, DATA.zees, SIM, ELEMENTS, { seed: matchSummary.seed, recordLog: true });
    state.activeReplay = { matchIndex: matchSummary.index, replay, cfg };
    state.replayStep = replay.log.length - 1;
    state.logFilter = "all";
    state.logUnitFilter = "all";
    renderReplayViewer();
  }

  function formatEventChip(evt, units) {
    const uName = (idx) => (idx != null && units[idx] ? `${units[idx].id === "mulcher" ? "BOSS" : (units[idx].side === 0 ? "A" : "B")}·${units[idx].name}` : "");
    switch (evt.type) {
      case "wb_swap": {
        const reasonMap = {
          pacha_80: isZh ? "保帕查>80%" : "Keep Pacha >80%",
          flatten_shield: isZh ? "重击挡刀" : "Flatten Shield",
          flatten_return: isZh ? "主C返场" : "Carry Return",
          ko_replace: isZh ? "阵亡替补" : "KO Replace",
        };
        return {
          cls: "ev-save",
          highlight: true,
          text: `🔄 ${isZh ? "零回合换宠" : "0-Turn Swap"}: ${uName(evt.from)} → ${uName(evt.to)} (${reasonMap[evt.reason] || evt.reason})`,
        };
      }
      case "wb_boss_cast":
        return {
          cls: evt.move === "flatten" ? "ev-crit" : "ev-warn",
          highlight: evt.move === "flatten",
          text: evt.move === "flatten"
            ? (isZh ? `💥 Mulcher 施放泰山压顶 (Flatten · 威力300) → ${uName(evt.target)}` : `💥 Mulcher casts Flatten (Pwr 300) → ${uName(evt.target)}`)
            : (isZh ? `🍂 Mulcher 施放落叶季 (Fall Season · 威力50) → ${uName(evt.target)}` : `🍂 Mulcher casts Fall Season (Pwr 50) → ${uName(evt.target)}`),
        };
      case "wb_telegraph":
        return {
          cls: "ev-warn",
          highlight: true,
          text: isZh ? `⚠️ 红圈预告：第 ${evt.round} 回合将施放 Flatten 重击！` : `⚠️ Telegraph: Flatten heavy slam incoming on Round ${evt.round}!`,
        };
      case "hit": {
        const badges = [];
        if (evt.crit) badges.push(isZh ? "💥暴击" : "💥CRIT");
        if (evt.match === "strong") badges.push(isZh ? "↑克制" : "↑Strong");
        if (evt.match === "weak") badges.push(isZh ? "↓逆克" : "↓Weak");
        if (evt.shieldAbsorbed > 0) badges.push(isZh ? `盾挡${fmt(evt.shieldAbsorbed)}` : `Shield ${fmt(evt.shieldAbsorbed)}`);
        return {
          cls: evt.crit ? "ev-crit" : "ev-dmg",
          highlight: evt.crit,
          text: `🎯 ${uName(evt.target)} -${fmt(evt.damage)}${badges.length ? ` (${badges.join(" · ")})` : ""}`,
        };
      }
      case "avoided": {
        const rMap = {
          blind: isZh ? "致盲未命中" : "Blind Miss",
          dodge: isZh ? "自然闪避" : "Dodged",
          ability_dodge: isZh ? "狐花技能闪避" : "Ability Dodge",
          stealth: isZh ? "潜行规避" : "Stealth Evade",
          protected: isZh ? "保护免伤" : "Protected",
        };
        return { cls: "ev-dodge", highlight: false, text: `💨 ${uName(evt.target)} ${rMap[evt.reason] || evt.reason}` };
      }
      case "blocked":
        return { cls: "ev-shield", highlight: false, text: `🫧 ${uName(evt.target)} ${isZh ? "格挡本次攻击" : "Blocked"}${evt.followShield ? (isZh ? ` (+${fmt(evt.followShield)}盾)` : ` (+${fmt(evt.followShield)} shield)`) : ""}` };
      case "reflect":
        return { cls: "ev-warn", highlight: false, text: `🪞 ${uName(evt.from)} ${isZh ? "反伤" : "Reflected"} → ${uName(evt.to)} -${fmt(evt.amount)}` };
      case "heal":
        return {
          cls: "ev-heal",
          highlight: false,
          text: `${evt.reason === "leech" ? "🩸" : "💚"} ${uName(evt.target)} +${fmt(evt.amount)}${evt.overflowShield ? (isZh ? ` (溢出盾+${fmt(evt.overflowShield)})` : ` (+${fmt(evt.overflowShield)} overheal shield)`) : ""}`,
        };
      case "shield":
        return { cls: "ev-shield", highlight: false, text: `🛡️ ${uName(evt.target)} +${fmt(evt.amount)} ${isZh ? "护盾" : "Shield"}` };
      case "status": {
        const meta = STATUS_META[evt.kind] || { icon: "✦", zh: evt.kind, en: evt.kind, cls: "" };
        const isCtrl = evt.kind === "stun" || evt.kind === "silence" || evt.kind === "curse" || evt.kind === "blind";
        return { cls: meta.cls === "st-debuff" ? "ev-debuff" : "ev-buff", highlight: isCtrl, text: `${meta.icon} ${uName(evt.target)} ${isZh ? meta.zh : meta.en}${evt.turns > 0 ? ` (${evt.turns}T)` : ""}` };
      }
      case "burn_tick":
        return { cls: "ev-debuff", highlight: false, text: `🔥 ${uName(evt.target)} ${isZh ? "灼烧跳伤" : "Burn"} -${fmt(evt.damage)}` };
      case "curse_damage":
        return { cls: "ev-debuff", highlight: true, text: `💀 ${uName(evt.target)} ${isZh ? "诅咒治疗转伤" : "Curse Reverse Heal"} -${fmt(evt.amount)}` };
      case "cleanse":
        return { cls: "ev-heal", highlight: false, text: `🧹 ${uName(evt.target)} ${isZh ? "净化减益" : "Cleansed"} (${evt.removed.length})` };
      case "dispel":
        return { cls: "ev-warn", highlight: false, text: `✨ ${uName(evt.target)} ${isZh ? "增益被驱散" : "Dispelled"} (${evt.removed.length})` };
      case "steal_buff":
        return { cls: "ev-warn", highlight: true, text: `⚡ ${uName(evt.receiver)} ${isZh ? "窃取增益自" : "Stole buffs from"} ${uName(evt.target)}` };
      case "shatter":
        return { cls: "ev-crit", highlight: true, text: `💥 ${isZh ? "破盾爆炸 (Sasquatch)" : "Shield Shatter"}: ${isZh ? `全队攻+${Math.round(evt.stackBonus * 100)}% · 溅射` : `Team ATK+${Math.round(evt.stackBonus * 100)}% · AoE`} ${fmt(evt.burst)}` };
      case "lethal_save":
        return { cls: "ev-save", highlight: true, text: `👼 ${uName(evt.target)} ${isZh ? "触发灵魂套濒死免死（晕1回后回10%HP）" : "Soulkeeper Lethal Save (10% HP after stun)"}` };
      case "ko":
        return { cls: "ev-ko", highlight: true, text: `☠️ ${uName(evt.target)} ${isZh ? "阵亡 KO！" : "Defeated!"}` };
      case "spirit_bounce":
        return { cls: "ev-warn", highlight: true, text: `🦊 ${isZh ? "狐杖弹射" : "Fox Staff Bounce"}: +${fmt(evt.extra1)}${evt.secondary != null ? ` → ${uName(evt.secondary)} -${fmt(evt.extra2)}` : ""}` };
      case "hp_equalize":
        return { cls: "ev-buff", highlight: false, text: `⚖️ ${evt.side === 0 ? "A" : "B"}${isZh ? ` 队审判均血 → 全员 ${evt.pct}% HP` : ` Judicator Equalize → ${evt.pct}% HP`}` };
      case "nina_switch":
        return { cls: "ev-buff", highlight: false, text: `🎺 ${evt.side === 0 ? "A" : "B"}${isZh ? ` 队号角切换：+${evt.stance === "dmg" ? "25% 攻击" : "25% 防御"}` : ` Nina Stance: +25% ${evt.stance === "dmg" ? "ATK" : "DEF"}`}` };
      case "cd_reset":
        return { cls: "ev-save", highlight: true, text: `🔄 ${uName(evt.target)} ${isZh ? "灵魂裤 8% 重置全部冷却！" : "Soulkeeper Bottom Reset All CDs!"}` };
      case "mainframe_pulse":
        return { cls: "ev-warn", highlight: true, text: `⚡ ${evt.side === 0 ? "A" : "B"}${isZh ? " 队主机套满层脉冲群伤" : " Mainframe Overload AoE Pulse"}` };
      case "bomb_explode":
        return { cls: "ev-crit", highlight: true, text: `💣 ${uName(evt.source)} ${isZh ? `爆盾引爆（总盾 ${fmt(evt.total)}，均摊 ${fmt(evt.each)}）` : `Explosive Shield (${fmt(evt.total)} total, ${fmt(evt.each)} each)`}` };
      case "box_guess":
        return { cls: "ev-warn", highlight: true, text: `📦 ${uName(evt.attacker)} ${evt.correct ? (isZh ? `猜中真箱！引爆 ${evt.blasts} 箱` : `Found real box! (${evt.blasts} blasts)`) : (isZh ? "猜错空箱遭反炸！" : "Hit decoy box!")}` };
      case "box_explode":
        return { cls: "ev-dmg", highlight: false, text: `💥 ${uName(evt.target)} ${isZh ? "箱子爆炸" : "Box Blast"} -${fmt(evt.amount)}` };
      case "copy":
        return { cls: "ev-buff", highlight: false, text: `🎭 ${uName(evt.actor)} ${isZh ? "复制形态 →" : "Copied →"} ${uName(evt.target)}` };
      case "empowered":
        return { cls: "ev-save", highlight: true, text: `✨ ${uName(evt.actor)} ${isZh ? "消耗 3 层充能 · 技能强化！" : "Consumed 3 Charges · Empowered!"}` };
      case "leaf_ambush":
        return { cls: "ev-warn", highlight: true, text: `🍃 ${uName(evt.source)} ${isZh ? "破叶而出 · 全体伏击！" : "Rose from Leaves · AoE Ambush!"}` };
      case "stun_skip":
        return { cls: "ev-debuff", highlight: false, text: `💫 ${uName(evt.actor)} ${isZh ? "处于眩晕，跳过本回合" : "Stunned — turn skipped"}` };
      default:
        return { cls: "", highlight: false, text: evt.type };
    }
  }

  function buildPlainTextReport(matchIndex, replay) {
    const units = replay.units;
    const verdict = replay.winner === 1 ? (isZh ? "A 队胜" : "Team A Wins") : replay.winner === -1 ? (isZh ? "B 队胜" : "Team B Wins") : (isZh ? "平局" : "Draw");
    const lines = [
      `=== Zeeverse Battle Sim · Match #${matchIndex} (Seed ${replay.seed}) ===`,
      `${isZh ? "结果" : "Result"}: ${verdict} | ${replay.rounds}R · ${replay.turns}T`,
      `A: ${units.filter((u) => u.side === 0).map((u) => `${u.name}(L${u.level})`).join(", ")}`,
      `B: ${units.filter((u) => u.side === 1).map((u) => `${u.name}(L${u.level})`).join(", ")}`,
      "",
    ];
    let lastRound = 0;
    for (const entry of replay.log) {
      if (entry.kind !== "turn") continue;
      if (entry.round !== lastRound) {
        lastRound = entry.round;
        lines.push(`--- ${isZh ? `第 ${lastRound} 回合` : `Round ${lastRound}`} ---`);
      }
      const actor = units[entry.actor];
      const tgt = entry.target < 0 ? (isZh ? "全体" : "All") : `${units[entry.target].side === 0 ? "A" : "B"}·${units[entry.target].name}`;
      const evs = entry.events.map((e) => formatEventChip(e, units).text).join(" | ");
      lines.push(`[T${entry.step}] ${actor.side === 0 ? "A" : "B"}·${actor.name} -> ${skillLabel(entry.skill)} (${tgt}): ${evs}`);
      if (entry.roundEvents && entry.roundEvents.length) {
        lines.push(`  [${isZh ? "回合结算" : "Round Tick"}] ${entry.roundEvents.map((e) => formatEventChip(e, units).text).join(" | ")}`);
      }
    }
    return lines.join("\n");
  }

  function renderReplayViewer() {
    if (!state.activeReplay) return;
    const { matchIndex, replay } = state.activeReplay;
    const units = replay.units;
    const totalSteps = replay.log.length - 1;
    const isWbReplay = replay.mode === "world_boss";
    const verdictCls = replay.winner === 1 ? "verdict-a" : replay.winner === -1 ? "verdict-b" : "verdict-d";
    const verdictTxt = isWbReplay
      ? (replay.winner === 1 ? (isZh ? "单刷击杀通关" : "Solo Boss Clear") : replay.winner === -1 ? (isZh ? "全队阵亡" : "Team Wiped") : (isZh ? "120R 超时" : "Timeout"))
      : (replay.winner === 1 ? (isZh ? "A 队获胜" : "Team A Victory") : replay.winner === -1 ? (isZh ? "B 队获胜" : "Team B Victory") : (isZh ? "双方平局" : "Draw"));

    const copyBtn = el("button", {
      type: "button", class: "pill-btn", text: isZh ? "📋 复制纯文本战报" : "📋 Copy Text Log",
      onclick: async () => {
        const text = buildPlainTextReport(matchIndex, replay);
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = isZh ? "✓ 已复制战报" : "✓ Copied!";
          setTimeout(() => { copyBtn.textContent = isZh ? "📋 复制纯文本战报" : "📋 Copy Text Log"; }, 1800);
        } catch {
          copyBtn.textContent = isZh ? "复制受限" : "Copy blocked";
        }
      },
    });

    const head = el("div", { class: "sim-sec-head" }, [
      el("div", {}, [
        el("div", { style: "display:flex;align-items:center;gap:.6rem;flex-wrap:wrap" }, [
          el("h2", { style: "margin:0", text: isZh ? `第 #${matchIndex} 局 · 逐手战斗日志与回放` : `Match #${matchIndex} · Interactive Battle Log & Replay` }),
          el("span", { class: `sim-verdict ${verdictCls}`, text: verdictTxt }),
          el("span", { class: "badge badge-mono", text: `${replay.rounds}R · ${replay.turns}T · Seed ${replay.seed}` }),
        ]),
        el("p", {
          class: "sim-side-sub",
          text: isZh
            ? `点击血量曲线、拖动进度条或点击下方任意回合，即可同步查看每一手双方血量、护盾与状态变化。`
            : `Click the HP chart, scrub the timeline, or click any log turn below to inspect exact HP, shields & statuses at that moment.`,
        }),
      ]),
      copyBtn,
    ]);

    // SVG Dual-Team HP & Shield Curve
    const maxTeamHp = [0, 1].map((s) => units.filter((u) => u.side === s).reduce((acc, u) => acc + u.maxHp, 0) || 1);
    const series = replay.log.map((frame) => {
      const res = [0, 1].map((s) => {
        const list = frame.snapshot.filter((u) => u.side === s);
        const hp = list.reduce((a, u) => a + u.hp, 0);
        const sh = list.reduce((a, u) => a + u.shield, 0);
        return { hpRatio: hp / maxTeamHp[s], effRatio: (hp + sh) / maxTeamHp[s] };
      });
      return res;
    });
    const peak = Math.max(1, ...series.flatMap((r) => [r[0].effRatio, r[1].effRatio]));
    const W = 960, H = 180, padL = 8, padR = 12, padT = 12, padB = 12;
    const X = (i) => padL + ((W - padL - padR) * i) / Math.max(1, totalSteps);
    const Y = (ratio) => H - padB - ((H - padT - padB) * ratio) / peak;

    const poly = (side, key) => series.map((r, i) => `${X(i).toFixed(1)},${Y(r[side][key]).toFixed(1)}`).join(" ");
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("class", "sim-hp-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", isZh ? "双方血量与护盾变化曲线" : "Team HP & Shield Timeline");

    for (const frac of [0, 0.5, 1]) {
      const y = Y(frac);
      const gridLine = document.createElementNS(svgNS, "line");
      gridLine.setAttribute("x1", padL); gridLine.setAttribute("x2", W - padR);
      gridLine.setAttribute("y1", y); gridLine.setAttribute("y2", y);
      gridLine.setAttribute("stroke", "var(--line)");
      svg.append(gridLine);
    }

    const lineSpecs = [
      { side: 0, key: "effRatio", stroke: "#1f8a61", width: "1.5", dash: "5 4" },
      { side: 1, key: "effRatio", stroke: "#c45132", width: "1.5", dash: "5 4" },
      { side: 0, key: "hpRatio", stroke: "#175e42", width: "2.8", dash: "" },
      { side: 1, key: "hpRatio", stroke: "#c45132", width: "2.8", dash: "" },
    ];
    for (const ls of lineSpecs) {
      const pl = document.createElementNS(svgNS, "polyline");
      pl.setAttribute("fill", "none");
      pl.setAttribute("stroke", ls.stroke);
      pl.setAttribute("stroke-width", ls.width);
      pl.setAttribute("stroke-linejoin", "round");
      if (ls.dash) pl.setAttribute("stroke-dasharray", ls.dash);
      pl.setAttribute("points", poly(ls.side, ls.key));
      svg.append(pl);
    }
    const cursorLine = document.createElementNS(svgNS, "line");
    cursorLine.setAttribute("id", "sim-svg-cursor");
    cursorLine.setAttribute("y1", padT); cursorLine.setAttribute("y2", H - padB);
    cursorLine.setAttribute("stroke", "var(--ink)"); cursorLine.setAttribute("stroke-width", "2");
    cursorLine.setAttribute("stroke-dasharray", "4 3");
    svg.append(cursorLine);

    svg.addEventListener("click", (ev) => {
      stopAutoPlay();
      const rect = svg.getBoundingClientRect();
      const relX = ((ev.clientX - rect.left) / rect.width) * W;
      const stepIdx = Math.round(((relX - padL) / (W - padL - padR)) * totalSteps);
      setReplayStep(stepIdx);
    });

    const chartBox = el("div", { class: "sim-chart-card" }, [
      el("div", { class: "sim-chart-legend" }, [
        el("span", {}, [el("i", { style: "background:#175e42" }), document.createTextNode(isWbReplay ? (isZh ? "我方全队总血量 (虚线含盾)" : "Your Team HP (dashed +Shield)") : (isZh ? "A 队血量 (虚线含盾)" : "Team A HP (dashed +Shield)"))]),
        el("span", {}, [el("i", { style: "background:#c45132" }), document.createTextNode(isWbReplay ? (isZh ? "Mulcher 世界 BOSS 血量" : "Mulcher Boss HP") : (isZh ? "B 队血量 (虚线含盾)" : "Team B HP (dashed +Shield)"))]),
      ]),
      el("div", { class: "sim-chart-svg-wrap" }, [
        el("div", { class: "sim-chart-yaxis", "aria-hidden": "true" }, [
          el("span", { text: `${Math.round(peak * 100)}%` }),
          el("span", { text: `${Math.round(peak * 50)}%` }),
          el("span", { text: "0%" }),
        ]),
        svg,
      ]),
      el("div", { class: "sim-scrubber-row" }, [
        el("button", { type: "button", class: "mini-lv-btn", text: "⏮", title: isZh ? "开局" : "Start", onclick: () => { stopAutoPlay(); setReplayStep(0); } }),
        el("button", { type: "button", class: "mini-lv-btn", text: "◀", title: isZh ? "上一步" : "Prev", onclick: () => { stopAutoPlay(); setReplayStep(state.replayStep - 1); } }),
        el("button", {
          type: "button", id: "sim-play-btn", class: "mini-lv-btn", text: isZh ? "▶ 自动播放" : "▶ Play",
          onclick: () => {
            if (state.playTimer) { stopAutoPlay(); return; }
            if (state.replayStep >= totalSteps) setReplayStep(0);
            const btn = document.getElementById("sim-play-btn");
            if (btn) btn.textContent = isZh ? "⏸ 暂停" : "⏸ Pause";
            state.playTimer = setInterval(() => {
              if (state.replayStep >= totalSteps) { stopAutoPlay(); return; }
              setReplayStep(state.replayStep + 1);
            }, state.playSpeed);
          },
        }),
        el("button", { type: "button", class: "mini-lv-btn", text: "▶", title: isZh ? "下一步" : "Next", onclick: () => { stopAutoPlay(); setReplayStep(state.replayStep + 1); } }),
        el("button", { type: "button", class: "mini-lv-btn", text: "⏭", title: isZh ? "终局" : "End", onclick: () => { stopAutoPlay(); setReplayStep(totalSteps); } }),
        el("input", {
          type: "range", id: "sim-step-slider", class: "sim-step-slider", min: "0", max: String(totalSteps), value: String(state.replayStep),
          "aria-label": isZh ? "战斗进度" : "Battle Step",
          oninput: (ev) => { stopAutoPlay(); setReplayStep(Number(ev.target.value)); },
        }),
        el("strong", { id: "sim-step-label", class: "mono sim-step-lbl" }),
      ]),
    ]);

    const stageBox = el("div", { class: "sim-stage-box", id: "sim-stage-box" });

    // Log Filter Bar + Play-by-Play Feed
    const unitFilterOpts = [
      el("option", { value: "all", text: isZh ? "全部角色" : "All Zees" }),
      ...units.map((u) => el("option", { value: String(u.idx), text: `${u.side === 0 ? "A" : "B"} · ${u.name}` })),
    ];
    const logControls = el("div", { class: "sim-explorer-bar", style: "margin-top:1.1rem" }, [
      el("h3", { style: "margin:0;font-size:1rem", text: isZh ? "📜 逐手战斗明细日志" : "📜 Play-by-Play Battle Log" }),
      el("div", { class: "sim-group" }, [
        ...([
          ["all", isZh ? "全部行动" : "All Turns"],
          ["highlights", isZh ? "仅看高光（阵亡/暴击/免死/破盾/控制）" : "Highlights Only (KO/Crit/Save/CC)"],
        ].map(([k, lbl]) =>
          el("button", {
            type: "button", class: "mini-lv-btn", "data-lf": k, "aria-pressed": String(state.logFilter === k), text: lbl,
            onclick: () => {
              state.logFilter = k;
              for (const b of replayWrap.querySelectorAll("[data-lf]")) b.setAttribute("aria-pressed", String(b.dataset.lf === k));
              renderLogFeed();
            },
          })
        )),
        el("select", {
          class: "sim-select sm", "aria-label": isZh ? "按角色筛选日志" : "Filter by Zee",
          onchange: (ev) => { state.logUnitFilter = ev.target.value; renderLogFeed(); },
        }, unitFilterOpts),
      ]),
    ]);

    const logFeed = el("div", { class: "sim-log-feed", id: "sim-log-feed" });

    replayWrap.replaceChildren(head, chartBox, stageBox, logControls, logFeed);
    renderLogFeed();
    setReplayStep(state.replayStep);
  }

  function setReplayStep(rawStep) {
    if (!state.activeReplay) return;
    const { replay } = state.activeReplay;
    const totalSteps = replay.log.length - 1;
    const step = Math.max(0, Math.min(totalSteps, Math.round(rawStep)));
    state.replayStep = step;

    const frame = replay.log[step];
    const units = replay.units;
    const slider = document.getElementById("sim-step-slider");
    if (slider) slider.value = String(step);
    const lbl = document.getElementById("sim-step-label");
    if (lbl) lbl.textContent = step === 0 ? (isZh ? `开局 / ${totalSteps} 手` : `Start / ${totalSteps}`) : (isZh ? `R${frame.round} · 第 ${step}/${totalSteps} 手` : `R${frame.round} · T${step}/${totalSteps}`);

    const cursor = document.getElementById("sim-svg-cursor");
    if (cursor) {
      const x = 8 + ((960 - 20) * step) / Math.max(1, totalSteps);
      cursor.setAttribute("x1", x.toFixed(1));
      cursor.setAttribute("x2", x.toFixed(1));
    }

    // Highlight active turn card in feed
    const feed = document.getElementById("sim-log-feed");
    if (feed) {
      for (const card of feed.querySelectorAll(".sim-log-turn.active")) card.classList.remove("active");
      const activeCard = feed.querySelector(`.sim-log-turn[data-step="${step}"]`);
      if (activeCard) activeCard.classList.add("active");
    }

    // Render live Battlefield Stage Snapshot
    const stage = document.getElementById("sim-stage-box");
    if (!stage) return;

    const hitTargets = new Set();
    if (frame.kind === "turn") {
      if (frame.target >= 0) hitTargets.add(frame.target);
      for (const e of frame.events || []) {
        if (e.target != null) hitTargets.add(e.target);
      }
    }

    let stepBanner;
    if (frame.kind === "start") {
      const orderStr = frame.queue.map((i) => `${units[i].side === 0 ? "A" : "B"}·${units[i].name}`).join(" → ");
      stepBanner = el("div", { class: "sim-step-banner" }, [
        el("strong", { text: isZh ? "🏁 开局先手顺序：" : "🏁 Opening Turn Order: " }),
        el("span", { text: orderStr }),
      ]);
    } else {
      const actor = units[frame.actor];
      const tgtText = frame.target < 0 ? (isZh ? "全体" : "All") : `${units[frame.target].side === 0 ? "A" : "B"}·${units[frame.target].name}`;
      const chips = (frame.events || []).map((e) => {
        const c = formatEventChip(e, units);
        return el("span", { class: `sim-ev-chip ${c.cls}`, text: c.text });
      });
      stepBanner = el("div", { class: "sim-step-banner" }, [
        el("div", { class: "sim-step-banner-top" }, [
          el("span", { class: `sim-side-dot ${actor.side === 0 ? "a" : "b"}`, text: actor.side === 0 ? "A" : "B" }),
          el("strong", { text: `${actor.name} → ${skillLabel(frame.skill)}` }),
          el("span", { class: "badge badge-mono", text: `${isZh ? "目标" : "Target"}: ${tgtText}` }),
        ]),
        chips.length ? el("div", { class: "sim-ev-chips" }, chips) : null,
      ]);
    }

    const isWbReplay = replay.mode === "world_boss";
    const cols = [0, 1].map((side) => {
      const sideUnits = frame.snapshot.filter((s) => s.side === side);
      const sumHp = sideUnits.reduce((a, u) => a + u.hp, 0);
      const sumMax = sideUnits.reduce((a, u) => a + u.maxHp, 0) || 1;
      const sumSh = sideUnits.reduce((a, u) => a + u.shield, 0);
      return el("div", { class: `sim-stage-col side-${side === 0 ? "a" : "b"}` }, [
        el("div", { class: "sim-stage-col-head" }, [
          el("strong", {
            class: side === 0 ? "side-a-ink" : "side-b-ink",
            text: side === 0
              ? (isWbReplay ? (isZh ? "我方车轮战队伍" : "Your Relay Team") : (isZh ? "A 队" : "Team A"))
              : (isWbReplay ? (isZh ? "🌳 Mulcher 世界 BOSS" : "🌳 Mulcher World Boss") : (isZh ? "B 队" : "Team B")),
          }),
          el("span", { class: "mono", text: `${fmt(sumHp)} / ${fmt(sumMax)} (${Math.round((sumHp / sumMax) * 100)}%)${sumSh ? ` +🛡️${fmt(sumSh)}` : ""}` }),
        ]),
        ...sideUnits.map((snap) => {
          const meta = units[snap.idx];
          const isActor = frame.kind === "turn" && frame.actor === snap.idx;
          const isActiveOnField = isWbReplay && side === 0 && Boolean(snap.active) && snap.alive;
          const isHit = hitTargets.has(snap.idx) && !isActor;
          const hpPct = Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100));
          const shPct = Math.max(0, Math.min(100, (snap.shield / snap.maxHp) * 100));
          const src = meta.id === "mulcher" ? "" : zeeImg(meta.id, meta.stage);

          const tagPills = [];
          if (isActiveOnField) tagPills.push(el("span", { class: "sim-st-pill st-save", text: isZh ? "⚔️出战中" : "⚔️Active" }));
          if (snap.charge > 0) tagPills.push(el("span", { class: "sim-st-pill st-buff", text: `⚡${snap.charge}` }));
          if (snap.stored > 0) tagPills.push(el("span", { class: "sim-st-pill st-buff", text: `🪞${fmt(snap.stored)}` }));
          if (snap.shatterBonus > 0) tagPills.push(el("span", { class: "sim-st-pill st-save", text: `💥+${Math.round(snap.shatterBonus * 100)}%` }));
          const seenKinds = {};
          for (const tg of snap.tags) {
            seenKinds[tg.kind] = (seenKinds[tg.kind] || 0) + 1;
          }
          for (const [k, cnt] of Object.entries(seenKinds)) {
            const sm = STATUS_META[k] || { icon: "✦", zh: k, en: k, cls: "" };
            tagPills.push(el("span", { class: `sim-st-pill ${sm.cls}`, text: `${sm.icon}${isZh ? sm.zh : sm.en}${cnt > 1 ? `×${cnt}` : ""}` }));
          }
          for (const [cdSk, cdTurns] of Object.entries(snap.cd || {})) {
            const skName = SKILLS[cdSk] ? (isZh ? SKILLS[cdSk].name_zh : SKILLS[cdSk].name_en) : cdSk;
            tagPills.push(el("span", { class: "sim-st-pill st-cd", text: `⏳${skName}:${cdTurns}` }));
          }

          return el("div", {
            class: `sim-stage-unit${!snap.alive ? " is-ko" : ""}${isActor ? " is-actor" : ""}${isHit ? " is-target" : ""}`,
          }, [
            el("div", { class: "sim-stage-unit-top" }, [
              src ? el("img", { src, alt: meta.name, width: "32", height: "32", class: "sim-mini-img" }) : null,
              el("div", { style: "flex:1;min-width:0" }, [
                el("div", { class: "sim-stage-name-row" }, [
                  el("strong", { text: meta.name }),
                  el("span", { class: "mono sim-hp-txt", text: snap.alive ? `${fmt(snap.hp)}/${fmt(snap.maxHp)}${snap.shield ? ` (+${fmt(snap.shield)})` : ""}` : "KO" }),
                ]),
                el("div", { class: "sim-hp-bar" }, [
                  el("div", { class: `sim-hp-fill ${side === 0 ? "a" : "b"}`, style: `width:${hpPct.toFixed(1)}%` }),
                  snap.shield > 0 ? el("div", { class: "sim-sh-fill", style: `width:${shPct.toFixed(1)}%` }) : null,
                ]),
              ]),
            ]),
            tagPills.length ? el("div", { class: "sim-st-row" }, tagPills) : null,
          ]);
        }),
      ]);
    });

    stage.replaceChildren(stepBanner, el("div", { class: "sim-stage-grid" }, cols));
  }

  function renderLogFeed() {
    const feed = document.getElementById("sim-log-feed");
    if (!feed || !state.activeReplay) return;
    const { replay } = state.activeReplay;
    const units = replay.units;
    const nodes = [];
    let currentRound = 0;

    for (const entry of replay.log) {
      if (entry.kind !== "turn") continue;
      const actor = units[entry.actor];
      const allEvts = entry.events || [];
      const rndEvts = entry.roundEvents || [];

      if (state.logUnitFilter !== "all") {
        const uid = Number(state.logUnitFilter);
        const involved = entry.actor === uid || entry.target === uid
          || allEvts.some((e) => e.target === uid || e.attacker === uid || e.source === uid)
          || rndEvts.some((e) => e.target === uid || e.source === uid);
        if (!involved) continue;
      }

      const formatted = allEvts.map((e) => formatEventChip(e, units));
      const formattedRnd = rndEvts.map((e) => formatEventChip(e, units));
      if (state.logFilter === "highlights") {
        const hasHl = formatted.some((c) => c.highlight) || formattedRnd.some((c) => c.highlight);
        if (!hasHl) continue;
      }

      if (entry.round !== currentRound) {
        currentRound = entry.round;
        nodes.push(el("div", { class: "sim-round-divider", text: isZh ? `── 第 ${currentRound} 回合 ──` : `── Round ${currentRound} ──` }));
      }

      const tgtText = entry.target < 0 ? (isZh ? "全体" : "All") : `${units[entry.target].side === 0 ? "A" : "B"}·${units[entry.target].name}`;
      const src = zeeImg(actor.id, actor.stage);

      const roundBox = formattedRnd.length
        ? el("div", { class: "sim-round-tick-box" }, [
            el("span", { class: "sim-round-tick-lbl", text: replay.mode === "world_boss" ? (isZh ? `第 ${entry.round} 回合初结算：` : `Round ${entry.round} Opening:`) : (isZh ? `进入第 ${entry.nextRound} 回合结算：` : `Start of Round ${entry.nextRound}:`) }),
            el("div", { class: "sim-ev-chips" }, formattedRnd.map((c) => el("span", { class: `sim-ev-chip ${c.cls}`, text: c.text }))),
          ])
        : null;
      const actionChips = formatted.length
        ? el("div", { class: "sim-ev-chips" }, formatted.map((c) => el("span", { class: `sim-ev-chip ${c.cls}`, text: c.text })))
        : null;

      nodes.push(el("div", {
        class: `sim-log-turn side-${actor.side === 0 ? "a" : "b"}${state.replayStep === entry.step ? " active" : ""}`,
        "data-step": String(entry.step),
        onclick: () => {
          stopAutoPlay();
          setReplayStep(entry.step);
        },
      }, [
        el("div", { class: "sim-log-head" }, [
          el("span", { class: "mono sim-log-step", text: `#${entry.step}` }),
          el("span", { class: `sim-side-dot ${actor.side === 0 ? "a" : "b"}`, text: actor.side === 0 ? "A" : "B" }),
          src ? el("img", { src, alt: actor.name, width: "24", height: "24", class: "sim-mini-img" }) : null,
          el("strong", { text: actor.name }),
          el("span", { class: "sim-log-skill", text: skillLabel(entry.skill) }),
          el("span", { class: "sim-log-tgt", text: `→ ${tgtText}` }),
        ]),
        ...(replay.mode === "world_boss" ? [roundBox, actionChips] : [actionChips, roundBox]),
      ]));
    }

    if (!nodes.length) {
      nodes.push(el("p", { style: "text-align:center;color:var(--muted);padding:1.2rem 0", text: isZh ? "当前筛选条件下无匹配回合。" : "No turns match the current filter." }));
    }
    feed.replaceChildren(...nodes);
  }

  // Initial mount (auto-apply ?preset=<id> or ?mode=world_boss|heist|5v5 deep-link when present)
  const urlParams = new URLSearchParams(location.search);
  const urlPreset = urlParams.get("preset");
  const urlMode = urlParams.get("mode");
  if (urlPreset) applyMatchPreset(urlPreset, false);
  else if (urlMode === "world_boss" || urlMode === "heist" || urlMode === "5v5") setBattleType(urlMode);
  syncFormatVisibility();
  syncBatchLimitUI();
  renderFormulaCard();
  renderBuilders();
})();

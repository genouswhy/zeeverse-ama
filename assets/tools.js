/* Pure vanilla JS interactive databases & tools for Zeeverse Guide (zero backend, file:// safe). */
(() => {
  const dataEl = document.getElementById("page-data");
  if (!dataEl) return;
  const DATA = JSON.parse(dataEl.textContent);
  const LOCALE = document.documentElement.lang.startsWith("zh") ? "zh" : "en";
  const isZh = LOCALE === "zh";

  const ELEM_COLORS = {
    Fire: "#d9534f",
    Grass: "#2f9e5b",
    Water: "#2b7de9",
    "Dark Matter": "#7c4dff",
    Astral: "#0097a7",
    Radiant: "#d49b1a",
    Neutral: "#6b7d75",
    fire: "#d9534f",
    grass: "#2f9e5b",
    water: "#2b7de9",
    dark_matter: "#7c4dff",
    astral: "#0097a7",
    radiant: "#d49b1a",
    neutral: "#6b7d75",
  };

  const ELEM_ZH = {
    Fire: "火",
    Grass: "草",
    Water: "水",
    "Dark Matter": "暗物质",
    Astral: "星界",
    Radiant: "光辉",
    Neutral: "无属性",
  };

  const ROLE_ZH = { Damage: "输出", Tank: "坦克", Support: "辅助" };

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

  const fmtNum = (n) => (n == null ? "—" : Number(n).toLocaleString(isZh ? "zh-CN" : "en-US"));
  const hasStats = (s) => s && [s.hp, s.dmg, s.def, s.crit, s.spd].some((v) => v != null);
  const ROOT = DATA._root || "";
  const mediaPath = (rel) => (rel ? `${ROOT}${rel}` : "");
  const zeeImg = (id, stage = "evo1") => {
    const rec = DATA.media?.zees?.[id];
    if (!rec) return "";
    return mediaPath(rec[stage] || rec.evo1 || rec.evo2 || "");
  };
  const itemImg = (id) => {
    const rel = DATA.media?.items?.[String(id)];
    return rel ? mediaPath(rel) : "";
  };

  /* ============================================================
   * 1. INTERACTIVE ZEEDEX + PER-ZEE LV.1-99 SLIDER + SIDE-BY-SIDE COMPARE
   * ============================================================ */
  const zeedexApp = document.getElementById("zeedex-app");
  if (zeedexApp && DATA.species) {
    const zTabButtons = Array.from(zeedexApp.querySelectorAll("[data-ztab]"));
    const zTabPanels = {
      species: document.getElementById("zpanel-species"),
      perks: document.getElementById("zpanel-perks"),
      matchups: document.getElementById("zpanel-matchups"),
      evolution: document.getElementById("zpanel-evolution"),
    };
    const showZTab = (name, syncHash = false) => {
      if (!zTabPanels[name]) return;
      for (const b of zTabButtons) b.setAttribute("aria-selected", String(b.dataset.ztab === name));
      for (const [k, p] of Object.entries(zTabPanels)) if (p) p.hidden = k !== name;
      if (syncHash) {
        const nextHash = name === "species" ? "" : `#${name}`;
        if (location.hash !== nextHash) {
          history.replaceState(null, "", nextHash || location.pathname + location.search);
        }
      }
    };
    const applyZTabFromHash = () => {
      const h = location.hash.replace(/^#/, "");
      if (h && zTabPanels[h]) showZTab(h, false);
      else showZTab("species", false);
    };
    zTabButtons.forEach((b) => b.addEventListener("click", () => showZTab(b.dataset.ztab, true)));
    window.addEventListener("hashchange", applyZTabFromHash);
    applyZTabFromHash();

    const PERK_BY_KEY = Object.fromEntries((DATA.follower_perks || []).map((p) => [p.key, p]));
    const perkLabel = (key) => {
      const p = PERK_BY_KEY[key];
      if (!p) return key;
      return isZh ? `${p.icon || ""} ${p.zh} ${p.key}`.trim() : `${p.icon || ""} ${p.key}`.trim();
    };
    const perkTitle = (key) => {
      const p = PERK_BY_KEY[key];
      if (!p) return "";
      const cap = p.kind === "yield" ? "25%" : "20%";
      return isZh ? `${p.zh}（Lv.99 最高 ${cap}）：${p.desc_zh}` : `${p.key} (up to ${cap} at Lv.99): ${p.en}`;
    };

    // Single-source stat curve & Trait Power-Up engine shared with Battle Simulator (battle-sim-engine.js)
    const Eng = globalThis.ZeeBattleEngine;
    const TRAIT_CURVE = DATA.trait_power_up;

    const emptyTraits = () => [
      { stat: "none", level: 0 },
      { stat: "none", level: 0 },
      { stat: "none", level: 0 },
      { stat: "none", level: 0 },
    ];
    const cloneTraits = (arr) => arr.map((t) => ({ stat: t.stat || "none", level: Number(t.level) || 0 }));

    const sumTraits = (traits) => {
      const base = Eng.evalTraitPowerUps(traits, TRAIT_CURVE);
      const activeCount = (traits || []).filter((t) => t && t.stat && t.stat !== "none" && Number(t.level) > 0).length;
      return Object.assign({ activeCount }, base);
    };

    const formatTraitSummary = (traits) => {
      const sum = sumTraits(traits);
      if (!sum.activeCount) return isZh ? "未加点 (裸宠)" : "None (Base)";
      const parts = [];
      if (sum.hpPct > 0) parts.push(`HP +${(sum.hpPct * 100).toFixed(1).replace(/\.0$/, "")}%`);
      if (sum.dmgPct > 0) parts.push(`DMG +${(sum.dmgPct * 100).toFixed(1).replace(/\.0$/, "")}%`);
      if (sum.defPct > 0) parts.push(`DEF +${(sum.defPct * 100).toFixed(1).replace(/\.0$/, "")}%`);
      if (sum.crtPct > 0) parts.push(`CRT ×${(1 + sum.crtPct).toFixed(2)}`);
      if (sum.spdFlat > 0) parts.push(`SPD +${sum.spdFlat}`);
      return parts.join(" · ");
    };

    const calcStatsAtLevel = (z, rawLv, traits) => {
      const lv = Math.max(1, Math.min(99, Math.round(Number(rawLv) || 1)));
      const a = z.lv1 || {};
      const b = z.lv51 || {};
      const baseHp = Eng.scaleCoreStat(a.hp, b.hp, lv, 1);
      const baseDmg = Eng.scaleCoreStat(a.dmg, b.dmg, lv, 1 / 6);
      const baseDef = Eng.scaleCoreStat(a.def, b.def, lv, 1 / 6);
      const baseCrit = lv >= 51 ? (b.crit ?? a.crit ?? null) : (a.crit ?? b.crit ?? null);
      const baseSpd = lv >= 51 ? (b.spd ?? a.spd ?? null) : (a.spd ?? b.spd ?? null);
      const tr = sumTraits(traits);
      const hp = baseHp != null ? Math.round(baseHp * (1 + tr.hpPct)) : null;
      const dmg = baseDmg != null ? Math.round(baseDmg * (1 + tr.dmgPct)) : null;
      const def = baseDef != null ? Math.round(baseDef * (1 + tr.defPct)) : null;
      const crit = baseCrit != null ? Math.min(1, Math.round(baseCrit * (1 + tr.crtPct) * 1000) / 1000) : null;
      const spd = baseSpd != null ? Math.round((baseSpd + tr.spdFlat) * 10) / 10 : null;
      return {
        level: lv,
        stage: lv >= 51 ? "evo2" : "evo1",
        hp, dmg, def, crit, spd,
        delta: {
          hp: hp != null && baseHp != null ? hp - baseHp : 0,
          dmg: dmg != null && baseDmg != null ? dmg - baseDmg : 0,
          def: def != null && baseDef != null ? def - baseDef : 0,
          crit: crit != null && baseCrit != null ? Math.round((crit - baseCrit) * 1000) / 10 : 0,
          spd: spd != null && baseSpd != null ? Math.round((spd - baseSpd) * 10) / 10 : 0,
        },
        traitSummary: formatTraitSummary(traits),
      };
    };

    const state = {
      q: "", element: "all", role: "all", acq: "all", perk: "all",
      globalLv: 1, cardLevels: {},
      globalTraits: emptyTraits(), cardTraits: {},
      compare: [],
    };
    const getCardLv = (id) => state.cardLevels[id] ?? state.globalLv;
    const getCardTraits = (id) => state.cardTraits[id] ?? state.globalTraits;

    const searchInput = document.getElementById("zee-search");
    const grid = document.getElementById("zee-grid");
    const countEl = document.getElementById("zee-count");
    const compareTray = document.getElementById("compare-tray");
    const compareGrid = document.getElementById("compare-grid");
    const clearCompareBtn = document.getElementById("clear-compare");
    const compareLvBadge = document.getElementById("compare-lv-badge");
    const globalLvSlider = document.getElementById("zee-global-lv");
    const globalLvOut = document.getElementById("zee-global-lv-val");
    const globalLvPresets = document.getElementById("filter-lv-presets");
    const globalTraitsBox = document.getElementById("zee-global-traits");
    const globalTraitsSummary = document.getElementById("zee-global-traits-summary");

    // Allow URL query prefill (?q=...)
    const params = new URLSearchParams(location.search);
    if (params.get("q")) {
      state.q = params.get("q").trim();
      if (searchInput) searchInput.value = state.q;
    }

    const TRAIT_STAT_OPTIONS = [
      ["none", isZh ? "无词条" : "None"],
      ["hp", "HP %"],
      ["dmg", "DMG %"],
      ["def", "DEF %"],
      ["crt", "CRIT %"],
      ["spd", "SPD +"],
    ];

    function buildTraitEditor(traitsArr, onChange, compact = false) {
      const wrap = el("div", { class: compact ? "trait-editor compact" : "trait-editor" });
      const quickBar = el("div", { class: "trait-quick-row" }, [
        ...([
          [isZh ? "清零" : "Reset", [["none", 0], ["none", 0], ["none", 0], ["none", 0]]],
          ["4×HP L10", [["hp", 10], ["hp", 10], ["hp", 10], ["hp", 10]]],
          ["4×DMG L10", [["dmg", 10], ["dmg", 10], ["dmg", 10], ["dmg", 10]]],
          [isZh ? "3攻1速 L10" : "3ATK+1SPD L10", [["dmg", 10], ["dmg", 10], ["dmg", 10], ["spd", 10]]],
          [isZh ? "2血2防 L10" : "2HP+2DEF L10", [["hp", 10], ["hp", 10], ["def", 10], ["def", 10]]],
          ["Lv.20", null],
        ].map(([lbl, preset]) =>
          el("button", {
            type: "button",
            class: "mini-lv-btn",
            text: lbl,
            onclick: () => {
              const next = preset
                ? preset.map(([stat, level]) => ({ stat, level }))
                : traitsArr.map((t) => ({ stat: t.stat === "none" ? "dmg" : t.stat, level: 20 }));
              onChange(next);
            },
          })
        )),
      ]);
      const slotsRow = el("div", { class: "trait-slots-grid" });
      for (let i = 0; i < 4; i++) {
        const cur = traitsArr[i] || { stat: "none", level: 0 };
        const sel = el("select", { class: "trait-sel", "aria-label": `Trait ${i + 1} Stat` },
          TRAIT_STAT_OPTIONS.map(([val, txt]) => {
            const opt = el("option", { value: val, text: txt });
            if (cur.stat === val) opt.selected = true;
            return opt;
          })
        );
        const lvInp = el("select", { class: "trait-lv-sel", "aria-label": `Trait ${i + 1} Level` },
          Array.from({ length: 21 }, (_, lv) => {
            const opt = el("option", { value: String(lv), text: `Lv.${lv}` });
            if (Number(cur.level) === lv) opt.selected = true;
            return opt;
          })
        );
        sel.addEventListener("change", () => {
          const next = cloneTraits(traitsArr);
          next[i].stat = sel.value;
          if (sel.value === "none") next[i].level = 0;
          else if (next[i].level === 0) next[i].level = 10;
          onChange(next);
        });
        lvInp.addEventListener("change", () => {
          const next = cloneTraits(traitsArr);
          next[i].level = Number(lvInp.value);
          if (next[i].level > 0 && next[i].stat === "none") next[i].stat = "hp";
          if (next[i].level === 0) next[i].stat = "none";
          onChange(next);
        });
        slotsRow.append(el("div", { class: "trait-slot-item" }, [
          el("span", { class: "trait-slot-idx", text: isZh ? `词条${i + 1}` : `#${i + 1}` }),
          sel,
          lvInp,
        ]));
      }
      wrap.append(quickBar, slotsRow);
      return wrap;
    }

    function renderGlobalTraitsUI() {
      if (globalTraitsSummary) globalTraitsSummary.textContent = formatTraitSummary(state.globalTraits);
      if (!globalTraitsBox) return;
      globalTraitsBox.replaceChildren(
        buildTraitEditor(state.globalTraits, (next) => {
          state.globalTraits = next;
          state.cardTraits = {};
          renderGlobalTraitsUI();
          renderCompare();
          renderZees();
        }, false)
      );
    }

    function syncGlobalLevelUI() {
      const lv = state.globalLv;
      if (globalLvSlider) globalLvSlider.value = String(lv);
      if (globalLvOut) {
        const evoTag = lv >= 51 ? (isZh ? "二阶" : "EVO2") : (isZh ? "一阶" : "EVO1");
        globalLvOut.textContent = `Lv.${lv} (${evoTag})`;
      }
      if (globalLvPresets) {
        for (const b of globalLvPresets.querySelectorAll("button[data-lv]")) {
          b.setAttribute("aria-pressed", String(Number(b.dataset.lv) === lv));
        }
      }
    }

    function setGlobalLevel(lv) {
      state.globalLv = Math.max(1, Math.min(99, Math.round(Number(lv) || 1)));
      state.cardLevels = {};
      syncGlobalLevelUI();
      renderCompare();
      renderZees();
    }

    globalLvSlider?.addEventListener("input", () => setGlobalLevel(globalLvSlider.value));
    globalLvPresets?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-lv]");
      if (!btn) return;
      setGlobalLevel(btn.dataset.lv);
    });

    function bindPills(containerId, key) {
      const box = document.getElementById(containerId);
      if (!box) return;
      box.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-val]");
        if (!btn) return;
        state[key] = btn.dataset.val;
        for (const b of box.querySelectorAll("button[data-val]")) {
          b.setAttribute("aria-pressed", String(b === btn));
        }
        renderZees();
      });
    }
    bindPills("filter-element", "element");
    bindPills("filter-role", "role");
    bindPills("filter-acq", "acq");
    bindPills("filter-perk", "perk");

    function selectPerkFilter(perkKey) {
      state.perk = perkKey || "all";
      const box = document.getElementById("filter-perk");
      if (box) {
        for (const b of box.querySelectorAll("button[data-val]")) {
          b.setAttribute("aria-pressed", String(b.dataset.val === state.perk));
        }
      }
      showZTab("species");
      renderZees();
      document.getElementById("filter-perk")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    const zParams = new URLSearchParams(location.search);
    if (zParams.get("perk") && (PERK_BY_KEY[zParams.get("perk")] || zParams.get("perk") === "mount")) {
      state.perk = zParams.get("perk");
      const box = document.getElementById("filter-perk");
      if (box) {
        for (const b of box.querySelectorAll("button[data-val]")) {
          b.setAttribute("aria-pressed", String(b.dataset.val === state.perk));
        }
      }
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.q = searchInput.value.trim();
        renderZees();
      });
    }
    if (clearCompareBtn) {
      clearCompareBtn.addEventListener("click", () => {
        state.compare = [];
        renderCompare();
        renderZees();
      });
    }

    function toggleCompare(id) {
      const idx = state.compare.indexOf(id);
      if (idx >= 0) state.compare.splice(idx, 1);
      else {
        if (state.compare.length >= 2) state.compare.shift();
        state.compare.push(id);
      }
      renderCompare();
      renderZees();
    }

    function renderCompare() {
      if (!state.compare.length) {
        compareTray.hidden = true;
        return;
      }
      compareTray.hidden = false;
      const chosen = state.compare.map((id) => DATA.species.find((z) => z.id === id)).filter(Boolean);
      const chosenStats = chosen.map((z) => calcStatsAtLevel(z, getCardLv(z.id), getCardTraits(z.id)));
      const lvSummary = chosenStats.map((s) => `Lv.${s.level}`).join(" vs ");
      if (compareLvBadge) compareLvBadge.textContent = lvSummary;
      const maxHp = Math.max(600, ...chosenStats.map((s) => s.hp || 0), 5600 * (Math.max(...chosenStats.map((s) => s.level)) / 99));
      const maxDmg = Math.max(95, ...chosenStats.map((s) => s.dmg || 0), 900 * (Math.max(...chosenStats.map((s) => s.level)) / 99));
      const maxDef = Math.max(95, ...chosenStats.map((s) => s.def || 0), 900 * (Math.max(...chosenStats.map((s) => s.level)) / 99));
      const maxVals = { hp: maxHp, dmg: maxDmg, def: maxDef, spd: Math.max(250, ...chosenStats.map((s) => s.spd || 0)), crit: Math.max(0.25, ...chosenStats.map((s) => s.crit || 0)) };

      compareGrid.replaceChildren(
        ...chosen.map((z, i) => {
          const stats = chosenStats[i];
          const fmtCrit = (c) => (c == null ? null : `${(c * 100).toFixed(1).replace(/\.0$/, "")}%`);
          const rows = [
            ["HP", stats.hp, maxVals.hp],
            ["DMG", stats.dmg, maxVals.dmg],
            ["DEF", stats.def, maxVals.def],
            ["SPD", stats.spd, maxVals.spd],
            ["CRIT", fmtCrit(stats.crit), maxVals.crit, stats.crit],
          ];
          const mainSrc = zeeImg(z.id, stats.stage);
          return el("div", { class: "compare-col" }, [
            el("div", { class: "zee-head" }, [
              el("div", { class: "zee-head-main" }, [
                mainSrc ? el("img", { class: "zee-portrait sm", src: mainSrc, alt: z.name, width: "46", height: "46", loading: "lazy" }) : null,
                el("h3", { class: "zee-title" }, [
                  el("span", { text: z.name }),
                  z.evo2 && z.evo2 !== z.name ? el("span", { class: "zee-evo", text: `→ ${z.evo2}` }) : null,
                ]),
              ]),
              el("span", { class: "badge badge-mono", text: `Lv.${stats.level} · ${isZh ? ELEM_ZH[z.element] || z.element : z.element} · ${isZh ? ROLE_ZH[z.role] || z.role : z.role}` }),
            ]),
            el("p", { class: "zee-note", text: `${isZh ? z.acquisition_zh : z.acquisition_en} · Power Up: ${stats.traitSummary}` }),
            ...(hasStats(stats)
              ? rows.map(([label, val, max, raw]) => {
                  const numeric = raw !== undefined ? raw : val;
                  const pct = numeric ? Math.min(100, Math.round((numeric / max) * 100)) : 0;
                  return el("div", { class: "bar-row" }, [
                    el("strong", { text: label }),
                    el("div", { class: "bar-track" }, el("div", { class: "bar-fill", style: `width:${pct}%;background:${ELEM_COLORS[z.element] || "var(--accent)"}` })),
                    el("span", { style: "text-align:right;font-family:var(--mono)", text: val == null ? "—" : String(val) }),
                  ]);
                })
              : [
                  el("div", {
                    style: "margin-top:.55rem;padding:.45rem .65rem;border-radius:8px;background:var(--soft);font-size:.82rem;color:var(--muted)",
                    text: isZh ? "该 Zee 基础面板待补全，请参考定位与技能说明。" : "Base stat table pending; compare role and kit notes below.",
                  }),
                ]),
          ]);
        })
      );
    }

    function updateCardStatsInPlace(cardEl, z, lv, traits) {
      const stats = calcStatsAtLevel(z, lv, traits);
      const fmtCrit = (c) => (c == null ? null : `${(c * 100).toFixed(1).replace(/\.0$/, "")}%`);
      const statVals = {
        hp: [stats.hp, stats.delta.hp > 0 ? `+${stats.delta.hp}` : ""],
        dmg: [stats.dmg, stats.delta.dmg > 0 ? `+${stats.delta.dmg}` : ""],
        def: [stats.def, stats.delta.def > 0 ? `+${stats.delta.def}` : ""],
        crit: [fmtCrit(stats.crit), stats.delta.crit > 0 ? `+${stats.delta.crit}%` : ""],
        spd: [stats.spd, stats.delta.spd > 0 ? `+${stats.delta.spd}` : ""],
      };
      for (const [k, [v, dTxt]] of Object.entries(statVals)) {
        const box = cardEl.querySelector(`[data-stat="${k}"]`);
        if (box) box.textContent = v == null ? "—" : String(v);
        const dEl = cardEl.querySelector(`[data-delta="${k}"]`);
        if (dEl) {
          dEl.textContent = dTxt;
          dEl.hidden = !dTxt;
        }
      }
      const lvLbl = cardEl.querySelector("[data-lv-label]");
      const evoLabel = stats.level >= 51 ? (isZh ? "二阶" : "EVO2") : (isZh ? "一阶" : "EVO1");
      if (lvLbl) lvLbl.textContent = `Lv.${stats.level} · ${evoLabel}`;
      const footLv = cardEl.querySelector("[data-foot-lv]");
      if (footLv) footLv.textContent = `Lv.${stats.level} (${evoLabel})`;
      const tSum = cardEl.querySelector("[data-trait-summary]");
      if (tSum) tSum.textContent = stats.traitSummary;

      const mainImg = cardEl.querySelector("img.zee-portrait:not(.evo-thumb)");
      const altImg = cardEl.querySelector("img.evo-thumb");
      const mainSrc = zeeImg(z.id, stats.stage);
      const altSrc = zeeImg(z.id, stats.stage === "evo1" ? "evo2" : "evo1");
      if (mainImg && mainSrc && mainImg.getAttribute("src") !== mainSrc) {
        mainImg.setAttribute("src", mainSrc);
        mainImg.setAttribute("alt", stats.stage === "evo1" ? z.name : (z.evo2 || z.name));
      }
      if (altImg && altSrc && altImg.getAttribute("src") !== altSrc) {
        altImg.setAttribute("src", altSrc);
        altImg.setAttribute("alt", stats.stage === "evo1" ? (z.evo2 || z.name) : z.name);
        altImg.setAttribute("title", stats.stage === "evo1" ? `EVO2: ${z.evo2}` : `EVO1: ${z.name}`);
      }
      const evo2PerkPill = cardEl.querySelector("[data-evo2-perk]");
      if (evo2PerkPill) {
        const unlocked = stats.level >= 51;
        evo2PerkPill.classList.toggle("is-locked", !unlocked);
        const pk = evo2PerkPill.dataset.evo2Perk;
        evo2PerkPill.textContent = unlocked
          ? perkLabel(pk)
          : `${perkLabel(pk)} (${isZh ? "Lv.51 二阶" : "EVO2 Lv.51"})`;
      }
    }

    const LAPSA_GEMS = {
      fipsa: { id: "100710001", name: "Spirit Blossom Gem (Fire)", shortZh: "火属性狐狸宝石", shortEn: "Fire Gem" },
      wapsa: { id: "100710002", name: "Spirit Blossom Gem (Water)", shortZh: "水属性狐狸宝石", shortEn: "Water Gem" },
      grapsa: { id: "100710003", name: "Spirit Blossom Gem (Grass)", shortZh: "草属性狐狸宝石", shortEn: "Grass Gem" },
      gaisma: { id: "100710004", name: "Spirit Blossom Gem (Radiant)", shortZh: "光辉狐狸宝石", shortEn: "Radiant Gem" },
      tumsa: { id: "100710005", name: "Spirit Blossom Gem (Dark Matter)", shortZh: "暗物质狐狸宝石", shortEn: "Dark Matter Gem" },
      kosma: { id: "100710006", name: "Spirit Blossom Gem (Astral)", shortZh: "星界狐狸宝石", shortEn: "Astral Gem" },
    };
    const makeEvoItemLink = (itemId, label, titleText) => {
      const icon = itemImg(itemId);
      return el("a", {
        class: "evo-item-link",
        href: `item.html?id=${encodeURIComponent(itemId)}`,
        title: titleText || label,
      }, [
        icon ? el("img", { class: "evo-item-icon", src: icon, alt: "", width: "16", height: "16", loading: "lazy" }) : null,
        document.createTextNode(label),
      ]);
    };
    const jumpToEvoTab = () => {
      showZTab("evolution", true);
      const tabsEl = document.getElementById("zeedex-tabs");
      if (tabsEl) tabsEl.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    function buildZeeEvoStrip(z) {
      const items = [];
      const elemName = isZh ? (ELEM_ZH[z.element] || z.element) : z.element;
      let isSpecial = false;
      if (LAPSA_GEMS[z.id]) {
        isSpecial = true;
        const g = LAPSA_GEMS[z.id];
        items.push(
          el("span", { class: "evo-pill", text: isZh ? "PEAK 宝箱 · 0 Gold 免献祭" : "PEAK Chest · 0 Gold" }),
          makeEvoItemLink(g.id, isZh ? g.shortZh : g.shortEn, g.name),
          makeEvoItemLink("100910000", isZh ? "Mr. Block 盲盒" : "Mr. Block Chest", "Mr.Block’s Chest of Wondrous Oddities"),
        );
      } else if (z.id === "moku") {
        isSpecial = true;
        items.push(
          makeEvoItemLink("101120010", isZh ? "Moku Egg" : "Moku Egg", "Moku Egg (Mulcher 1.00%)"),
          el("span", { class: "evo-pill", text: isZh ? "任意 2× 草系 Lv.50 + 150k Gold" : "Any 2× Grass Lv.50 + 150k Gold" }),
        );
      } else if (z.id === "rako") {
        isSpecial = true;
        items.push(
          el("span", { class: "evo-pill", text: isZh ? "WAKATLAN Coyote · 主线送 1 只，另凑 2× 暗物质 Lv.50 + 150k Gold" : "Coyote · 1 free from quest + 2× Dark Matter Lv.50 + 150k Gold" }),
        );
      } else if (z.id === "curve-llama") {
        isSpecial = true;
        items.push(
          el("span", { class: "evo-pill", text: isZh ? "链下 420 CRV（Curly Fries）" : "Off-chain 420 CRV (Curly Fries)" }),
        );
      } else if (z.evo2 && z.evo2 !== z.name) {
        items.push(
          el("span", { class: "evo-pill", text: isZh ? `WAKATLAN Coyote · 2× ${elemName} Lv.50 + 150k Gold` : `Coyote · 2× ${elemName} Lv.50 + 150k Gold` }),
        );
      } else {
        items.push(
          el("span", { class: "evo-pill is-none", text: isZh ? "单阶形态 · 暂无常规进化路径" : "Single-stage · no standard evolution" }),
        );
      }
      return el("div", { class: `zee-evo-strip${isSpecial ? " is-special" : ""}` }, [
        el("span", { class: "zee-perk-lbl", text: isZh ? "进化" : "Evolve" }),
        ...items,
        el("button", {
          type: "button",
          class: "evo-guide-link",
          text: isZh ? "攻略 →" : "Guide →",
          onclick: jumpToEvoTab,
        }),
      ]);
    }

    function buildZeePerkStrip(z, level) {
      const fp = z.follower_perks;
      if (!fp) return null;
      const strip = el("div", { class: "zee-perk-strip" }, [
        el("span", { class: "zee-perk-lbl", text: isZh ? "随从被动" : "Follower" }),
      ]);
      if (fp.mode === "mount") {
        strip.append(
          el("button", {
            type: "button",
            class: "perk-pill is-mount",
            title: isZh ? "官方 1.18.2 规则：可骑乘 Zee 不提供副职业被动，随行提供骑乘移速" : "Official v1.18.2 rule: mountable Zees provide mount speed instead of life-skill perks",
            text: isZh ? "🐎 可骑乘坐骑 · 无副职业被动" : "🐎 Rideable Mount · No Skill Perk",
            onclick: () => selectPerkFilter("mount"),
          })
        );
        return strip;
      }
      for (const pk of fp.evo1 || []) {
        strip.append(
          el("button", {
            type: "button",
            class: "perk-pill",
            title: perkTitle(pk),
            text: perkLabel(pk),
            onclick: () => selectPerkFilter(pk),
          })
        );
      }
      for (const pk of fp.evo2 || []) {
        const unlocked = level >= 51;
        strip.append(
          el("button", {
            type: "button",
            class: `perk-pill${unlocked ? "" : " is-locked"}`,
            "data-evo2-perk": pk,
            title: perkTitle(pk),
            text: unlocked ? perkLabel(pk) : `${perkLabel(pk)} (${isZh ? "Lv.51 二阶" : "EVO2 Lv.51"})`,
            onclick: () => selectPerkFilter(pk),
          })
        );
      }
      return strip;
    }

    function renderPerksReferenceTable() {
      const tbody = document.getElementById("zee-perks-tbody");
      if (!tbody || !DATA.follower_perks) return;
      tbody.replaceChildren(
        ...DATA.follower_perks.map((p) => {
          const matching = [];
          for (const z of DATA.species) {
            const fp = z.follower_perks || {};
            if ((fp.evo1 || []).includes(p.key)) {
              matching.push({ z, evo2Only: false });
            } else if ((fp.evo2 || []).includes(p.key)) {
              matching.push({ z, evo2Only: true });
            }
          }
          const isYield = p.kind === "yield";
          const capText = isYield
            ? (isZh ? `产出类 · 最高 ${p.max_pct}%` : `Extra Yield · ≤${p.max_pct}%`)
            : (isZh ? `省料类 · 最高 ${p.max_pct}%` : `Save Input · ≤${p.max_pct}%`);
          return el("tr", {}, [
            el("td", {}, el("button", {
              type: "button",
              class: "perk-pill",
              text: isZh ? `${p.icon || ""} ${p.zh} (${p.key})` : `${p.icon || ""} ${p.key}`,
              onclick: () => selectPerkFilter(p.key),
            })),
            el("td", {}, el("span", {
              class: `badge ${isYield ? "perk-kind-yield" : "perk-kind-save"}`,
              text: capText,
            })),
            el("td", { text: isZh ? p.desc_zh : p.en }),
            el("td", {}, el("div", { class: "perk-zee-list" }, [
              ...(p.key === "Crafting"
                ? [el("span", {
                    class: "perk-zee-chip is-note",
                    title: isZh ? "未进化基础狐狸自带制作被动" : "Unevolved Fox carries Crafting",
                    text: isZh ? "Lapsa (未进化)" : "Lapsa (Base)",
                  })]
                : []),
              ...matching.map(({ z, evo2Only }) => {
                const label = evo2Only && z.evo2 && z.evo2 !== z.name
                  ? `${z.name} → ${z.evo2} (${isZh ? "二阶" : "EVO2"})`
                  : z.name;
                return el("button", {
                  type: "button",
                  class: `perk-zee-chip${evo2Only ? " is-evo2" : ""}`,
                  text: label,
                  onclick: () => {
                    if (evo2Only && state.globalLv < 51) {
                      state.cardLevels[z.id] = 51;
                    }
                    selectPerkFilter(p.key);
                  },
                });
              }),
            ])),
          ]);
        })
      );
    }

    function renderZees() {
      const q = state.q.toLowerCase();
      const filtered = DATA.species.filter((z) => {
        if (state.element !== "all" && z.element !== state.element) return false;
        if (state.role !== "all" && z.role !== state.role) return false;
        if (state.acq === "standard" && z.acquisition !== "standard") return false;
        if (state.acq === "rare" && z.acquisition === "standard") return false;
        if (state.perk !== "all") {
          const fp = z.follower_perks || {};
          if (state.perk === "mount") {
            if (fp.mode !== "mount") return false;
          } else {
            const allP = [...(fp.evo1 || []), ...(fp.evo2 || [])];
            if (!allP.includes(state.perk)) return false;
          }
        }
        if (q) {
          const fp = z.follower_perks || {};
          const perkTokens = fp.mode === "mount"
            ? ["mount", "rideable", "坐骑", "骑乘"]
            : [...(fp.evo1 || []), ...(fp.evo2 || [])].flatMap((pk) => {
                const info = PERK_BY_KEY[pk];
                return info ? [pk, info.zh, info.en, info.desc_zh] : [pk];
              });
          const hay = [z.name, z.evo2, z.element, ELEM_ZH[z.element] || "", z.role, ROLE_ZH[z.role] || "", z.note_en, z.note_zh, ...perkTokens, ...(z.abilities || []), ...(z.abilities_zh || [])].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      countEl.textContent = isZh
        ? `显示 ${filtered.length} / ${DATA.species.length} 种 Zee`
        : `Showing ${filtered.length} / ${DATA.species.length} Zees`;

      grid.replaceChildren(
        ...filtered.map((z) => {
          const curLv = getCardLv(z.id);
          const curTraits = getCardTraits(z.id);
          const stats = calcStatsAtLevel(z, curLv, curTraits);
          const color = ELEM_COLORS[z.element] || "var(--accent)";
          const pinned = state.compare.includes(z.id);
          const acqBadgeClass = z.acquisition === "standard" ? "badge-official" : z.acquisition === "world_boss" ? "badge-verified" : "badge-warn";
          const mainStage = stats.stage;
          const altStage = mainStage === "evo1" ? "evo2" : "evo1";
          const mainSrc = zeeImg(z.id, mainStage);
          const altSrc = zeeImg(z.id, altStage);
          const hasDistinctEvo = mainSrc && altSrc && mainSrc !== altSrc;
          const evoLabel = stats.level >= 51 ? (isZh ? "二阶" : "EVO2") : (isZh ? "一阶" : "EVO1");
          const fmtCrit = (c) => (c == null ? null : `${(c * 100).toFixed(1).replace(/\.0$/, "")}%`);

          const traitHost = el("div", { class: "zee-trait-host" });
          const mountCardTraitEditor = () => {
            const activeTraits = getCardTraits(z.id);
            traitHost.replaceChildren(
              buildTraitEditor(activeTraits, (next) => {
                state.cardTraits[z.id] = next;
                updateCardStatsInPlace(card, z, getCardLv(z.id), next);
                mountCardTraitEditor();
                if (state.compare.includes(z.id)) renderCompare();
              }, true)
            );
          };

          const card = el("article", { class: "zee-card", style: `border-top-color:${color}` }, [
            el("div", { class: "zee-head" }, [
              el("div", { class: "zee-head-main" }, [
                mainSrc
                  ? el("div", { class: "zee-art-stack" }, [
                      el("img", { class: "zee-portrait", src: mainSrc, alt: mainStage === "evo1" ? z.name : (z.evo2 || z.name), width: "68", height: "68", loading: "lazy" }),
                      hasDistinctEvo
                        ? el("img", {
                            class: "zee-portrait evo-thumb",
                            src: altSrc,
                            alt: mainStage === "evo1" ? (z.evo2 || z.name) : z.name,
                            title: mainStage === "evo1" ? `EVO2: ${z.evo2}` : `EVO1: ${z.name}`,
                            width: "34",
                            height: "34",
                            loading: "lazy",
                          })
                        : null,
                    ])
                  : null,
                el("div", {}, [
                  el("h3", { class: "zee-title" }, [
                    el("span", { text: z.name }),
                    z.evo2 && z.evo2 !== z.name ? el("span", { class: "zee-evo", text: `→ ${z.evo2}` }) : null,
                  ]),
                  el("div", { class: "zee-badges", style: "margin-top:.35rem" }, [
                    el("span", { class: "badge badge-mono" }, [
                      el("span", { class: "elem-dot", style: `background:${color}` }),
                      document.createTextNode(isZh ? ELEM_ZH[z.element] || z.element : z.element),
                    ]),
                    el("span", { class: "badge badge-mono", text: isZh ? ROLE_ZH[z.role] || z.role : z.role }),
                    el("span", { class: `badge ${acqBadgeClass}`, text: isZh ? z.acquisition_zh : z.acquisition_en }),
                  ]),
                ]),
              ]),
              el("button", {
                type: "button",
                class: "pill-btn",
                "aria-pressed": String(pinned),
                text: pinned ? (isZh ? "✓ 已选对比" : "✓ Comparing") : (isZh ? "+ 对比" : "+ Compare"),
                onclick: () => toggleCompare(z.id),
              }),
            ]),
            buildZeePerkStrip(z, curLv),
            buildZeeEvoStrip(z),
            hasStats(stats)
              ? el("div", { class: "zee-lv-bar" }, [
                  el("div", { class: "zee-lv-head" }, [
                    el("span", { class: "zee-lv-tag", "data-lv-label": "1", text: `Lv.${stats.level} · ${evoLabel}` }),
                    el("div", { class: "zee-lv-mini-btns" }, [1, 50, 51, 99].map((preset) =>
                      el("button", {
                        type: "button",
                        class: "mini-lv-btn",
                        text: `L${preset}`,
                        onclick: () => {
                          state.cardLevels[z.id] = preset;
                          const inp = card.querySelector("input.zee-lv-slider");
                          if (inp) inp.value = String(preset);
                          updateCardStatsInPlace(card, z, preset, getCardTraits(z.id));
                          if (state.compare.includes(z.id)) renderCompare();
                        },
                      })
                    )),
                  ]),
                  el("input", {
                    type: "range",
                    class: "zee-lv-slider",
                    min: "1",
                    max: "99",
                    value: String(curLv),
                    "aria-label": `${z.name} Level`,
                    oninput: (ev) => {
                      const nextLv = Number(ev.target.value);
                      state.cardLevels[z.id] = nextLv;
                      updateCardStatsInPlace(card, z, nextLv, getCardTraits(z.id));
                      if (state.compare.includes(z.id)) renderCompare();
                    },
                  }),
                ])
              : null,
            hasStats(stats)
              ? el("div", { class: "stat-bars" }, [
                  ["hp", "HP", stats.hp, stats.delta.hp > 0 ? `+${stats.delta.hp}` : ""],
                  ["dmg", "DMG", stats.dmg, stats.delta.dmg > 0 ? `+${stats.delta.dmg}` : ""],
                  ["def", "DEF", stats.def, stats.delta.def > 0 ? `+${stats.delta.def}` : ""],
                  ["crit", "CRIT", fmtCrit(stats.crit), stats.delta.crit > 0 ? `+${stats.delta.crit}%` : ""],
                  ["spd", "SPD", stats.spd, stats.delta.spd > 0 ? `+${stats.delta.spd}` : ""],
                ].map(([k, lbl, val, dTxt]) =>
                  el("div", { class: "stat-box" }, [
                    el("span", { text: lbl }),
                    el("strong", { "data-stat": k, text: val == null ? "—" : String(val) }),
                    el("small", { class: "stat-delta", "data-delta": k, text: dTxt, hidden: !dTxt }),
                  ])
                ))
              : el("div", { style: "padding:.45rem .65rem;border-radius:8px;background:var(--soft);font-size:.82rem;color:var(--muted)", text: isZh ? "基础面板待补全，可直接查看下方定位与技能特点。" : "Base stat table pending; see role, acquisition & abilities below." }),
            hasStats(stats)
              ? el("details", { class: "zee-trait-details" }, [
                  el("summary", { class: "zee-trait-summary" }, [
                    el("span", { text: isZh ? "⚡ 4 词条 Power Up 加点" : "⚡ 4-Trait Power Up" }),
                    el("span", { class: "badge badge-mono", "data-trait-summary": "1", text: stats.traitSummary }),
                  ]),
                  traitHost,
                ])
              : null,
            el("p", { class: "zee-note", text: isZh ? z.note_zh : z.note_en }),
            ((isZh && z.abilities_zh?.length) ? z.abilities_zh : (z.abilities || [])).length
              ? (() => {
                  const abList = (isZh && z.abilities_zh?.length) ? z.abilities_zh : (z.abilities || []);
                  const evo3Set = new Set(z.evo3_ability_indices || []);
                  const evo3Count = abList.reduce((acc, _, idx) => acc + (evo3Set.has(idx) ? 1 : 0), 0);
                  const liveCount = abList.length - evo3Count;
                  const summaryText = evo3Count > 0
                    ? (isZh ? `展开技能详情 (${liveCount} 实装 + ${evo3Count} 三阶未实装)` : `Abilities (${liveCount} live + ${evo3Count} EVO3 unreleased)`)
                    : (isZh ? `展开技能详情 (${abList.length})` : `Abilities (${abList.length})`);
                  const amaHref = `${ROOT}${isZh ? "zh/" : ""}2026-12-17.html#section-4`;
                  return el("details", {}, [
                    el("summary", { style: "cursor:pointer;font-size:.85rem;font-weight:700;color:var(--green)", text: summaryText }),
                    el("ul", { class: "zee-abilities" }, abList.map((ab, idx) =>
                      evo3Set.has(idx)
                        ? el("li", { class: "zee-ability-evo3" }, [
                            el("span", { class: "badge badge-warn zee-ability-badge", text: isZh ? "三阶 · 未实装" : "EVO3 · Unreleased" }),
                            document.createTextNode(ab),
                          ])
                        : el("li", { text: ab })
                    )),
                    evo3Count > 0
                      ? el("p", { class: "zee-evo3-note" }, [
                          document.createTextNode(isZh
                            ? "注：标有「三阶 · 未实装」的技能源自老版本游戏白皮书，最终以游戏实装为准；根据最近一期 AMA（2026-12-17），三阶进化在 2027 年预计不会实装（概率 0%）。"
                            : "Note: Abilities marked \"EVO3 · Unreleased\" come from an older game whitepaper and remain subject to final in-game release. Per the Dec 17, 2026 AMA, EVO3 is not expected to ship in 2027 (0% probability). "),
                          el("a", { href: amaHref, text: isZh ? "查看 AMA 原文 ↗" : "Read AMA recap ↗" }),
                        ])
                      : null,
                  ]);
                })()
              : null,
            el("div", { class: "zee-foot" }, [
              el("span", { text: isZh ? `${ELEM_ZH[z.element] || z.element} · ${ROLE_ZH[z.role] || z.role}` : `${z.element} · ${z.role}` }),
              el("span", { "data-foot-lv": "1", text: `Lv.${stats.level} (${evoLabel})` }),
            ]),
          ]);
          if (hasStats(stats)) mountCardTraitEditor();
          return card;
        })
      );
    }

    syncGlobalLevelUI();
    renderGlobalTraitsUI();
    renderPerksReferenceTable();
    renderCompare();
    renderZees();
  }

  /* ============================================================
   * 2. SETS, TIERED EQUIPMENT, STASH PROPS & ITEM DETAIL PAGE
   * ============================================================ */
  const itemsApp = document.getElementById("items-app");
  const itemDetailApp = document.getElementById("item-detail-app");
  if ((itemsApp || itemDetailApp) && DATA.items && DATA.gear) {
    const setChildren = (node, list) => {
      if (!node) return;
      const arr = (Array.isArray(list) ? list : [list]).filter((x) => x != null && x !== false);
      node.replaceChildren(...arr);
    };

    const TRAIT_META = {
      hp: { emoji: "❤️", zh: "生命值", en: "HP" },
      dmg: { emoji: "⚔️", zh: "攻击力", en: "DMG" },
      def: { emoji: "🛡️", zh: "防御力", en: "DEF" },
      spd: { emoji: "⚡", zh: "速度", en: "SPD" },
      crit: { emoji: "🎯", zh: "暴击率", en: "Crit Chance" },
    };
    const SLOT_META = {
      mask: { emoji: "🎭", zh: "面具", en: "Mask", order: 2 },
      shirt: { emoji: "👕", zh: "上衣", en: "Top", order: 3 },
      pants: { emoji: "👖", zh: "裤子", en: "Bottoms", order: 4 },
      weapon: { emoji: "⚔️", zh: "主手", en: "Main Hand", order: 0 },
      offhand: { emoji: "🛡️", zh: "副手", en: "Off-Hand", order: 1 },
      ring: { emoji: "💍", zh: "戒指", en: "Ring", order: 5 },
      necklace: { emoji: "📿", zh: "项链", en: "Necklace", order: 6 },
      bag: { emoji: "🎒", zh: "背包", en: "Bag", order: 7 },
    };
    const RARITY_TIERS = [
      { id: "Legendary", emoji: "🌟", zh: "传奇装备 · Legendary", en: "Legendary Equipment" },
      { id: "Epic", emoji: "💜", zh: "史诗装备 · Epic", en: "Epic Equipment" },
      { id: "Rare", emoji: "💙", zh: "稀有装备 · Rare", en: "Rare Equipment" },
      { id: "Common", emoji: "⚪", zh: "普通装备 · Common", en: "Common Equipment" },
    ];
    const STAT_FOCUS_OPTIONS = [
      { id: "dmg", zh: "⚔️ 加攻击", en: "⚔️ +DMG" },
      { id: "def", zh: "🛡️ 加防御", en: "🛡️ +DEF" },
      { id: "hp", zh: "❤️ 加血量", en: "❤️ +HP" },
      { id: "spd", zh: "⚡ 加速度", en: "⚡ +SPD" },
      { id: "crit", zh: "🎯 加暴击", en: "🎯 +CRIT" },
      { id: "special", zh: "✨ 带特效", en: "✨ Special" },
      { id: "set", zh: "🧩 套装单件", en: "🧩 Set Piece" },
    ];

    const itemsById = Object.fromEntries(DATA.items.items.map((it) => [String(it.id), it]));
    const setsById = Object.fromEntries((DATA.gear.sets || []).map((s) => [s.id, s]));
    const keyItemById = Object.fromEntries((DATA.gear.key_items || []).map((g) => [String(g.item_id), g]));
    const catLabels = Object.fromEntries(DATA.items.categories.map((c) => [c.id, isZh ? c.zh : c.en]));
    const propGroups = Array.isArray(DATA.items.prop_groups) ? DATA.items.prop_groups : [];
    const propGroupById = Object.fromEntries(propGroups.map((g) => [g.id, g]));

    const itemDetailHref = (id) => `item.html?id=${encodeURIComponent(String(id))}`;
    const itemDisplayName = (it) => (isZh && it.name_zh ? `${it.name_zh} · ${it.name}` : it.name);
    const itemShortName = (it) => (isZh && it.name_zh ? it.name_zh : it.name);
    const slotLabel = (slot, withEmoji = true) => {
      const m = SLOT_META[slot];
      if (!m) return "";
      const txt = isZh ? m.zh : m.en;
      return withEmoji ? `${m.emoji} ${txt}` : txt;
    };
    const fmtTraitVal = (st) => {
      const sign = st.value > 0 ? "+" : "";
      return `${sign}${st.value}${st.unit === "pct" ? "%" : ""}`;
    };
    const hasPositiveStat = (it, statKey) =>
      Array.isArray(it.stats) && it.stats.some((st) => st.stat === statKey && Number(st.value) > 0);

    const renderTraitList = (stats, cls = "") => {
      if (!Array.isArray(stats) || !stats.length) return null;
      return el(
        "ul",
        { class: `trait-list${cls ? " " + cls : ""}` },
        stats.map((st) => {
          const meta = TRAIT_META[st.stat] || { emoji: "🔹", zh: st.stat.toUpperCase(), en: st.stat.toUpperCase() };
          const signCls = st.value > 0 ? "is-pos" : st.value < 0 ? "is-neg" : "is-neutral";
          return el("li", { class: `trait-row ${signCls}` }, [
            el("span", { class: "trait-name" }, [
              el("span", { class: "trait-emoji", "aria-hidden": "true", text: meta.emoji }),
              el("span", { class: "trait-label", text: isZh ? meta.zh : meta.en }),
            ]),
            el("span", { class: "trait-val", text: fmtTraitVal(st) }),
          ]);
        })
      );
    };

    const renderSpecialBox = (it, compact = false) => {
      const text = isZh ? (it.special_zh || it.special_en) : (it.special_en || it.special_zh);
      if (!text) return null;
      const isLegendary = it.rarity === "Legendary" || it.rarity === "Mythic";
      const heading = isLegendary
        ? (isZh ? "✨ 传奇特效" : "✨ Legendary Effect")
        : (isZh ? "✨ 专属特效" : "✨ Special Effect");
      return el("div", { class: `effect-box ${isLegendary ? "is-legendary" : "is-special"}${compact ? " compact" : ""}` }, [
        el("div", { class: "effect-box-title", text: heading }),
        el("p", { class: "effect-box-body", text }),
      ]);
    };

    const renderSetBonusBox = (setObj, compact = false) => {
      if (!setObj) return null;
      const text = isZh ? (setObj.effect_zh || setObj.effect_en) : (setObj.effect_en || setObj.effect_zh);
      if (!text) return null;
      const title = isZh
        ? `🧩 套装效果 · ${setObj.zh}`
        : `🧩 Set Bonus · ${setObj.name}`;
      return el("div", { class: `effect-box is-set${compact ? " compact" : ""}` }, [
        el("div", { class: "effect-box-title", text: title }),
        el("p", { class: "effect-box-body", text }),
      ]);
    };

    const statsKey = (stats) => JSON.stringify(stats || []);

    // Shared Hover / Focus Quick-Preview Tooltip for any [data-item-id] trigger
    const canHover = Boolean(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    const tipEl = el("div", {
      id: "item-hover-card",
      class: "item-hover-card",
      role: "tooltip",
      hidden: true,
    });
    document.body.append(tipEl);
    let activeTrigger = null;

    const positionTooltip = (anchor) => {
      if (!anchor || tipEl.hidden) return;
      const rect = anchor.getBoundingClientRect();
      const pad = 12;
      const tipW = tipEl.offsetWidth || 300;
      const tipH = tipEl.offsetHeight || 180;
      let left = rect.right + 10;
      if (left + tipW > window.innerWidth - pad) {
        left = rect.left - tipW - 10;
      }
      if (left < pad) {
        left = Math.max(pad, Math.min(rect.left, window.innerWidth - tipW - pad));
      }
      let top = rect.top;
      if (top + tipH > window.innerHeight - pad) {
        top = window.innerHeight - tipH - pad;
      }
      if (top < pad) top = pad;
      tipEl.style.left = `${Math.round(left)}px`;
      tipEl.style.top = `${Math.round(top)}px`;
    };

    const hideTooltip = () => {
      activeTrigger = null;
      tipEl.hidden = true;
    };

    const showTooltipFor = (anchor) => {
      const iid = anchor?.dataset?.itemId;
      const it = iid ? itemsById[iid] : null;
      if (!it) {
        hideTooltip();
        return;
      }
      activeTrigger = anchor;
      const src = itemImg(it.id);
      const setObj = it.set_id ? setsById[it.set_id] : null;
      const pg = it.prop_group ? propGroupById[it.prop_group] : null;
      const traitsNode = renderTraitList(it.stats, "compact");
      const specialNode = renderSpecialBox(it, true);
      const setNode = setObj ? renderSetBonusBox(setObj, true) : null;
      const srcShort = isZh ? (it.source_short_zh || "") : (it.source_short_en || "");
      const fallbackText = it.category === "equipment"
        ? (it.stats_pending
            ? (isZh ? "基础属性数值待补充（以游戏内预览为准）" : "Base stats pending (check in-game preview)")
            : (isZh ? "无基础面板加成（功能 / 特效 / 外观装）" : "No base stat modifiers"))
        : (it.desc && it.desc !== "Zeeverse in-game item." ? it.desc : (isZh ? "游戏内常用道具" : "In-game utility item"));

      tipEl.className = `item-hover-card rarity-frame-${it.rarity || "Common"}`;
      setChildren(tipEl, [
        el("div", { class: "hover-card-head" }, [
          src ? el("img", { class: `item-icon sm rarity-ring-${it.rarity}`, src, alt: it.name, width: "38", height: "38" }) : null,
          el("div", { class: "hover-card-titles" }, [
            el("strong", { class: `hover-card-name rarity-${it.rarity}`, text: itemShortName(it) }),
            isZh && it.name_zh ? el("span", { class: "hover-card-en", text: it.name }) : null,
            el("div", { class: "hover-card-meta" }, [
              el("span", { class: `rarity-pill rarity-${it.rarity}`, text: it.rarity }),
              it.slot ? el("span", { class: "slot-pill", text: slotLabel(it.slot) }) : null,
              !it.slot && pg ? el("span", { class: "slot-pill", text: `${pg.emoji} ${isZh ? pg.zh : pg.en}` }) : null,
            ]),
          ]),
        ]),
        traitsNode
          ? el("div", { class: "hover-card-section" }, [
              el("div", { class: "hover-card-sec-lbl", text: isZh ? "属性加成 · Traits" : "Traits" }),
              traitsNode,
            ])
          : (fallbackText ? el("p", { class: "hover-card-empty", text: fallbackText }) : null),
        specialNode,
        setNode,
        srcShort
          ? el("div", { class: "hover-card-source", text: `📍 ${isZh ? "获取" : "Source"}: ${srcShort}` })
          : null,
        el("div", {
          class: "hover-card-foot",
          text: it.category === "equipment"
            ? (isZh ? "点击查看获取途径、配装引用与详情 →" : "Click for source, builds & full details →")
            : (isZh ? "点击查看获取途径与完整详情 →" : "Click for acquisition source & details →"),
        }),
      ]);
      tipEl.hidden = false;
      positionTooltip(anchor);
    };

    const scopeRoot = itemsApp || itemDetailApp;
    if (canHover) {
      scopeRoot.addEventListener("pointerover", (e) => {
        if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
        const trigger = e.target.closest("[data-item-id]");
        if (!trigger || !scopeRoot.contains(trigger)) return;
        if (trigger === activeTrigger && !tipEl.hidden) return;
        showTooltipFor(trigger);
      });
      scopeRoot.addEventListener("pointerout", (e) => {
        if (!activeTrigger) return;
        const next = e.relatedTarget?.closest?.("[data-item-id]");
        if (next && next === activeTrigger) return;
        if (next && scopeRoot.contains(next)) {
          showTooltipFor(next);
          return;
        }
        hideTooltip();
      });
    }
    scopeRoot.addEventListener("focusin", (e) => {
      const trigger = e.target.closest("[data-item-id]");
      if (trigger && scopeRoot.contains(trigger) && canHover) showTooltipFor(trigger);
    });
    scopeRoot.addEventListener("focusout", () => hideTooltip());
    window.addEventListener("scroll", hideTooltip, { passive: true });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") hideTooltip();
    });

    /* --- 2A. 3-TAB SETS / COMPACT TIERED EQUIPMENT / STASH PROPS PAGE (db/items.html) --- */
    if (itemsApp) {
      const tabButtons = Array.from(itemsApp.querySelectorAll("[data-tab]"));
      const tabPanels = {
        sets: document.getElementById("panel-sets"),
        equipment: document.getElementById("panel-equipment"),
        props: document.getElementById("panel-props"),
      };
      const showTab = (name) => {
        const target = tabPanels[name] ? name : "sets";
        hideTooltip();
        for (const b of tabButtons) b.setAttribute("aria-selected", String(b.dataset.tab === target));
        for (const [k, p] of Object.entries(tabPanels)) if (p) p.hidden = k !== target;
      };
      tabButtons.forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
      itemsApp.addEventListener("click", (e) => {
        const jump = e.target.closest("[data-jump-tab]");
        if (!jump) return;
        e.preventDefault();
        showTab(jump.dataset.jumpTab);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      const normSearch = (s) =>
        String(s || "").normalize("NFKC").replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();

      const allEquipment = DATA.items.items.filter((it) => it.category === "equipment");
      const allProps = DATA.items.items.filter((it) => it.category !== "equipment");

      // ---- TAB 1: 9 OFFICIAL SETS (Set Bonus focus; piece stats live on hover/detail!) ----
      const setsGrid = document.getElementById("sets-grid");
      if (setsGrid) {
        setChildren(
          setsGrid,
          DATA.gear.sets.map((s) => {
            const pieces = (s.item_ids || []).map((iid) => itemsById[String(iid)]).filter(Boolean);
            const pieceChips = pieces.map((it) => {
              const src = itemImg(it.id);
              const sLbl = it.slot ? slotLabel(it.slot, false) : itemShortName(it);
              return el("a", {
                class: `gear-piece-chip rarity-chip-${it.rarity || "Common"}`,
                href: itemDetailHref(it.id),
                "data-item-id": it.id,
                "aria-label": `${itemDisplayName(it)} (${it.rarity})`,
              }, [
                src ? el("img", { class: "item-icon", src, alt: it.name, width: "42", height: "42", loading: "lazy" }) : null,
                el("span", { class: "gear-piece-slot", text: sLbl }),
              ]);
            });
            const setSrc = pieces[0]
              ? (isZh ? pieces[0].source_short_zh : pieces[0].source_short_en)
              : "";

            return el("article", { class: "gear-card set-card", id: s.id || undefined }, [
              pieceChips.length ? el("div", { class: "gear-art-strip" }, pieceChips) : null,
              el("h3", {}, [
                el("span", { text: isZh ? `${s.zh} · ${s.name}` : s.name }),
                el("span", { class: "badge badge-official", text: "v1.21.2" }),
              ]),
              el("p", { class: "gear-pieces-meta", text: isZh ? s.pieces_zh : s.pieces }),
              el("div", { class: "gear-card-bottom" }, [
                renderSetBonusBox(s, false),
                setSrc ? el("div", { class: "item-source-line", text: `📍 ${isZh ? "获取来源" : "Source"}：${setSrc}` }) : null,
                (isZh ? s.note_zh : s.note_en)
                  ? el("p", { class: "gear-note-muted", text: isZh ? s.note_zh : s.note_en })
                  : null,
              ]),
            ]);
          })
        );
      }

      // ---- TAB 2: ALL EQUIPMENT — COMPACT 3-COL SCANNABLE TILES + MULTI-FILTER ----
      const eqSearch = document.getElementById("eq-search");
      const eqCount = document.getElementById("eq-count");
      const eqReset = document.getElementById("eq-reset");
      const eqRarityHost = document.getElementById("eq-rarity-pills");
      const eqSlotHost = document.getElementById("eq-slot-pills");
      const eqStatHost = document.getElementById("eq-stat-pills");
      const eqSections = document.getElementById("equipment-sections");

      const eqState = {
        q: "",
        rarity: "all",
        slot: "all",
        focus: new Set(),
      };

      const renderEquipmentFilters = () => {
        if (eqRarityHost) {
          const rarCounts = {};
          for (const it of allEquipment) rarCounts[it.rarity] = (rarCounts[it.rarity] || 0) + 1;
          const pills = [
            { id: "all", label: isZh ? `全部 (${allEquipment.length})` : `All (${allEquipment.length})`, cls: "" },
            ...RARITY_TIERS.filter((t) => rarCounts[t.id]).map((t) => ({
              id: t.id,
              label: `${t.emoji} ${t.id} (${rarCounts[t.id]})`,
              cls: `rarity-${t.id}`,
            })),
          ];
          setChildren(
            eqRarityHost,
            pills.map((p) =>
              el("button", {
                type: "button",
                class: `pill-btn filter-chip${p.cls ? " " + p.cls : ""}${eqState.rarity === p.id ? " active" : ""}`,
                "aria-pressed": String(eqState.rarity === p.id),
                text: p.label,
                onclick: () => {
                  eqState.rarity = p.id;
                  renderEquipmentFilters();
                  renderEquipment();
                },
              })
            )
          );
        }

        if (eqSlotHost) {
          const slotCounts = {};
          for (const it of allEquipment) if (it.slot) slotCounts[it.slot] = (slotCounts[it.slot] || 0) + 1;
          const orderedSlots = Object.keys(SLOT_META)
            .filter((k) => slotCounts[k])
            .sort((a, b) => SLOT_META[a].order - SLOT_META[b].order);
          const pills = [
            { id: "all", label: isZh ? "全部部位" : "All Slots" },
            ...orderedSlots.map((k) => ({ id: k, label: `${slotLabel(k)} (${slotCounts[k]})` })),
          ];
          setChildren(
            eqSlotHost,
            pills.map((p) =>
              el("button", {
                type: "button",
                class: `pill-btn filter-chip${eqState.slot === p.id ? " active" : ""}`,
                "aria-pressed": String(eqState.slot === p.id),
                text: p.label,
                onclick: () => {
                  eqState.slot = p.id;
                  renderEquipmentFilters();
                  renderEquipment();
                },
              })
            )
          );
        }

        if (eqStatHost) {
          setChildren(
            eqStatHost,
            STAT_FOCUS_OPTIONS.map((opt) => {
              const active = eqState.focus.has(opt.id);
              return el("button", {
                type: "button",
                class: `pill-btn filter-chip${active ? " active" : ""}`,
                "aria-pressed": String(active),
                text: isZh ? opt.zh : opt.en,
                onclick: () => {
                  if (eqState.focus.has(opt.id)) eqState.focus.delete(opt.id);
                  else eqState.focus.add(opt.id);
                  renderEquipmentFilters();
                  renderEquipment();
                },
              });
            })
          );
        }
      };

      const renderMiniStatChips = (stats) => {
        if (!Array.isArray(stats) || !stats.length) return null;
        return el(
          "div",
          { class: "stat-chip-row" },
          stats.map((st) => {
            const meta = TRAIT_META[st.stat] || { emoji: "🔹" };
            const signCls = st.value > 0 ? "is-pos" : st.value < 0 ? "is-neg" : "";
            return el("span", { class: `stat-mini-chip ${signCls}`, text: `${meta.emoji}${fmtTraitVal(st)}` });
          })
        );
      };

      const renderEquipmentTile = (it) => {
        const src = itemImg(it.id);
        const href = itemDetailHref(it.id);
        const keyObj = keyItemById[it.id] || null;
        const setObj = it.set_id ? setsById[it.set_id] : null;
        const hasSpecial = Boolean(it.special_zh || it.special_en);
        const isLeg = it.rarity === "Legendary" || it.rarity === "Mythic";
        const statChips = renderMiniStatChips(it.stats);
        const srcShort = isZh ? (it.source_short_zh || "") : (it.source_short_en || "");

        return el("a", {
          class: `eq-tile rarity-accent-${it.rarity || "Common"}`,
          id: keyObj?.id || `item-${it.id}`,
          href,
          "data-item-id": it.id,
        }, [
          el("div", { class: "eq-tile-top" }, [
            src
              ? el("img", { class: `item-icon rarity-ring-${it.rarity || "Common"}`, src, alt: it.name, width: "44", height: "44", loading: "lazy" })
              : null,
            el("div", { class: "eq-tile-titles" }, [
              el("strong", { class: `eq-tile-name rarity-${it.rarity || "Common"}`, text: itemShortName(it) }),
              isZh && it.name_zh ? el("span", { class: "item-sub-en", text: it.name }) : null,
              el("div", { class: "eq-tile-tags" }, [
                it.slot ? el("span", { class: "slot-pill", text: slotLabel(it.slot) }) : null,
                hasSpecial
                  ? el("span", {
                      class: `micro-tag ${isLeg ? "is-leg" : "is-spec"}`,
                      text: isLeg ? (isZh ? "✨ 传奇特效" : "✨ Legendary") : (isZh ? "✨ 特效" : "✨ Passive"),
                    })
                  : null,
                setObj
                  ? el("span", { class: "micro-tag is-set", text: `🧩 ${isZh ? setObj.zh : setObj.name}` })
                  : null,
              ]),
            ]),
          ]),
          statChips || el("div", {
            class: "eq-tile-nostat",
            text: hasSpecial
              ? (isZh ? "纯特效装备（悬停看详情）" : "Passive-only gear (hover for effect)")
              : (isZh ? "基础 / 外观装备" : "Starter / Cosmetic"),
          }),
          srcShort
            ? el("div", { class: "tile-source-foot", text: `📍 ${srcShort}` })
            : null,
        ]);
      };

      const renderEquipment = () => {
        if (!eqSections) return;
        const rawQ = normSearch(eqState.q);
        const q = rawQ.replace(/^#(?=\d+$)/, "");
        const filtered = allEquipment.filter((it) => {
          if (eqState.rarity !== "all" && it.rarity !== eqState.rarity) return false;
          if (eqState.slot !== "all" && it.slot !== eqState.slot) return false;
          for (const fk of eqState.focus) {
            if (fk === "special") {
              if (!it.special_en && !it.special_zh) return false;
            } else if (fk === "set") {
              if (!it.set_id) return false;
            } else if (!hasPositiveStat(it, fk)) {
              return false;
            }
          }
          if (q) {
            const hay = normSearch([
              it.name, it.name_zh || "", it.id, it.rarity,
              it.slot ? slotLabel(it.slot, false) : "",
              it.set_name || "", it.set_zh || "",
              it.special_en || "", it.special_zh || "",
              it.set_bonus_en || "", it.set_bonus_zh || "",
              it.source_short_zh || "", it.source_short_en || "",
              (it.drop_rates || []).map((r) => `${r.source_zh || ""} ${r.source_en || ""} ${r.rate_zh || ""} ${r.rate_en || ""}`).join(" "),
              it.flavor || "", it.collection || "",
            ].join(" "));
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        const hasActiveFilter = Boolean(q || eqState.rarity !== "all" || eqState.slot !== "all" || eqState.focus.size > 0);
        if (eqReset) eqReset.hidden = !hasActiveFilter;
        if (eqCount) {
          eqCount.textContent = isZh
            ? `命中 ${filtered.length} / ${allEquipment.length} 件装备（悬停速览完整属性，点击看详情）`
            : `Showing ${filtered.length} / ${allEquipment.length} equipment (hover for stats, click for details)`;
        }

        if (!filtered.length) {
          setChildren(eqSections, [
            el("div", { class: "empty-filter-box" }, [
              el("p", { text: isZh ? "当前筛选条件下暂无匹配装备，试试放宽属性条件或点击重置筛选。" : "No equipment matches the active filters. Try clearing one or more filters." }),
            ]),
          ]);
          return;
        }

        const sections = [];
        for (const tier of RARITY_TIERS) {
          const group = filtered.filter((it) => it.rarity === tier.id);
          if (!group.length) continue;
          group.sort((a, b) => {
            const aSpec = (a.special_en || a.set_id) ? 0 : 1;
            const bSpec = (b.special_en || b.set_id) ? 0 : 1;
            if (aSpec !== bSpec) return aSpec - bSpec;
            const aStats = (a.stats?.length || 0) > 0 ? 0 : 1;
            const bStats = (b.stats?.length || 0) > 0 ? 0 : 1;
            if (aStats !== bStats) return aStats - bStats;
            const aSlot = SLOT_META[a.slot]?.order ?? 99;
            const bSlot = SLOT_META[b.slot]?.order ?? 99;
            if (aSlot !== bSlot) return aSlot - bSlot;
            return a.name.localeCompare(b.name);
          });
          sections.push(
            el("section", { class: "tier-group" }, [
              el("div", { class: `tier-group-head rarity-head-${tier.id}` }, [
                el("h2", { class: `tier-group-title rarity-${tier.id}`, text: `${tier.emoji} ${isZh ? tier.zh : tier.en}` }),
                el("span", { class: "badge badge-mono", text: isZh ? `${group.length} 件` : `${group.length} items` }),
              ]),
              el("div", { class: "eq-tile-grid" }, group.map(renderEquipmentTile)),
            ])
          );
        }
        setChildren(eqSections, sections);
      };

      eqSearch?.addEventListener("input", () => {
        eqState.q = eqSearch.value;
        renderEquipment();
      });
      eqReset?.addEventListener("click", () => {
        eqState.q = "";
        eqState.rarity = "all";
        eqState.slot = "all";
        eqState.focus.clear();
        if (eqSearch) eqSearch.value = "";
        renderEquipmentFilters();
        renderEquipment();
      });

      // ---- TAB 3: OTHER ITEMS — COMPACT 3-COL STASH TILES (icon + name + source; hover for full desc) ----
      const propSearch = document.getElementById("prop-search");
      const propRarity = document.getElementById("prop-rarity");
      const propCount = document.getElementById("prop-count");
      const propGroupHost = document.getElementById("prop-group-pills");
      const propSections = document.getElementById("props-sections");
      const rodWarn = document.getElementById("rod-warning");

      const propState = {
        q: "",
        rarity: "all",
        group: "all",
      };

      const renderPropGroupPills = () => {
        if (!propGroupHost) return;
        const pills = [
          { id: "all", label: isZh ? `📦 全部道具 (${allProps.length})` : `📦 All Items (${allProps.length})` },
          ...propGroups.map((g) => ({
            id: g.id,
            label: `${g.emoji} ${isZh ? g.zh : g.en} (${g.count})`,
          })),
        ];
        setChildren(
          propGroupHost,
          pills.map((p) =>
            el("button", {
              type: "button",
              class: `pill-btn filter-chip${propState.group === p.id ? " active" : ""}`,
              "aria-pressed": String(propState.group === p.id),
              text: p.label,
              onclick: () => {
                propState.group = p.id;
                renderPropGroupPills();
                renderProps();
              },
            })
          )
        );
      };

      const renderPropTile = (it) => {
        const src = itemImg(it.id);
        const href = itemDetailHref(it.id);
        const srcShort = isZh ? (it.source_short_zh || "") : (it.source_short_en || "");
        return el("a", {
          class: `prop-card rarity-chip-${it.rarity || "Common"}`,
          href,
          "data-item-id": it.id,
        }, [
          src ? el("img", { class: `item-icon sm rarity-ring-${it.rarity}`, src, alt: it.name, width: "40", height: "40", loading: "lazy" }) : null,
          el("div", { class: "prop-card-body" }, [
            el("div", { class: "prop-card-head" }, [
              el("strong", { class: `prop-card-name rarity-${it.rarity}`, text: itemShortName(it) }),
              it.rarity !== "Common" ? el("span", { class: `rarity-pill rarity-${it.rarity}`, text: it.rarity }) : null,
            ]),
            isZh && it.name_zh ? el("div", { class: "item-sub-en", text: it.name }) : null,
            srcShort ? el("div", { class: "tile-source-foot", text: `📍 ${srcShort}` }) : null,
          ]),
        ]);
      };

      const renderProps = () => {
        if (!propSections) return;
        const rawQ = normSearch(propState.q);
        const q = rawQ.replace(/^#(?=\d+$)/, "");
        const filtered = allProps.filter((it) => {
          if (propState.group !== "all" && it.prop_group !== propState.group) return false;
          if (propState.rarity !== "all" && it.rarity !== propState.rarity) return false;
          if (q) {
            const pg = it.prop_group ? propGroupById[it.prop_group] : null;
            const hay = normSearch([
              it.name, it.name_zh || "", it.id, it.rarity, it.type,
              it.desc, it.collection,
              it.source_short_zh || "", it.source_short_en || "",
              (it.drop_rates || []).map((r) => `${r.source_zh || ""} ${r.source_en || ""} ${r.rate_zh || ""} ${r.rate_en || ""}`).join(" "),
              catLabels[it.category] || "",
              pg ? `${pg.zh} ${pg.en}` : "",
            ].join(" "));
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        if (rodWarn) {
          const hitsWoodComponent = q && filtered.some((it) => it.category === "wood_components");
          rodWarn.hidden = !(
            q.includes("rod") ||
            q.includes("wood") ||
            q.includes("鱼竿") ||
            q.includes("钓") ||
            hitsWoodComponent
          );
        }
        if (propCount) {
          propCount.textContent = isZh
            ? `命中 ${filtered.length} / ${allProps.length} 件道具（悬停看用途，点击看详情）`
            : `Showing ${filtered.length} / ${allProps.length} items (hover for usage, click for details)`;
        }

        if (!filtered.length) {
          setChildren(propSections, [
            el("div", { class: "empty-filter-box" }, [
              el("p", { text: isZh ? "未找到匹配的道具，试试清空搜索词或切换仓库分类。" : "No items match your filter. Try clearing the search or choosing another group." }),
            ]),
          ]);
          return;
        }

        const sections = [];
        for (const g of propGroups) {
          const itemsInGroup = filtered.filter((it) => it.prop_group === g.id);
          if (!itemsInGroup.length) continue;
          sections.push(
            el("section", { class: "tier-group" }, [
              el("div", { class: "tier-group-head" }, [
                el("h2", { class: "tier-group-title", text: `${g.emoji} ${isZh ? g.zh : g.en}` }),
                el("span", { class: "badge badge-mono", text: isZh ? `${itemsInGroup.length} 件` : `${itemsInGroup.length} items` }),
              ]),
              el("div", { class: "prop-grid" }, itemsInGroup.map(renderPropTile)),
            ])
          );
        }
        setChildren(propSections, sections);
      };

      propSearch?.addEventListener("input", () => {
        propState.q = propSearch.value;
        renderProps();
      });
      propRarity?.addEventListener("change", () => {
        propState.rarity = propRarity.value;
        renderProps();
      });

      // Initialize filters & handle URL query/hash routing cleanly
      const params = new URLSearchParams(location.search);
      const qParam = (params.get("q") || "").trim();
      const hash = location.hash || "";

      renderEquipmentFilters();
      renderPropGroupPills();

      if (qParam) {
        const cleanQ = normSearch(qParam).replace(/^#(?=\d+$)/, "");
        const exactItem = itemsById[cleanQ];
        const eqMatch = exactItem
          ? exactItem.category === "equipment"
          : (hash === "#equipment" || (hash !== "#props" && allEquipment.some((it) => normSearch(`${it.name} ${it.name_zh || ""} ${it.id}`).includes(cleanQ)) && !allProps.some((it) => normSearch(`${it.name} ${it.name_zh || ""} ${it.id}`).includes(cleanQ))));
        if (eqMatch) {
          eqState.q = qParam;
          if (eqSearch) eqSearch.value = qParam;
          showTab("equipment");
        } else {
          propState.q = qParam;
          if (propSearch) propSearch.value = qParam;
          showTab("props");
        }
      } else if (hash === "#equipment" || hash.startsWith("#gear-") || hash.startsWith("#item-")) {
        showTab("equipment");
      } else if (hash === "#props" || hash === "#catalog") {
        showTab("props");
      }

      renderEquipment();
      renderProps();

      if (hash && (hash.startsWith("#set-") || hash.startsWith("#gear-") || hash.startsWith("#item-"))) {
        const targetCard = document.getElementById(hash.slice(1));
        if (targetCard) {
          targetCard.classList.add("is-targeted");
          targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }
    }

    /* --- 2B. DEDICATED DEEP-DIVE ITEM DETAIL PAGE (db/item.html?id=...) --- */
    if (itemDetailApp) {
      const params = new URLSearchParams(location.search);
      const reqId = (params.get("id") || "").trim();
      const it = reqId ? itemsById[reqId] : null;
      const simSet = new Set((DATA.sim_eq_ids || []).map(String));
      const buildsByItem = DATA.builds_by_item || {};

      if (!it) {
        setChildren(itemDetailApp, [
          el("section", { class: "item-detail-empty" }, [
            el("h1", { text: isZh ? "未找到对应物品" : "Item Not Found" }),
            el("p", {
              text: reqId
                ? (isZh ? `未能匹配物品编号 #${reqId}，请从装备与道具图鉴中重新选择。` : `No official item matches ID #${reqId}. Pick an item from the Gear & Items DB.`)
                : (isZh ? "请从装备与道具图鉴中点击任意物品查看完整属性与特效。" : "Click any item from the Gear & Items DB to view its full traits and effects."),
            }),
            el("a", { class: "pill-btn active", href: "items.html", text: isZh ? "← 返回套装与装备图鉴" : "← Back to Gear & Items DB" }),
          ]),
        ]);
      } else {
        const displayTitle = itemDisplayName(it);
        document.title = `${displayTitle} · ${isZh ? "Zeeverse 玩家攻略站" : "Zeeverse Guide"}`;
        const src = itemImg(it.id);
        const setObj = it.set_id ? setsById[it.set_id] : null;
        const keyObj = keyItemById[it.id] || null;
        const pg = it.prop_group ? propGroupById[it.prop_group] : null;
        const isEquip = it.category === "equipment";
        const traitsNode = renderTraitList(it.stats, "detail");
        const specialNode = renderSpecialBox(it, false);
        const setNode = setObj ? renderSetBonusBox(setObj, false) : null;
        const backHref = setObj
          ? `items.html#${setObj.id}`
          : (keyObj ? `items.html#${keyObj.id}` : (isEquip ? "items.html#equipment" : "items.html#props"));
        const locateHref = isEquip
          ? `items.html?q=${encodeURIComponent(it.id)}#equipment`
          : `items.html?q=${encodeURIComponent(it.id)}#props`;

        const siblingPieces = setObj
          ? (setObj.item_ids || []).map((sid) => itemsById[String(sid)]).filter(Boolean)
          : [];

        // Related builds referencing this item (or its set pieces)
        const relatedBuilds = buildsByItem[it.id] || [];

        // Top same-slot equipment alternatives for quick comparison
        const rarityOrder = { Mythic: 0, Legendary: 1, Epic: 2, Rare: 3, Common: 4 };
        const slotAlts = isEquip && it.slot
          ? DATA.items.items
              .filter((other) => other.category === "equipment" && other.slot === it.slot && other.id !== it.id && (other.stats?.length || other.special_en))
              .sort((a, b) => {
                const ar = rarityOrder[a.rarity] ?? 9;
                const br = rarityOrder[b.rarity] ?? 9;
                if (ar !== br) return ar - br;
                const as = (a.special_en ? 0 : 1) - (b.special_en ? 0 : 1);
                if (as !== 0) return as;
                return a.name.localeCompare(b.name);
              })
              .slice(0, 4)
          : [];

        const srcDetail = isZh ? (it.source_zh || it.source_short_zh || "") : (it.source_en || it.source_short_en || "");
        const srcGuide = it.source_guide || null;
        const dropRates = Array.isArray(it.drop_rates) ? it.drop_rates : [];
        const statusMeta = {
          active: { cls: "is-active", zh: "实装掉落表", en: "Live Drop Table" },
          ama_target: { cls: "is-target", zh: "AMA 公布目标", en: "AMA Target Odds" },
          ended_event: { cls: "is-ended", zh: "历史限定活动", en: "Ended Event" },
        };
        const dropRatesNode = dropRates.length
          ? el("div", { class: "drop-rate-list" }, [
              el("div", { class: "drop-rate-head", text: isZh ? "📊 AMA / 官方公布掉率" : "📊 Disclosed Drop Rates (AMA / Official)" }),
              ...dropRates.map((dr) => {
                const sm = statusMeta[dr.status] || statusMeta.ama_target;
                const note = isZh ? (dr.note_zh || dr.note_en || "") : (dr.note_en || dr.note_zh || "");
                return el("div", { class: "drop-rate-row" }, [
                  el("div", { class: "drop-rate-main" }, [
                    el("div", { class: "drop-rate-src" }, [
                      el("strong", { text: isZh ? (dr.source_zh || dr.source_en) : (dr.source_en || dr.source_zh) }),
                      el("span", { class: `drop-rate-status ${sm.cls}`, text: isZh ? sm.zh : sm.en }),
                    ]),
                    el("span", { class: "drop-rate-val", text: isZh ? (dr.rate_zh || dr.rate_en) : (dr.rate_en || dr.rate_zh) }),
                  ]),
                  note ? el("p", { class: "drop-rate-note", text: note }) : null,
                  dr.ama_href
                    ? el("a", {
                        class: "drop-rate-ref",
                        href: dr.ama_href,
                        text: isZh ? `来源：${dr.ama_date} AMA 纪要 →` : `Source: ${dr.ama_date} AMA Recap →`,
                      })
                    : null,
                ]);
              }),
            ])
          : null;

        setChildren(itemDetailApp, [
          el("nav", { class: "detail-breadcrumb", "aria-label": "Breadcrumb" }, [
            el("a", { href: backHref, text: isZh ? "← 返回装备与道具图鉴" : "← Back to Gear & Items DB" }),
            setObj
              ? el("a", { class: "breadcrumb-chip", href: `items.html#${setObj.id}`, text: isZh ? `所属套装：${setObj.zh}` : `Set: ${setObj.name}` })
              : (pg ? el("a", { class: "breadcrumb-chip", href: "items.html#props", text: `${pg.emoji} ${isZh ? pg.zh : pg.en}` }) : null),
          ]),

          el("article", { class: `item-detail-card rarity-frame-${it.rarity || "Common"}` }, [
            el("header", { class: "item-detail-head" }, [
              el("div", { class: `item-detail-art rarity-ring-${it.rarity || "Common"}` }, [
                src ? el("img", { src, alt: it.name, width: "92", height: "92" }) : el("span", { text: "🎒" }),
              ]),
              el("div", { class: "item-detail-titlebox" }, [
                el("div", { class: "gear-badge-row" }, [
                  el("span", { class: `rarity-pill rarity-${it.rarity}`, text: it.rarity }),
                  it.slot ? el("span", { class: "slot-pill", text: slotLabel(it.slot) }) : null,
                  !it.slot && pg ? el("span", { class: "slot-pill", text: `${pg.emoji} ${isZh ? pg.zh : pg.en}` }) : null,
                  el("span", { class: "badge badge-mono", text: `#${it.id}` }),
                  it.collection ? el("span", { class: "badge badge-official", text: it.collection }) : null,
                  el("span", { class: "badge badge-verified", text: "v1.21.2" }),
                ]),
                el("h1", { class: `item-detail-name rarity-${it.rarity}`, text: itemShortName(it) }),
                isZh && it.name_zh ? el("p", { class: "item-detail-en", text: it.name }) : null,
                el("p", { class: "item-detail-cat", text: `${catLabels[it.category] || it.category} · ${it.type}` }),
              ]),
            ]),

            isEquip
              ? el("section", { class: "detail-section" }, [
                  el("h2", { class: "detail-sec-title", text: isZh ? "属性加成 · Traits" : "Traits / Stat Modifiers" }),
                  traitsNode || el("p", {
                    class: "gear-zero-stats",
                    text: it.stats_pending
                      ? (isZh ? "基础属性数值待补充，请以游戏内装备面板预览为准。" : "Base stat modifiers pending; check the in-game equipment preview.")
                      : (isZh ? "该装备无基础数值面板加成（属于纯特效 / 功能 / 外观部件）。" : "This piece has no base stat modifiers (effect / utility / cosmetic item)."),
                  }),
                  (it.balance_note_zh || it.balance_note_en)
                    ? el("p", {
                        class: "gear-note-muted",
                        style: "margin:.6rem 0 0",
                        text: isZh ? (it.balance_note_zh || it.balance_note_en) : (it.balance_note_en || it.balance_note_zh),
                      })
                    : null,
                ])
              : null,

            (specialNode || setNode)
              ? el("section", { class: "detail-section detail-effects-footer" }, [
                  specialNode,
                  setNode,
                  setObj && (isZh ? setObj.note_zh : setObj.note_en)
                    ? el("p", { class: "gear-note-muted", style: "margin-top:.35rem", text: isZh ? setObj.note_zh : setObj.note_en })
                    : null,
                ])
              : null,

            srcDetail
              ? el("section", { class: "detail-section detail-source-box" }, [
                  el("h2", { class: "detail-sec-title", text: isZh ? "📍 获取来源与途径" : "📍 How to Obtain" }),
                  el("p", { class: "detail-flavor-text", text: srcDetail }),
                  dropRatesNode,
                  srcGuide
                    ? el("div", { class: "detail-source-links" }, [
                        el("a", {
                          class: "breadcrumb-chip",
                          href: srcGuide.href,
                          text: isZh ? srcGuide.zh : srcGuide.en,
                        }),
                      ])
                    : null,
                ])
              : null,

            (it.flavor || (!isEquip && it.desc))
              ? el("section", { class: "detail-section" }, [
                  el("h2", { class: "detail-sec-title", text: isZh ? "📖 官方说明" : "📖 Official Description" }),
                  el("p", { class: "detail-flavor-text", text: isEquip ? it.flavor : it.desc }),
                ])
              : null,

            relatedBuilds.length > 0
              ? el("section", { class: "detail-section" }, [
                  el("h2", { class: "detail-sec-title", text: isZh ? "⚔️ 推荐配装引用" : "⚔️ Used in Recommended Builds" }),
                  el("div", { class: "detail-builds-list" }, relatedBuilds.map((b) =>
                    el("a", { class: "detail-build-chip", href: `../builds/index.html#${b.mode}` }, [
                      el("span", { class: "badge badge-official", text: isZh ? b.tier_zh : b.tier_en }),
                      el("strong", { text: isZh ? b.title_zh : b.title_en }),
                      el("span", { class: "detail-build-arrow", text: "→" }),
                    ])
                  )),
                ])
              : null,

            siblingPieces.length > 1
              ? el("section", { class: "detail-section" }, [
                  el("h2", {
                    class: "detail-sec-title",
                    text: isZh ? `🧩 同套装部件 · ${setObj.zh}` : `🧩 Same Set Pieces · ${setObj.name}`,
                  }),
                  el("div", { class: "set-siblings-grid" }, siblingPieces.map((sp) => {
                    const spSrc = itemImg(sp.id);
                    const isCur = sp.id === it.id;
                    return el("a", {
                      class: `set-sibling-card rarity-chip-${sp.rarity || "Common"}${isCur ? " is-current" : ""}`,
                      href: itemDetailHref(sp.id),
                      "data-item-id": isCur ? null : sp.id,
                      "aria-current": isCur ? "page" : null,
                    }, [
                      spSrc ? el("img", { class: "item-icon", src: spSrc, alt: sp.name, width: "44", height: "44" }) : null,
                      el("div", {}, [
                        el("strong", { text: itemShortName(sp) }),
                        el("small", { text: sp.slot ? slotLabel(sp.slot) : sp.rarity }),
                      ]),
                    ]);
                  })),
                ])
              : null,

            slotAlts.length > 0
              ? el("section", { class: "detail-section" }, [
                  el("h2", {
                    class: "detail-sec-title",
                    text: isZh ? `🔄 同部位装备参考（${slotLabel(it.slot, false)}）` : `🔄 Same-Slot Alternatives (${slotLabel(it.slot, false)})`,
                  }),
                  el("div", { class: "alt-gear-grid" }, slotAlts.map((alt) => {
                    const aSrc = itemImg(alt.id);
                    return el("a", {
                      class: `set-sibling-card rarity-chip-${alt.rarity || "Common"}`,
                      href: itemDetailHref(alt.id),
                      "data-item-id": alt.id,
                    }, [
                      aSrc ? el("img", { class: "item-icon sm", src: aSrc, alt: alt.name, width: "36", height: "36" }) : null,
                      el("div", { style: "min-width:0" }, [
                        el("strong", { class: `rarity-${alt.rarity}`, text: itemShortName(alt) }),
                        el("small", { text: `${alt.rarity} · ${isZh ? alt.source_short_zh : alt.source_short_en}` }),
                      ]),
                    ]);
                  })),
                ])
              : null,

            el("footer", { class: "detail-actions" }, [
              simSet.has(it.id)
                ? el("a", {
                    class: "pill-btn active",
                    href: "../tools/battle-simulator.html",
                    text: isZh ? "⚔️ 去战斗模拟器测试配装 →" : "⚔️ Test in Battle Simulator →",
                  })
                : null,
              el("a", {
                class: "pill-btn",
                href: backHref,
                text: isZh ? "← 返回套装与装备图鉴" : "← Back to Gear & Items",
              }),
              el("a", {
                class: "pill-btn",
                href: locateHref,
                text: isEquip
                  ? (isZh ? "⚔️ 在装备页中筛选定位" : "⚔️ Locate in Equipment Tab")
                  : (isZh ? "📦 在其他道具页中定位" : "📦 Locate in Other Items Tab"),
              }),
              el("button", {
                type: "button",
                class: "pill-btn",
                text: isZh ? `📋 复制 #${it.id}` : `📋 Copy #${it.id}`,
                onclick: (ev) => {
                  const btn = ev.currentTarget;
                  navigator.clipboard?.writeText(it.id).catch(() => {});
                  const orig = btn.textContent;
                  btn.textContent = isZh ? `✅ 已复制 #${it.id}` : `✅ Copied #${it.id}`;
                  setTimeout(() => { btn.textContent = orig; }, 1400);
                },
              }),
            ]),
          ]),
        ]);
      }
    }
  }

  /* ============================================================
   * 3. ZEE LEVELING XP & ENERGY CALCULATOR
   * ============================================================ */
  const xpApp = document.getElementById("xp-calc-app");
  if (xpApp && DATA.exact_levels && DATA.dungeons) {
    const startEl = document.getElementById("xp-start");
    const endEl = document.getElementById("xp-end");
    const dungEl = document.getElementById("xp-dungeon");
    const llamaEl = document.getElementById("xp-llama");
    const rankEl = document.getElementById("xp-rank");
    const rankOut = document.getElementById("xp-rank-val");
    const kpiBox = document.getElementById("xp-kpis");
    const tableBody = document.getElementById("xp-breakdown-body");
    const validationBox = document.getElementById("xp-validation");
    const evoBox = document.getElementById("xp-evo-notice");
    const evoHref = "../guides/evolution.html";

    function xpForLevel(lv) {
      const exact = DATA.exact_levels[String(lv)];
      if (exact !== undefined) return exact;
      const { a, base, b, c } = DATA.formula;
      return Math.max(100, Math.round(a * Math.pow(base, lv) + b * lv + c));
    }

    function parseStrictLevel(raw) {
      const text = String(raw ?? "").trim();
      if (!/^\d+$/.test(text)) return null;
      const n = Number(text);
      if (!Number.isInteger(n) || n < 1 || n > 99) return null;
      return n;
    }

    function renderKpis(items) {
      kpiBox.replaceChildren(
        ...items.map(([lbl, val, sub]) =>
          el("div", { class: "kpi-card" }, [
            el("span", { text: lbl }),
            el("strong", { text: val }),
            el("small", { text: sub }),
          ])
        )
      );
    }

    xpApp.addEventListener("click", (e) => {
      const preset = e.target.closest("button[data-preset]");
      if (!preset) return;
      const [s, t] = preset.dataset.preset.split("-").map(Number);
      startEl.value = String(s);
      endEl.value = String(t);
      recalc();
    });

    function formatRankLabel(pct) {
      const ranks = Array.isArray(DATA.shaman_ranks) ? DATA.shaman_ranks : [];
      const found = ranks.find((r) => Number(r.bonus_pct) === pct);
      if (!found) return `+${pct}%`;
      if (pct === 0) return isZh ? "0 阶 · 无加成 (+0%)" : "Rank 0 · Unranked (+0%)";
      const pts = found.points >= 1000 ? `${found.points / 1000}k PTS` : `${found.points} PTS`;
      return isZh
        ? `${found.zh} (+${pct}% · ${pts})`
        : `${found.roman} ${found.name} (+${pct}% · ${pts})`;
    }

    function recalc() {
      const dungeon = DATA.dungeons.find((d) => d.id === dungEl.value) || DATA.dungeons[0];
      const llamaBonus = llamaEl.checked ? 0.5 : 0;
      const rankPct = Math.round(Number(rankEl.value) || 0);
      const rankBonus = rankPct / 100;
      rankOut.textContent = formatRankLabel(rankPct);

      const mult = 1 + llamaBonus + rankBonus;
      const xpPerRun = Math.round(dungeon.xp * mult);

      const s = parseStrictLevel(startEl.value);
      const t = parseStrictLevel(endEl.value);

      if (s === null || t === null) {
        if (validationBox) {
          validationBox.className = "alert-banner";
          validationBox.textContent = isZh
            ? "请输入 1–99 之间的整数等级后再查看测算结果。"
            : "Enter integer levels between 1 and 99 to calculate.";
          validationBox.hidden = false;
        }
        if (evoBox) evoBox.hidden = true;
        renderKpis([
          [isZh ? "净需总经验" : "Total XP", "—", isZh ? "等待有效整数等级" : "Waiting for valid integer levels"],
          [isZh ? "总场次 / 消耗能量" : "Runs / Energy Needed", "—", ""],
          [isZh ? "预计战斗耗时" : "Est. Combat Time", "—", ""],
          [isZh ? "升级溢出清空" : "Min Wasted XP", "—", ""],
        ]);
        tableBody.replaceChildren();
        return;
      }

      if (s > t) {
        if (validationBox) {
          validationBox.className = "alert-banner";
          validationBox.textContent = isZh
            ? `目标等级（Lv.${t}）低于当前等级（Lv.${s}），无需刷经验，请检查输入。`
            : `Target level (Lv.${t}) is lower than current level (Lv.${s}). Check your inputs.`;
          validationBox.hidden = false;
        }
        if (evoBox) evoBox.hidden = true;
        renderKpis([
          [isZh ? `净需总经验 (Lv.${s}→${t})` : `Total XP (Lv.${s}→${t})`, "0", isZh ? "当前等级已高于目标" : "Current level exceeds target"],
          [isZh ? "总场次 / 消耗能量" : "Runs / Energy Needed", "0", ""],
          [isZh ? "预计战斗耗时" : "Est. Combat Time", "0 min", ""],
          [isZh ? "升级溢出清空" : "Min Wasted XP", "0", ""],
        ]);
        tableBody.replaceChildren();
        return;
      }

      if (s === t) {
        if (validationBox) {
          validationBox.className = "alert-banner info";
          validationBox.textContent = isZh
            ? `当前等级已达到 Lv.${t}，无需继续刷经验。`
            : `Already at Lv.${t} — 0 runs needed.`;
          validationBox.hidden = false;
        }
        if (evoBox) evoBox.hidden = true;
        renderKpis([
          [isZh ? `净需总经验 (Lv.${s}→${t})` : `Total XP (Lv.${s}→${t})`, "0", isZh ? `单场实得 ${fmtNum(xpPerRun)} XP / 宠` : `${fmtNum(xpPerRun)} XP / Zee / run`],
          [isZh ? "总场次 / 消耗能量" : "Runs / Energy Needed", "0", isZh ? "已达目标等级" : "Target already reached"],
          [isZh ? "预计战斗耗时" : "Est. Combat Time", "0 min", isZh ? `约 ${dungeon.sec} 秒/场` : `~${dungeon.sec}s/run`],
          [isZh ? "升级溢出清空" : "Min Wasted XP", "0", ""],
        ]);
        tableBody.replaceChildren();
        return;
      }

      if (validationBox) validationBox.hidden = true;

      let totalXp = 0;
      let exactRunsIfUpgradeEach = 0;
      let totalWasted = 0;
      let crossesEvo = false;
      const rows = [];
      for (let lv = s; lv < t; lv++) {
        if (lv === 50) {
          crossesEvo = true;
          rows.push({ evo: true, lv: 50 });
          continue;
        }
        const xp = xpForLevel(lv);
        totalXp += xp;
        const stepRuns = Math.ceil(xp / xpPerRun);
        const wasted = stepRuns * xpPerRun - xp;
        exactRunsIfUpgradeEach += stepRuns;
        totalWasted += wasted;
        rows.push({ evo: false, lv, xp, runs: stepRuns, wasted });
      }

      if (evoBox) {
        if (crossesEvo) {
          evoBox.replaceChildren(
            document.createTextNode(
              s === 50 && t === 51
                ? isZh
                  ? "✨ Lv.50 → Lv.51 为进化节点，无法通过常规地牢 XP 升级：需在 NPC 处完成进化（常规 Zee 需主体 Lv.50 + 2 只 Lv.50 同属性 + 150,000 Gold）直接跃升至 Lv.51。"
                  : "✨ Lv.50 → Lv.51 is an Evolution step—not dungeon XP! Evolve at the NPC (standard Zees need Lv.50 main + 2× Lv.50 same-element Zees + 150,000 Gold) to advance to Lv.51. "
                : isZh
                  ? "✨ 本区间跨越 Lv.50 → Lv.51 进化节点：该级需在 NPC 处进化升级，已从上方刷本 XP 与场次中排除（不含进化材料成本）。"
                  : "✨ This range crosses the Lv.50 → Lv.51 Evolution step, which is excluded from dungeon XP & runs above (evolution cost is separate). "
            ),
            el("a", { href: evoHref, text: isZh ? "查看进化全指南 →" : "Read Evolution Guide →" })
          );
          evoBox.hidden = false;
        } else {
          evoBox.hidden = true;
        }
      }

      const daysNatural = (exactRunsIfUpgradeEach / 24).toFixed(1);
      const minsEst = Math.round((exactRunsIfUpgradeEach * dungeon.sec) / 60);

      renderKpis([
        [
          isZh ? `净需总经验 (Lv.${s}→${t})` : `Total XP (Lv.${s}→${t})`,
          fmtNum(totalXp),
          isZh
            ? (crossesEvo ? `单场实得 ${fmtNum(xpPerRun)} XP / 宠（不含 50→51 进化）` : `单场实得 ${fmtNum(xpPerRun)} XP / 宠`)
            : (crossesEvo ? `${fmtNum(xpPerRun)} XP / Zee / run (excl. Lv.50→51 Evo)` : `${fmtNum(xpPerRun)} XP / Zee / run`),
        ],
        [
          isZh ? "总场次 / 消耗能量" : "Runs / Energy Needed",
          fmtNum(exactRunsIfUpgradeEach),
          exactRunsIfUpgradeEach === 0 && crossesEvo
            ? (isZh ? "仅需完成 Lv.50 进化，无需刷本" : "Evolution only — 0 dungeon runs")
            : (isZh ? `每级达线即升计（自然回体约 ${daysNatural} 天）` : `Upgrading each level (~${daysNatural}d natural regen)`),
        ],
        [
          isZh ? "预计战斗耗时" : "Est. Combat Time",
          minsEst >= 60 ? `${(minsEst / 60).toFixed(1)} h` : `${minsEst} min`,
          isZh ? `按约 ${dungeon.sec} 秒/场估算` : `Estimated at ~${dungeon.sec}s per clear`,
        ],
        [
          isZh ? "升级溢出清空（逐级即升）" : "Min Wasted XP",
          fmtNum(totalWasted),
          isZh ? "达线立刻升级，囤积经验会浪费更多！" : "Upgrade right away—hoarding XP wastes far more!",
        ],
      ]);

      tableBody.replaceChildren(
        ...rows.map((r) =>
          r.evo
            ? el("tr", { class: "xp-evo-row" }, [
                el("td", { style: "font-family:var(--mono)", text: "Lv.50 → 51" }),
                el("td", { colspan: "3" }, [
                  document.createTextNode(isZh ? "✨ 进化解锁（NPC 进化，非地牢经验） · " : "✨ Evolution Step (NPC Evolution, not dungeon XP) · "),
                  el("a", { href: evoHref, text: isZh ? "进化条件" : "Requirements" }),
                ]),
              ])
            : el("tr", {}, [
                el("td", { style: "font-family:var(--mono)", text: `Lv.${r.lv} → ${r.lv + 1}` }),
                el("td", { style: "text-align:right;font-family:var(--mono)", text: fmtNum(r.xp) }),
                el("td", { style: "text-align:right;font-family:var(--mono)", text: fmtNum(r.runs) }),
                el("td", { style: "text-align:right;font-family:var(--mono);color:var(--muted)", text: fmtNum(r.wasted) }),
              ])
        )
      );
    }

    [startEl, endEl, dungEl, llamaEl, rankEl].forEach((n) => n?.addEventListener("input", recalc));
    recalc();
  }

  /* ============================================================
   * 3b. LIFE SKILLS XP CALCULATOR (ALL 11 SKILLS, LV.1-99)
   * ============================================================ */
  const skillApp = document.getElementById("skill-calc-app");
  const tabZee = document.getElementById("xp-tab-zee");
  const tabSkills = document.getElementById("xp-tab-skills");
  if (xpApp && skillApp && tabZee && tabSkills) {
    function setXpTab(mode, updateHash) {
      const isSkills = mode === "skills";
      xpApp.hidden = isSkills;
      skillApp.hidden = !isSkills;
      tabZee.setAttribute("aria-selected", String(!isSkills));
      tabSkills.setAttribute("aria-selected", String(isSkills));
      if (updateHash) {
        const nextHash = isSkills ? "#skills" : "#zee";
        if (window.location.hash !== nextHash) {
          history.replaceState(null, "", nextHash);
        }
      }
    }
    tabZee.addEventListener("click", () => setXpTab("zee", true));
    tabSkills.addEventListener("click", () => setXpTab("skills", true));
    const applyHashTab = () => {
      const h = (window.location.hash || "").toLowerCase();
      setXpTab(h === "#skills" || h === "#living" || h === "#life-skills" ? "skills" : "zee", false);
    };
    window.addEventListener("hashchange", applyHashTab);
    applyHashTab();
  }

  if (skillApp && DATA.living_skills) {
    const lsCfg = DATA.living_skills;
    const actions = Array.isArray(lsCfg.skill_actions) ? lsCfg.skill_actions : [];
    const skStartEl = document.getElementById("sk-start");
    const skEndEl = document.getElementById("sk-end");
    const skCurXpEl = document.getElementById("sk-cur-xp");
    const skCurCapEl = document.getElementById("sk-cur-cap");
    const skActionEl = document.getElementById("sk-action");
    const skXpPerEl = document.getElementById("sk-xp-per");
    const skPotionEl = document.getElementById("sk-potion");
    const skValidation = document.getElementById("sk-validation");
    const skKpiBox = document.getElementById("sk-kpis");
    const skTableBody = document.getElementById("sk-breakdown-body");

    const coef = Number(lsCfg.formula?.coef || 55);
    const divisor = Number(lsCfg.formula?.divisor || 7);

    function skillStepXp(fromLv) {
      const n = fromLv + 1;
      return Math.round(n + coef * Math.pow(2, n / divisor));
    }

    const totalTo99 = (() => {
      let sum = 0;
      for (let lv = 1; lv < 99; lv++) sum += skillStepXp(lv);
      return sum;
    })();

    function cumSkillXp(targetLv) {
      let sum = 0;
      for (let lv = 1; lv < targetLv; lv++) sum += skillStepXp(lv);
      return sum;
    }

    function parseStrictSkillLv(raw) {
      const text = String(raw ?? "").trim();
      if (!/^\d+$/.test(text)) return null;
      const n = Number(text);
      if (!Number.isInteger(n) || n < 1 || n > 99) return null;
      return n;
    }

    function renderSkillKpis(items) {
      skKpiBox.replaceChildren(
        ...items.map(([lbl, val, sub]) =>
          el("div", { class: "kpi-card" }, [
            el("span", { text: lbl }),
            el("strong", { text: val }),
            el("small", { text: sub }),
          ])
        )
      );
    }

    function syncPotionAvailability() {
      if (!skPotionEl || !skActionEl) return;
      const act = actions.find((a) => a.id === skActionEl.value);
      const allowed = !act || act.id === "custom" || Boolean(act.potion_ok);
      skPotionEl.disabled = !allowed;
      if (!allowed) skPotionEl.checked = false;
      const wrap = skPotionEl.closest("label");
      if (wrap) {
        wrap.style.opacity = allowed ? "" : "0.52";
        wrap.title = allowed
          ? ""
          : (isZh ? "仅钓鱼 / 伐木 / 采矿或自定义动作支持 +30% 采集经验药水" : "Only Fishing, Woodcutting, Mining, or Custom actions support +30% Gathering XP Potions");
      }
    }

    // Default to Steel Mace (index 1) if available so first view shows realistic action counts immediately.
    if (skActionEl && actions.length > 1) {
      skActionEl.value = actions[1].id;
      if (skXpPerEl) skXpPerEl.value = String(actions[1].xp);
    }
    syncPotionAvailability();

    skActionEl?.addEventListener("change", () => {
      const found = actions.find((a) => a.id === skActionEl.value);
      if (found && found.id !== "custom" && skXpPerEl) {
        skXpPerEl.value = String(found.xp);
      }
      syncPotionAvailability();
      recalcSkill();
    });

    skXpPerEl?.addEventListener("input", () => {
      if (skActionEl) {
        const curAct = actions.find((a) => a.id === skActionEl.value);
        if (curAct && curAct.id !== "custom" && Number(skXpPerEl.value) !== curAct.xp) {
          skActionEl.value = "custom";
          syncPotionAvailability();
        }
      }
      recalcSkill();
    });

    skillApp.addEventListener("click", (e) => {
      const preset = e.target.closest("button[data-skill-preset]");
      if (!preset) return;
      const [s, t] = preset.dataset.skillPreset.split("-").map(Number);
      skStartEl.value = String(s);
      skEndEl.value = String(t);
      if (skCurXpEl) skCurXpEl.value = "0";
      recalcSkill();
    });

    function recalcSkill() {
      const s = parseStrictSkillLv(skStartEl?.value);
      const t = parseStrictSkillLv(skEndEl?.value);
      const rawXpPer = Number(skXpPerEl?.value);
      const baseXpPer = Number.isFinite(rawXpPer) && rawXpPer > 0 ? rawXpPer : 1;
      const potionMult = skPotionEl?.checked ? 1.3 : 1.0;
      const effXpPer = baseXpPer * potionMult;

      if (s !== null && skCurCapEl) {
        const cap = s < 99 ? skillStepXp(s) : skillStepXp(98);
        skCurCapEl.textContent = isZh ? `本级门槛 ${fmtNum(cap)} XP` : `Lv cap ${fmtNum(cap)} XP`;
      } else if (skCurCapEl) {
        skCurCapEl.textContent = "";
      }

      if (s === null || t === null) {
        if (skValidation) {
          skValidation.className = "alert-banner";
          skValidation.textContent = isZh
            ? "请输入 1–99 之间的整数等级后再查看测算结果。"
            : "Enter integer levels between 1 and 99 to calculate.";
          skValidation.hidden = false;
        }
        renderSkillKpis([
          [isZh ? "净需总经验" : "Total XP Needed", "—", isZh ? "等待有效整数等级" : "Waiting for valid integer levels"],
          [isZh ? "预计所需次数" : "Est. Actions", "—", ""],
          [isZh ? "目标级单级门槛" : "Target Level Step", "—", ""],
          [isZh ? "Lv.1 → 99 满级总经验" : "Total XP (Lv.1→99)", fmtNum(totalTo99), isZh ? "每 7 级翻一倍" : "Doubles every 7 levels"],
        ]);
        skTableBody.replaceChildren();
        return;
      }

      if (s > t) {
        if (skValidation) {
          skValidation.className = "alert-banner";
          skValidation.textContent = isZh
            ? `目标等级（Lv.${t}）低于当前等级（Lv.${s}），无需升级，请检查输入。`
            : `Target level (Lv.${t}) is lower than current level (Lv.${s}). Check your inputs.`;
          skValidation.hidden = false;
        }
        renderSkillKpis([
          [isZh ? `净需总经验 (Lv.${s}→${t})` : `Total XP (Lv.${s}→${t})`, "0", isZh ? "当前等级已高于目标" : "Current level exceeds target"],
          [isZh ? "预计所需次数" : "Est. Actions", "0", ""],
          [isZh ? `Lv.${t} 累计经验` : `Cumulative at Lv.${t}`, fmtNum(cumSkillXp(t)), ""],
          [isZh ? "Lv.1 → 99 满级总经验" : "Total XP (Lv.1→99)", fmtNum(totalTo99), isZh ? "Lv.98→99 为 995,016 XP" : "Lv.98→99 is 995,016 XP"],
        ]);
        skTableBody.replaceChildren();
        return;
      }

      if (s === t) {
        if (skValidation) {
          skValidation.className = "alert-banner info";
          skValidation.textContent = isZh
            ? `当前等级已达到 Lv.${t}（Lv.1 → ${t} 累计 ${fmtNum(cumSkillXp(t))} XP，占满级 ${((cumSkillXp(t) / totalTo99) * 100).toFixed(2)}%）。`
            : `Already at Lv.${t} (${fmtNum(cumSkillXp(t))} cumulative XP, ${((cumSkillXp(t) / totalTo99) * 100).toFixed(2)}% of Lv.99).`;
          skValidation.hidden = false;
        }
        renderSkillKpis([
          [isZh ? `净需总经验 (Lv.${s}→${t})` : `Total XP (Lv.${s}→${t})`, "0", isZh ? "已达目标等级" : "Target already reached"],
          [isZh ? "预计所需次数" : "Est. Actions", "0", ""],
          [isZh ? `Lv.${t} 累计经验` : `Cumulative at Lv.${t}`, fmtNum(cumSkillXp(t)), `${((cumSkillXp(t) / totalTo99) * 100).toFixed(2)}%`],
          [isZh ? "Lv.1 → 99 满级总经验" : "Total XP (Lv.1→99)", fmtNum(totalTo99), isZh ? "Lv.98→99 为 995,016 XP" : "Lv.98→99 is 995,016 XP"],
        ]);
        skTableBody.replaceChildren();
        return;
      }

      if (skValidation) skValidation.hidden = true;

      const curStepCap = skillStepXp(s);
      const rawCurXp = Math.max(0, Math.floor(Number(skCurXpEl?.value) || 0));
      const curXpClamped = Math.min(rawCurXp, curStepCap);

      let rangeXp = 0;
      const rows = [];
      for (let lv = s; lv < t; lv++) {
        const fullStep = skillStepXp(lv);
        const stepNeeded = lv === s ? Math.max(0, fullStep - curXpClamped) : fullStep;
        rangeXp += stepNeeded;
        rows.push({
          lv,
          stepXp: stepNeeded,
          cumXp: rangeXp,
          actions: Math.ceil(stepNeeded / effXpPer),
          partial: lv === s && curXpClamped > 0,
        });
      }

      const totalActions = Math.ceil(rangeXp / effXpPer);
      const targetStep = skillStepXp(t - 1);
      const pctOf99 = ((rangeXp / totalTo99) * 100).toFixed(2);
      const effLabel = Number.isInteger(effXpPer) ? fmtNum(effXpPer) : effXpPer.toFixed(1);

      renderSkillKpis([
        [
          isZh ? `净需总经验 (Lv.${s}→${t})` : `Total XP (Lv.${s}→${t})`,
          fmtNum(rangeXp),
          isZh
            ? (curXpClamped > 0 ? `已扣除当前级 ${fmtNum(curXpClamped)} XP · 占满级 ${pctOf99}%` : `占 Lv.1→99 总经验的 ${pctOf99}%`)
            : (curXpClamped > 0 ? `After ${fmtNum(curXpClamped)} current XP · ${pctOf99}% of 99` : `${pctOf99}% of Lv.1→99 total`),
        ],
        [
          isZh ? "预计所需操作次数" : "Est. Actions Needed",
          fmtNum(totalActions),
          isZh
            ? `按每次 ${effLabel} XP 测算${skPotionEl?.checked ? "（含 +30% 药水）" : ""}`
            : `At ${effLabel} XP / action${skPotionEl?.checked ? " (+30% potion)" : ""}`,
        ],
        [
          isZh ? `最后一级门槛 (Lv.${t - 1}→${t})` : `Final Step (Lv.${t - 1}→${t})`,
          fmtNum(targetStep),
          isZh ? `Lv.1→${t} 累计 ${fmtNum(cumSkillXp(t))} XP` : `Lv.1→${t} total: ${fmtNum(cumSkillXp(t))} XP`,
        ],
        [
          isZh ? "满级总量 (Lv.1→99)" : "Max Total (Lv.1→99)",
          fmtNum(totalTo99),
          isZh ? "满级分母固定 995,016 XP" : "Lv.99 bar cap: 995,016 XP",
        ],
      ]);

      skTableBody.replaceChildren(
        ...rows.map((r) =>
          el("tr", {}, [
            el("td", {
              style: "font-family:var(--mono)",
              text: r.partial
                ? (isZh ? `Lv.${r.lv} → ${r.lv + 1}（余）` : `Lv.${r.lv} → ${r.lv + 1} (rem)`)
                : `Lv.${r.lv} → ${r.lv + 1}`,
            }),
            el("td", { style: "text-align:right;font-family:var(--mono)", text: fmtNum(r.stepXp) }),
            el("td", { style: "text-align:right;font-family:var(--mono)", text: fmtNum(r.cumXp) }),
            el("td", { style: "text-align:right;font-family:var(--mono);color:var(--muted)", text: fmtNum(r.actions) }),
          ])
        )
      );
    }

    [skStartEl, skEndEl, skCurXpEl, skPotionEl].forEach((n) => n?.addEventListener("input", recalcSkill));
    recalcSkill();
  }

  /* ============================================================
   * 4. ELEMENT MATCHUP WHEEL + BIRD SET CHECKER (IN ZEEDEX & TOOLBOX)
   * ============================================================ */
  const picker = document.getElementById("elem-picker");
  const elemData = DATA.elements_data || (DATA.elements && DATA.strong_against ? DATA : null);
  if (picker && elemData) {
    const elems = elemData.elements;
    const strong = elemData.strong_against;
    const byId = Object.fromEntries(elems.map((e) => [e.id, e]));
    let selectedElem = "fire";
    const squad = ["fire", "water", "grass"];

    const strongOut = document.getElementById("elem-strong");
    const weakOut = document.getElementById("elem-weak");
    const squadSlots = document.getElementById("squad-slots");
    const birdStatus = document.getElementById("bird-status");
    const mulcherBtn = document.getElementById("preset-mulcher");

    function renderElemPills(targetEl, ids) {
      if (!ids.length) {
        targetEl.replaceChildren(el("span", { style: "color:var(--muted);font-size:.86rem", text: isZh ? "无克制关系（中立）" : "None (Neutral)" }));
        return;
      }
      targetEl.replaceChildren(
        ...ids.map((id) => {
          const item = byId[id];
          return el("span", { class: "badge badge-mono", style: "margin:.18rem .25rem .18rem 0" }, [
            el("span", { class: "elem-dot", style: `background:${item.color}` }),
            document.createTextNode(isZh ? `${item.zh} (${item.en})` : item.en),
          ]);
        })
      );
    }

    function renderMatchups() {
      for (const b of picker.querySelectorAll("button[data-elem]")) {
        b.setAttribute("aria-pressed", String(b.dataset.elem === selectedElem));
      }
      const beats = strong[selectedElem] || [];
      const weakTo = Object.entries(strong)
        .filter(([, tgts]) => tgts.includes(selectedElem))
        .map(([atk]) => atk);
      renderElemPills(strongOut, beats);
      renderElemPills(weakOut, weakTo);
    }

    function renderSquad() {
      squadSlots.replaceChildren(
        ...[
          ...squad.map((id, idx) => {
            const item = byId[id];
            return el("button", {
              type: "button",
              class: "pill-btn",
              title: isZh ? "点击切换属性" : "Click to cycle element",
              onclick: () => {
                const cur = elems.findIndex((e) => e.id === squad[idx]);
                squad[idx] = elems[(cur + 1) % elems.length].id;
                renderSquad();
              },
            }, [
              el("span", { class: "elem-dot", style: `background:${item.color}` }),
              document.createTextNode(`#${idx + 1} ${isZh ? item.zh : item.en}`),
            ]);
          }),
          squad.length < 5
            ? el("button", {
                type: "button",
                class: "pill-btn",
                text: isZh ? "+ 加位" : "+ Slot",
                onclick: () => { squad.push("dark_matter"); renderSquad(); },
              })
            : null,
          squad.length > 3
            ? el("button", {
                type: "button",
                class: "pill-btn",
                text: isZh ? "− 减位" : "− Slot",
                onclick: () => { squad.pop(); renderSquad(); },
              })
            : null,
        ].filter(Boolean)
      );

      const unique = new Set(squad).size === squad.length;
      const covered = new Set();
      squad.forEach((id) => (strong[id] || []).forEach((t) => covered.add(t)));
      birdStatus.className = unique ? "flow-result ok" : "flow-result warn";
      birdStatus.replaceChildren(
        el("strong", {
          text: unique
            ? (isZh ? "✅ 满足 Bird 鸟人套条件（全队无重复属性，+10% DMG 生效）" : "✅ Bird Person Set Active (+10% DMG — no duplicate elements)")
            : (isZh ? "⚠️ 存在重复属性（Bird 鸟人套 +10% DMG 不会触发）" : "⚠️ Duplicate element detected (Bird Set +10% DMG inactive)"),
        }),
        el("div", {
          style: "margin-top:.35rem;font-size:.86rem",
          text: isZh
            ? `当前队伍可克制属性（${covered.size}/6）：${Array.from(covered).map((i) => byId[i]?.zh).join("、") || "无"}`
            : `Elements countered (${covered.size}/6): ${Array.from(covered).map((i) => byId[i]?.en).join(", ") || "None"}`,
        })
      );
    }

    picker.replaceChildren(
      ...elems.map((item) =>
        el("button", {
          type: "button",
          class: "pill-btn",
          "data-elem": item.id,
          onclick: () => { selectedElem = item.id; renderMatchups(); },
        }, [
          el("span", { class: "elem-dot", style: `background:${item.color}` }),
          document.createTextNode(isZh ? `${item.zh} · ${item.en}` : item.en),
        ])
      )
    );
    mulcherBtn?.addEventListener("click", () => {
      selectedElem = "grass";
      renderMatchups();
    });
    renderMatchups();
    renderSquad();
  }

  /* ============================================================
   * 5. CURRENCY & MARKET FLOW PATHFINDER (IN ECONOMY HUB & TOOLBOX)
   * ============================================================ */
  const fromSel = document.getElementById("cur-from");
  const toSel = document.getElementById("cur-to");
  const flowOut = document.getElementById("flow-result");
  if (fromSel && toSel && flowOut) {

    const ROUTES = {
      "vee->gold": {
        kind: "ok",
        zh: ["✅ 支持 1:1 充值", "官网 VEE 页签 → Deposit → 选择 Gold（支付对应网络 Gas）。", "到账后可在游戏内 GEX（材料 5% 手续费）与 Marketplace（装备/Zee）直接消费。"],
        en: ["✅ Direct 1:1 Deposit", "Website VEE tab → Deposit → choose Gold (pays network Gas).", "Spendable immediately in in-game GEX (5% fee) and Marketplace."],
      },
      "gold->vee": {
        kind: "ok",
        zh: ["✅ 支持 1:1 提现（仅限整数单位）", "官网 VEE 页签 → Withdraw → 提现 Gold 至已绑定钱包（1 Gold = 1 $VEE）。", "注：即时提现额度受账号累计存入等规则约束，以提现页提示为准。"],
        en: ["✅ Direct 1:1 Withdraw (Whole Units Only)", "Website VEE tab → Withdraw Gold to your linked wallet (1 Gold = 1 $VEE).", "Instant withdrawal limits follow the live website withdrawal rules."],
      },
      "vee->spirit": {
        kind: "warn",
        zh: ["⚠️ 支持 1:1 充值，但单向不可反提！", "官网 VEE 页签 → Deposit → 选择 Spirit（支付网络 Gas）。", "切记：Spirit 只进不出，永远不能再提现成 $VEE 或换回 Gold，按需少量充值。"],
        en: ["⚠️ 1:1 Deposit — Strictly One-Way!", "Website VEE tab → Deposit → choose Spirit (pays network Gas).", "Warning: Spirit can NEVER be withdrawn back to $VEE or converted to Gold."],
      },
      "gold->spirit": {
        kind: "warn",
        zh: ["⚠️ 无直转按钮，需经链上 $VEE 两步中转（1:1）", "第 1 步：官网 Withdraw 把整数 Gold 提现为钱包 $VEE；第 2 步：官网 Deposit 选 Spirit 充回游戏。", "成本为两次链上 Gas；日常优先靠卖遗物给 The Hoarder 或刷无尽地牢赚 Spirit。"],
        en: ["⚠️ Two-Step via On-Chain $VEE (1:1)", "Step 1: Withdraw whole-unit Gold to wallet $VEE. Step 2: Deposit $VEE → Spirit.", "Costs 2× network Gas; prefer selling Relics to The Hoarder for routine Spirit."],
      },
      "spirit->vee": {
        kind: "blocked",
        zh: ["❌ 不可直接转换（Spirit 只进不出）", "官网 Withdraw 页面只有 Gold 入口，没有 Spirit 提现功能。", "间接路径：用 Spirit 培养战力（升级/洗词条）→ 刷本、世界 Boss 或生活技能产出可交易物品 → 经 GEX/Marketplace 换成 Gold 再提现。"],
        en: ["❌ Blocked (Spirit Is Strictly One-Way)", "Website Withdraw supports Gold only—Spirit cannot be withdrawn.", "Indirect path: spend Spirit to level/upgrade Zees → farm tradable drops → sell on GEX/Marketplace for Gold → withdraw."],
      },
      "spirit->gold": {
        kind: "blocked",
        zh: ["❌ 游戏内无直转入口", "Spirit 无法直接换 Gold，也不能先提现成 $VEE。", "只能消耗 Spirit 提升战力，再通过刷本或生活技能产出材料/装备上架 GEX 或 Marketplace 赚取 Gold。"],
        en: ["❌ No Direct Conversion", "Spirit cannot convert directly to Gold or withdraw to $VEE.", "Use Spirit to strengthen your roster, then sell dungeon drops or crafted items on GEX / Marketplace."],
      },
      "materials->gold": {
        kind: "ok",
        zh: ["✅ 走游戏内 GEX 或官网 Market（5% 手续费）", "木头、矿石、鱼、鱼饵、药水、种子等可堆叠材料直接卖给主城 WAKATLAN 的 GEX 流动性池（网页端 Market 同步显示为 $VEE）。"],
        en: ["✅ Sell on In-Game GEX or Web Market (5% Fee)", "Stackable mats (ores, logs, fish, bait, potions, seeds) trade against the GEX pool in Wakatlan (synced with Web Market as $VEE)."],
      },
      "materials->spirit": {
        kind: "ok",
        zh: ["✅ 卖给金币商人 The Hoarder 或用萨满点化", "WAKATLAN / RUINS / WILDS 三大据点均有 The Hoarder（需先从 Stash 取进背包再卖）；高萨满收藏家等级享额外加成（最高 +100%）。"],
        en: ["✅ Sell to The Hoarder or Lesser Transmutation", "Find The Hoarder in Wakatlan, Ruins, or Wilds (move items from Stash to Backpack first). Higher Collector Rank boosts payouts up to +100%."],
      },
      "gear->gold": {
        kind: "ok",
        zh: ["✅ 走游戏内 Marketplace 或官网 Market 固定价挂单", "装备与 Zee 等非标单品在 WAKATLAN 的 Marketplace 挂单售卖（不支持创世面具与土地）。"],
        en: ["✅ List on In-Game Marketplace or Web Market", "Non-stackable Gear and Zees sell via fixed-price Marketplace listings (excludes Genesis Masks & Lands)."],
      },
      "gear->vee": {
        kind: "ok",
        zh: ["✅ 链下 Marketplace 换 Gold 后提现，或 Mint 上链卖 OpenSea", "若走 OpenSea：先放进 Stash → 点头像旁 Logo 执行 Mint → 再转入自托管钱包挂单（zeeverse-items）。"],
        en: ["✅ Sell via Marketplace → Withdraw, or Mint to OpenSea", "For OpenSea: place in Stash → click Zeeverse Logo to Mint → transfer to self-custody wallet (zeeverse-items)."],
      },
      "mask->vee": {
        kind: "ok",
        zh: ["✅ 仅支持链上 OpenSea 交易", "Genesis Mask 与 Land 不进入链下 GEX/Marketplace，直接在 OpenSea 官方合集（zeeverse-masks / zeeverse-lands）链上交易。"],
        en: ["✅ On-Chain OpenSea Only", "Genesis Masks and Lands cannot list on off-chain GEX/Marketplace; trade them on OpenSea (zeeverse-masks / zeeverse-lands)."],
      },
    };

    function renderFlow() {
      const f = fromSel.value;
      const t = toSel.value;
      if (f === t) {
        flowOut.className = "flow-result ok";
        flowOut.textContent = isZh ? "起点与目标相同，无需转换。" : "Source and destination are identical—no conversion needed.";
        return;
      }
      const key = `${f}->${t}`;
      let rec = ROUTES[key];
      if (!rec) {
        if (f === "mask") {
          rec = {
            kind: "blocked",
            zh: ["❌ 创世面具 / 土地不能直接换游戏内 Gold 或 Spirit", "请先在 OpenSea 链上卖出获得加密资产/兑换为 $VEE，再经官网 Deposit 充入。"],
            en: ["❌ Genesis Masks / Lands Cannot Trade Directly for Off-Chain Currency", "Sell on-chain via OpenSea first, convert to $VEE, then Deposit on the website."],
          };
        } else if (f === "gear" && t === "spirit") {
          rec = {
            kind: "ok",
            zh: ["✅ 可用萨满 Lv.30 法术 Lesser Transmutation 或卖给 The Hoarder", "多余低阶链下装备可拆解/售卖换 Spirit；有市场价值的稀有装优先挂 Marketplace 换 Gold。"],
            en: ["✅ Shaman Lv.30 Lesser Transmutation or The Hoarder", "Convert spare low-tier off-chain gear into Spirit; list valuable gear on Marketplace for Gold instead."],
          };
        } else if (f === "materials" && t === "vee") {
          rec = {
            kind: "ok",
            zh: ["✅ 先在 GEX 卖成 Gold（5% 费），再官网 1:1 提现成 $VEE", "或在官网 Market 页直接以 $VEE 计价卖出后执行整数 Withdraw。"],
            en: ["✅ Sell on GEX for Gold (5% fee), then Withdraw 1:1 to $VEE", "Or sell directly on the Web Market tab and withdraw whole units."],
          };
        } else {
          rec = {
            kind: "warn",
            zh: ["ℹ️ 请通过市场交易过渡", "不同类别资产需先经 GEX / Marketplace / OpenSea 换成 $VEE 或 Gold，再按需存入对应货币。"],
            en: ["ℹ️ Route via Marketplace / GEX", "Trade into Gold or $VEE via GEX, Marketplace, or OpenSea, then deposit into your target currency."],
          };
        }
      }
      const lines = isZh ? rec.zh : rec.en;
      flowOut.className = `flow-result ${rec.kind}`;
      flowOut.replaceChildren(
        el("strong", { text: lines[0] }),
        ...lines.slice(1).map((line) => el("p", { style: "margin:.4rem 0 0;font-size:.9rem", text: line }))
      );
    }

    fromSel?.addEventListener("change", renderFlow);
    toSel?.addEventListener("change", renderFlow);
    renderFlow();
  }

  /* ============================================================
   * 6. RECOMMENDED BUILDS HUB (DUNGEONS / MULCHER / HEIST ATK / DEF)
   * ============================================================ */
  const buildsApp = document.getElementById("builds-app");
  if (buildsApp && DATA.builds && DATA.modes) {
    const modeTabs = Array.from(buildsApp.querySelectorAll("[data-bmode]"));
    const modeDesc = document.getElementById("builds-mode-desc");
    const buildGrid = document.getElementById("builds-grid");
    const zeeNames = DATA.zee_names || {};
    const validModes = new Set(DATA.modes.map((m) => m.id));
    let activeMode = validModes.has(location.hash.slice(1)) ? location.hash.slice(1) : DATA.modes[0].id;

    function renderBuilds() {
      for (const b of modeTabs) b.setAttribute("aria-selected", String(b.dataset.bmode === activeMode));
      const modeObj = DATA.modes.find((m) => m.id === activeMode) || DATA.modes[0];
      if (modeDesc) modeDesc.textContent = isZh ? modeObj.desc_zh : modeObj.desc_en;

      const list = DATA.builds.filter((b) => b.mode === activeMode);
      const tierBadgeCls = { entry: "badge-official", budget: "badge-official", mid: "badge-verified", endgame: "badge-warn" };
      buildGrid.replaceChildren(
        ...list.map((b) => {
          const tier = b.tier || "entry";
          const tips = isZh ? b.tips_zh : b.tips_en;
          const ev = b.evidence || null;
          const simPreset = ev && ev.sim_preset ? ev.sim_preset : "";
          const ctaHref = simPreset
            ? `../tools/battle-simulator.html?preset=${encodeURIComponent(simPreset)}`
            : (b.mode === "mulcher" ? "../tools/battle-simulator.html?mode=world_boss" : "");
          const ctaText = simPreset
            ? (isZh ? "🎮 一键导入模拟器试试 →" : "🎮 Try in Battle Simulator →")
            : (b.mode === "mulcher"
                ? (isZh ? "🌳 打开单刷世界 BOSS 模拟器 →" : "🌳 Open Solo World Boss Sim →")
                : "");
          return el("article", { class: `build-card ${tier}` }, [
            el("div", { class: "build-head" }, [
              el("div", {}, [
                el("span", { class: `badge ${tierBadgeCls[tier] || "badge-official"}`, text: isZh ? b.tier_zh : b.tier_en }),
                el("h3", { text: isZh ? b.title_zh : b.title_en }),
              ]),
              ctaHref
                ? el("a", { class: "build-sim-cta", href: ctaHref, text: ctaText })
                : null,
            ]),
            ev
              ? el("div", { class: "build-evidence-strip" }, [
                  Array.isArray(ev.modes) && ev.modes.length
                    ? el("div", { class: "build-ev-modes" }, ev.modes.map((m) =>
                        el("div", { class: `build-ev-chip ${m.kind || "auto"}` }, [
                          el("span", { class: "build-ev-chip-tag", text: isZh ? m.label_zh : m.label_en }),
                          el("span", { class: "build-ev-chip-val", text: isZh ? m.value_zh : m.value_en }),
                          (isZh ? m.detail_zh : m.detail_en)
                            ? el("span", { class: "build-ev-chip-sub", text: isZh ? m.detail_zh : m.detail_en })
                            : null,
                        ])
                      ))
                    : el("div", { class: "build-ev-metrics" }, [
                        el("span", { class: "build-ev-wr", text: isZh ? ev.win_rate_zh : ev.win_rate_en }),
                        el("span", { class: "build-ev-stat", text: isZh ? ev.metric_zh : ev.metric_en }),
                      ]),
                  (isZh ? ev.mode_note_zh : ev.mode_note_en)
                    ? el("span", { class: "build-ev-note", text: isZh ? ev.mode_note_zh : ev.mode_note_en })
                    : null,
                  el("span", { class: "build-ev-bench", text: isZh ? `测试条件：${ev.benchmark_zh}` : `Test setup: ${ev.benchmark_en}` }),
                ])
              : null,
            el("p", { style: "margin:0;color:var(--muted);font-size:.92rem", text: isZh ? b.summary_zh : b.summary_en }),
            el("div", { class: "build-columns" }, [
              el("div", { class: "build-subbox" }, [
                el("h4", { text: isZh ? "推荐出战 Zee" : "Recommended Zees" }),
                el("div", { class: "build-roster" }, b.zees.map((z) => {
                  const isBoss = z.id === "mulcher";
                  const stage = z.stage || ((tier === "entry" && b.mode === "dungeons") ? "evo1" : "evo2");
                  const src = zeeImg(z.id, stage);
                  const displayName = isBoss ? "Mulcher" : (zeeNames[z.id] || z.id);
                  const href = isBoss ? "../guides/mulcher.html" : `../db/zees.html?q=${encodeURIComponent(displayName.split(" ")[0])}`;
                  const traitLbl = z.traits_zh || z.traits_en ? (isZh ? z.traits_zh : z.traits_en) : "";
                  return el("a", { class: "build-unit", href }, [
                    src ? el("img", { class: "zee-portrait sm", src, alt: displayName, width: "46", height: "46", loading: "lazy" }) : null,
                    el("div", {}, [
                      el("strong", { text: displayName }),
                      el("small", { text: isZh ? z.role_zh : z.role_en }),
                      traitLbl ? el("span", { class: "build-trait-pill", text: `⚡ ${traitLbl}` }) : null,
                    ]),
                  ]);
                })),
              ]),
              el("div", { class: "build-subbox" }, [
                el("h4", { text: isZh ? "推荐配装与药水" : "Recommended Gear & Potions" }),
                el("div", { class: "build-roster" }, b.gear.map((g) => {
                  const src = itemImg(g.id);
                  return el("a", { class: "build-unit", href: `../db/item.html?id=${encodeURIComponent(g.id)}` }, [
                    src ? el("img", { class: "item-icon sm", src, alt: isZh ? g.label_zh : g.label_en, width: "34", height: "34", loading: "lazy" }) : null,
                    el("div", {}, [
                      el("strong", { text: isZh ? g.label_zh : g.label_en }),
                    ]),
                  ]);
                })),
              ]),
            ]),
            el("ul", { class: "build-tips" }, tips.map((t) => el("li", { text: t }))),
          ]);
        })
      );
    }

    modeTabs.forEach((b) =>
      b.addEventListener("click", () => {
        activeMode = b.dataset.bmode;
        renderBuilds();
      })
    );
    renderBuilds();
  }

  /* ============================================================
   * 7. STANDALONE QUESTS HUB (FILTERABLE 10 CLASSIC QUESTS)
   * ============================================================ */
  const questsApp = document.getElementById("quests-app");
  if (questsApp && DATA.quests) {
    const qGrid = document.getElementById("quest-grid");
    const qSearch = document.getElementById("quest-search");
    const qFilter = document.getElementById("quest-filter");
    const qCount = document.getElementById("quest-count");
    let group = "all";
    let query = "";

    qFilter?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-qgroup]");
      if (!btn) return;
      group = btn.dataset.qgroup;
      for (const b of qFilter.querySelectorAll("button[data-qgroup]")) {
        b.setAttribute("aria-pressed", String(b === btn));
      }
      renderQuests();
    });
    qSearch?.addEventListener("input", () => {
      query = qSearch.value.trim().toLowerCase();
      renderQuests();
    });

    function renderQuests() {
      const filtered = DATA.quests.filter((q) => {
        if (group !== "all" && q.group !== group) return false;
        if (query) {
          const hay = [q.name, q.zh, q.req_zh, q.req_en, q.reward_zh, q.reward_en, q.steps_zh, q.steps_en].join(" ").toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });
      if (qCount) {
        qCount.textContent = isZh
          ? `显示 ${filtered.length} / ${DATA.quests.length} 条任务`
          : `Showing ${filtered.length} / ${DATA.quests.length} quests`;
      }
      qGrid.replaceChildren(
        ...filtered.map((q) => {
          const badgeCls = q.status === "disabled" ? "badge-warn" : q.status === "reworked" ? "badge-verified" : "badge-official";
          const rewardImgs = (q.reward_items || []).map((iid) => {
            const src = itemImg(iid);
            return src ? el("img", { class: "item-icon sm", src, alt: q.name, width: "34", height: "34", loading: "lazy" }) : null;
          }).filter(Boolean);
          const refs = [];
          if (q.guanguan_url) {
            refs.push(el("a", {
              class: "quest-ref-link",
              href: q.guanguan_url,
              target: "_blank",
              rel: "noopener",
              text: isZh ? "關關原页 ↗" : "GuanGuan ↗",
            }));
          }
          if (q.jayden_url) {
            refs.push(el("a", {
              class: "quest-ref-link",
              href: q.jayden_url,
              target: "_blank",
              rel: "noopener",
              text: isZh ? "Jayden 视频 ↗" : "Jayden Video ↗",
            }));
          }
          return el("article", { class: `quest-card ${q.status === "disabled" ? "disabled" : ""}`, id: q.id }, [
            el("div", { class: "quest-top" }, [
              el("h3", {}, el("a", { class: "quest-title-link", href: `${q.id}.html`, text: isZh ? q.zh : q.name })),
              el("span", { class: `badge ${badgeCls}`, text: isZh ? q.status_zh : q.status_en }),
            ]),
            el("div", { class: "quest-meta" }, [
              el("div", {}, [
                el("strong", { text: isZh ? "前置要求：" : "Requirements: " }),
                document.createTextNode(isZh ? q.req_zh : q.req_en),
              ]),
              el("div", { class: "quest-rewards" }, [
                ...rewardImgs,
                el("span", {}, [
                  el("strong", { text: isZh ? "核心奖励：" : "Rewards: " }),
                  document.createTextNode(isZh ? q.reward_zh : q.reward_en),
                ]),
              ]),
            ]),
            el("p", { class: "quest-steps", text: isZh ? q.steps_zh : q.steps_en }),
            el("div", { class: "quest-card-actions" }, [
              el("a", {
                class: "quest-primary-cta",
                href: `${q.id}.html`,
                text: isZh ? "📖 阅读完整独立攻略 →" : "📖 Read Full Walkthrough →",
              }),
              refs.length
                ? el("div", { class: "quest-ref-row" }, [
                    el("span", { class: "quest-ref-label", text: isZh ? "参考源：" : "Ref:" }),
                    ...refs,
                  ])
                : null,
            ]),
          ]);
        })
      );
    }
    renderQuests();
  }

  /* ============================================================
   * 8. TREASURE MAPS VISUAL CLUE MATCHER & LIGHTBOX
   * ============================================================ */
  const treasureApp = document.getElementById("treasure-app");
  if (treasureApp && DATA.spots) {
    const clueGrid = document.getElementById("tm-clue-grid");
    const spotList = document.getElementById("tm-spot-list");
    const searchInp = document.getElementById("tm-search");
    const countEl = document.getElementById("tm-count");
    const regBox = document.getElementById("tm-filter-region");
    const regById = Object.fromEntries((DATA.regions || []).map((r) => [r.id, r]));

    const lb = document.getElementById("tm-lightbox");
    const lbImg = document.getElementById("tm-lb-img");
    const lbTitle = document.getElementById("tm-lb-title");
    const lbCap = document.getElementById("tm-lb-caption");
    const lbPrev = document.getElementById("tm-lb-prev");
    const lbNext = document.getElementById("tm-lb-next");

    const state = { region: "all", q: "", activeSpot: null };
    let galleryFlat = [];
    let lbIndex = 0;

    function openLightbox(idx) {
      if (!lb || !galleryFlat.length) return;
      lbIndex = ((idx % galleryFlat.length) + galleryFlat.length) % galleryFlat.length;
      const item = galleryFlat[lbIndex];
      lbImg.src = item.src;
      lbImg.alt = item.title;
      lbTitle.textContent = item.title;
      lbCap.textContent = item.caption;
      lb.hidden = false;
      document.body.style.overflow = "hidden";
    }
    function closeLightbox() {
      if (!lb) return;
      lb.hidden = true;
      document.body.style.overflow = "";
    }
    lb?.addEventListener("click", (e) => {
      if (e.target.closest("[data-lb-close]")) closeLightbox();
    });
    lbPrev?.addEventListener("click", () => openLightbox(lbIndex - 1));
    lbNext?.addEventListener("click", () => openLightbox(lbIndex + 1));
    document.addEventListener("keydown", (e) => {
      if (!lb || lb.hidden) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") openLightbox(lbIndex - 1);
      else if (e.key === "ArrowRight") openLightbox(lbIndex + 1);
    });

    function jumpToSpot(spotId) {
      state.activeSpot = spotId;
      for (const c of clueGrid.querySelectorAll(".tm-clue-card")) {
        c.classList.toggle("is-active", c.dataset.spotId === spotId);
      }
      const target = document.getElementById(spotId);
      if (target) {
        for (const s of spotList.querySelectorAll(".tm-spot-card")) {
          s.classList.toggle("is-targeted", s.id === spotId);
        }
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    function renderTreasure() {
      const q = (state.q || "").trim().toLowerCase();
      const filtered = DATA.spots.filter((sp) => {
        if (state.region !== "all" && sp.region !== state.region) return false;
        if (q) {
          const hay = [
            `#${sp.num}`, String(sp.num), sp.id, sp.region, sp.region_zh,
            sp.title_zh, sp.title_en, sp.clue_hint_zh, sp.clue_hint_en,
            sp.route_zh, sp.route_en, sp.landmark_zh, sp.landmark_en,
            sp.credit_zh || "", sp.credit_en || "",
          ].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (countEl) {
        countEl.textContent = isZh
          ? `显示 ${filtered.length} / ${DATA.spots.length} 处实拍点位`
          : `Showing ${filtered.length} / ${DATA.spots.length} verified spots`;
      }

      // 1. Visual Parchment Clue Wall
      clueGrid.replaceChildren(
        ...filtered.map((sp) => {
          const reg = regById[sp.region] || { color: "var(--green)", zh: sp.region_zh, en: sp.region };
          return el("button", {
            type: "button",
            class: `tm-clue-card${state.activeSpot === sp.id ? " is-active" : ""}`,
            "data-spot-id": sp.id,
            onclick: () => jumpToSpot(sp.id),
          }, [
            el("div", { class: "tm-clue-head" }, [
              el("span", { class: "tm-num-badge", text: `#${sp.num}` }),
              el("span", { class: "badge badge-mono" }, [
                el("span", { class: "elem-dot", style: `background:${reg.color}` }),
                document.createTextNode(isZh ? reg.zh : reg.en),
              ]),
            ]),
            el("div", { class: "tm-clue-thumb-wrap" }, [
              el("img", {
                src: `${ROOT}${sp.images.clue}`,
                alt: isZh ? `藏宝图 #${sp.num} 羊皮纸线索` : `Treasure Spot #${sp.num} parchment clue`,
                loading: "lazy",
              }),
            ]),
            el("p", { class: "tm-clue-hint", text: isZh ? sp.clue_hint_zh : sp.clue_hint_en }),
          ]);
        })
      );

      // 2. Full 3-Panel Spot Detail Cards + Lightbox Registry
      galleryFlat = [];
      spotList.replaceChildren(
        ...filtered.map((sp) => {
          const reg = regById[sp.region] || { color: "var(--green)", zh: sp.region_zh, en: sp.region };
          const shots = [
            {
              role: "map",
              label: isZh ? "🗺️ 世界地图标点" : "🗺️ World Map Pin",
              src: `${ROOT}${sp.images.map}`,
              caption: isZh ? sp.route_zh : sp.route_en,
            },
            {
              role: "scene",
              label: isZh ? "🎮 游戏内 3D 站位" : "🎮 In-Game 3D Spot",
              src: `${ROOT}${sp.images.scene}`,
              caption: isZh ? sp.landmark_zh : sp.landmark_en,
            },
            {
              role: "clue",
              label: isZh ? "📜 羊皮纸线索" : "📜 Parchment Clue",
              src: `${ROOT}${sp.images.clue}`,
              caption: isZh ? sp.clue_hint_zh : sp.clue_hint_en,
            },
          ];

          const shotEls = shots.map((sh) => {
            const idx = galleryFlat.length;
            galleryFlat.push({
              src: sh.src,
              title: `#${sp.num} · ${isZh ? sp.title_zh : sp.title_en} — ${sh.label}`,
              caption: sh.caption,
            });
            return el("figure", { class: `tm-shot tm-shot-${sh.role}` }, [
              el("button", {
                type: "button",
                class: "tm-shot-btn",
                title: isZh ? "点击放大查看高清原图" : "Click to zoom full-size",
                onclick: () => openLightbox(idx),
              }, [
                el("img", {
                  src: sh.src,
                  alt: `#${sp.num} ${sh.label}`,
                  loading: "lazy",
                }),
                el("span", { class: "tm-zoom-pill", text: isZh ? "🔍 放大" : "🔍 Zoom" }),
              ]),
              el("figcaption", { text: sh.label }),
            ]);
          });

          return el("article", {
            class: `tm-spot-card${state.activeSpot === sp.id ? " is-targeted" : ""}`,
            id: sp.id,
            style: `border-left-color:${reg.color}`,
          }, [
            el("div", { class: "tm-spot-head" }, [
              el("div", { class: "tm-spot-title-row" }, [
                el("span", { class: "tm-num-badge lg", text: `#${sp.num}` }),
                el("span", { class: "badge badge-mono" }, [
                  el("span", { class: "elem-dot", style: `background:${reg.color}` }),
                  document.createTextNode(isZh ? reg.zh : reg.en),
                ]),
                el("h3", { text: isZh ? sp.title_zh : sp.title_en }),
                ...((isZh ? sp.credit_zh : sp.credit_en)
                  ? [el("span", { class: "badge badge-verified", text: `🙏 ${isZh ? sp.credit_zh : sp.credit_en}` })]
                  : []),
              ]),
              el("a", {
                class: "tm-back-top",
                href: "#tm-clue-wall",
                text: isZh ? "↑ 回到线索墙" : "↑ Clue Wall",
              }),
            ]),
            el("div", { class: "tm-spot-meta" }, [
              el("div", {}, [
                el("strong", { text: isZh ? "🧭 跑图路线：" : "🧭 Route: " }),
                document.createTextNode(isZh ? sp.route_zh : sp.route_en),
              ]),
              el("div", {}, [
                el("strong", { text: isZh ? "📍 3D 站位地标：" : "📍 Exact 3D Spot: " }),
                document.createTextNode(isZh ? sp.landmark_zh : sp.landmark_en),
              ]),
            ]),
            el("div", { class: "tm-gallery" }, shotEls),
          ]);
        })
      );
    }

    regBox?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-val]");
      if (!btn) return;
      state.region = btn.dataset.val;
      for (const b of regBox.querySelectorAll("button[data-val]")) {
        b.setAttribute("aria-pressed", String(b === btn));
      }
      renderTreasure();
    });
    searchInp?.addEventListener("input", () => {
      state.q = searchInp.value;
      renderTreasure();
    });

    renderTreasure();
    if (location.hash && location.hash.startsWith("#spot-")) {
      const targetId = location.hash.slice(1);
      if (DATA.spots.some((s) => s.id === targetId)) {
        setTimeout(() => jumpToSpot(targetId), 60);
      }
    }
  }
})();

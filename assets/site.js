const themeButton = document.querySelector(".theme");
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const label = theme === "dark" ? themeButton.dataset.light : themeButton.dataset.dark;
  themeButton.setAttribute("aria-label", label);
  themeButton.title = label;
}
if (themeButton) {
  let theme = "light";
  try {
    if (localStorage.getItem("zeeverse-theme") === "dark") theme = "dark";
  } catch {
    // Works even if storage is blocked.
  }
  applyTheme(theme);
  themeButton.hidden = false;
  themeButton.addEventListener("click", () => {
    theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(theme);
    try {
      localStorage.setItem("zeeverse-theme", theme);
    } catch {
      // Keep selected theme for current session.
    }
  });
}

const normalizeText = (text) =>
  String(text || "").normalize("NFKC").replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ");

function makeHighlightFragment(text, regex) {
  const fragment = document.createDocumentFragment();
  let position = 0;
  for (const match of text.matchAll(regex)) {
    fragment.append(text.slice(position, match.index));
    const mark = document.createElement("mark");
    mark.textContent = match[0];
    fragment.append(mark);
    position = match.index + match[0].length;
  }
  fragment.append(text.slice(position));
  return fragment;
}

function makeSnippet(text, hit, length) {
  const start = Math.max(0, hit - 38);
  const end = Math.min(text.length, hit + length + 96);
  return (start > 0 ? "…" : "") + text.slice(start, end).trim() + (end < text.length ? "…" : "");
}

// Bilingual synonym groups for intuitive cross-language global search
const SYNONYM_GROUPS = [
  ["烤鱼", "熟鱼", "钓鱼", "烹饪", "fish", "fishing", "cooking", "glooper", "snork"],
  ["世界boss", "大boss", "mulcher", "moku", "molko", "flatten", "world boss"],
  ["heist", "掠夺", "金库", "守库", "抢劫", "hrt", "$hrt", "melon tusk", "heist token"],
  ["能量药", "体力", "能量", "energy", "potion"],
  ["装备", "套装", "面具", "武器", "gear", "equipment", "set", "mask", "staff", "shield", "mace"],
  ["属性", "克制", "火", "水", "草", "暗物质", "星界", "光辉", "element", "fire", "water", "grass", "dark matter", "astral", "radiant"],
  ["地牢", "副本", "暗影", "无尽", "无尽试炼", "hollow trials", "infinity", "叠盾", "台子", "灵魂头", "forge", "熔炉", "wicker", "ship", "well", "slumber", "dungeon", "umbra", "xp", "升级", "经验", "leveling"],
  ["任务", "主线", "quest", "soulchain", "soul searching", "oath", "cut made", "root of the problem"],
  ["货币", "互转", "充值", "提现", "gex", "market", "vee", "gold", "spirit", "hoarder", "经济"],
  ["进化", "evolve", "evolution", "coyote", "lapsa", "fox", "狐狸", "evo3"],
  ["鱼竿", "木杆", "rod", "pole", "fishing pole", "wood rod"],
  ["地图", "传送", "图腾", "熔炉", "锯木厂", "map", "totem", "furnace", "sawmill", "wakatlan", "wilds", "ruins", "meadow"],
];

function expandSearchTerms(terms) {
  return terms.map((term) => {
    const alts = new Set([term]);
    for (const grp of SYNONYM_GROUPS) {
      if (grp.some((g) => g === term || (term.length >= 2 && g.includes(term)))) {
        for (const g of grp) alts.add(g);
      }
    }
    return Array.from(alts);
  });
}

// Preserve query params & hash (e.g. ?mode=world_boss, ?preset=..., #mulcher, #perks) across EN <-> ZH switch
for (const langLink of document.querySelectorAll(".languages a[href]")) {
  langLink.addEventListener("click", () => {
    const baseHref = langLink.getAttribute("href");
    if (!baseHref || baseHref.startsWith("#")) return;
    const cleanBase = baseHref.split("?")[0].split("#")[0];
    const suffix = (location.search || "") + (location.hash || "");
    if (suffix) langLink.setAttribute("href", cleanBase + suffix);
  });
}

// 0. Grouped Top Navigation Dropdowns & Mobile Drawer
const navGroups = Array.from(document.querySelectorAll(".nav-group"));
if (navGroups.length) {
  const canHover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const closeTimers = new WeakMap();
  const hoverOpenAt = new WeakMap();
  const setGroupOpen = (grp, open) => {
    const t = closeTimers.get(grp);
    if (t) { clearTimeout(t); closeTimers.delete(grp); }
    grp.classList.toggle("is-open", open);
    const btn = grp.querySelector(".nav-trigger");
    const menu = grp.querySelector(".nav-menu");
    if (btn) btn.setAttribute("aria-expanded", String(open));
    if (menu) menu.hidden = !open;
    if (!open) hoverOpenAt.delete(grp);
  };
  const closeAllGroups = (except = null) => {
    for (const g of navGroups) if (g !== except) setGroupOpen(g, false);
  };
  for (const grp of navGroups) {
    const btn = grp.querySelector(".nav-trigger");
    if (!btn) continue;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const justHovered = grp.classList.contains("is-open") && (performance.now() - (hoverOpenAt.get(grp) || 0) < 400);
      if (justHovered) {
        hoverOpenAt.delete(grp);
        return;
      }
      const willOpen = !grp.classList.contains("is-open");
      closeAllGroups(grp);
      setGroupOpen(grp, willOpen);
    });
    if (canHover) {
      grp.addEventListener("mouseenter", () => {
        const wasOpen = grp.classList.contains("is-open");
        closeAllGroups(grp);
        setGroupOpen(grp, true);
        if (!wasOpen) hoverOpenAt.set(grp, performance.now());
      });
      grp.addEventListener("mouseleave", () => {
        const timer = setTimeout(() => setGroupOpen(grp, false), 140);
        closeTimers.set(grp, timer);
      });
    }
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".nav-group")) closeAllGroups();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllGroups();
  });
}

const drawerToggle = document.getElementById("nav-drawer-toggle");
const mobileDrawer = document.getElementById("mobile-nav-drawer");
if (drawerToggle && mobileDrawer) {
  const setDrawer = (open) => {
    mobileDrawer.hidden = !open;
    drawerToggle.setAttribute("aria-expanded", String(open));
    const bars = drawerToggle.querySelector(".menu-bars");
    if (bars) bars.textContent = open ? "✕" : "☰";
  };
  drawerToggle.addEventListener("click", () => setDrawer(mobileDrawer.hidden));
  mobileDrawer.addEventListener("click", (e) => {
    if (e.target.closest("a")) setDrawer(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !mobileDrawer.hidden) setDrawer(false);
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 928 && !mobileDrawer.hidden) setDrawer(false);
  });
}

// 1. Unified Global Search Engine (shared by Homepage bar & Top-Bar Quick-Search Modal)
let sharedSearchData = null;
let sharedSearchState = "idle";
let sharedTranscriptMap = null;
let sharedTranscriptState = "idle";
const searchListeners = new Set();

function notifySearchListeners() {
  for (const fn of searchListeners) fn();
}

function loadSharedSearchIndex(src) {
  if (sharedSearchState !== "idle" || !src) return;
  sharedSearchState = "loading";
  const s = document.createElement("script");
  s.src = src;
  s.onload = () => {
    sharedSearchData = globalThis.zeeverseSearchIndex || null;
    delete globalThis.zeeverseSearchIndex;
    sharedSearchState = sharedSearchData ? "ready" : "failed";
    s.remove();
    notifySearchListeners();
  };
  s.onerror = () => {
    sharedSearchState = "failed";
    s.remove();
    notifySearchListeners();
  };
  document.head.append(s);
}

function loadSharedTranscripts(src) {
  if (sharedTranscriptState !== "idle" || !src) return;
  sharedTranscriptState = "loading";
  const s = document.createElement("script");
  s.src = src;
  s.onload = () => {
    sharedTranscriptMap = new Map();
    for (const [day, records] of Object.entries(globalThis.zeeverseTranscriptData || {})) {
      const passages = records.map(([anchor, seconds, text]) => ({
        anchor,
        seconds,
        text,
        low: normalizeText(text).toLowerCase(),
      }));
      sharedTranscriptMap.set(day, passages);
    }
    delete globalThis.zeeverseTranscriptData;
    sharedTranscriptState = "ready";
    s.remove();
    notifySearchListeners();
  };
  s.onerror = () => {
    sharedTranscriptState = "failed";
    s.remove();
  };
  document.head.append(s);
}

function attachGlobalSearch(inputEl, panelEl, containerEl, onNavigate = null) {
  if (!inputEl || !panelEl || !containerEl) return null;
  const locale = document.documentElement.lang.startsWith("zh") ? "zh" : "en";
  const prefix = containerEl.dataset.rootPrefix || "";
  const localePrefix = locale === "zh" ? "zh/" : "";
  const indexSrc = containerEl.dataset.searchIndex;
  const transcriptSrc = containerEl.dataset.transcriptIndex;

  const labels = locale === "zh"
    ? {
        loading: "正在加载全站索引…",
        db: "图鉴、工具与链接",
        guides: "攻略百科",
        ama: "AMA 档案与原声",
        empty: "未找到匹配结果，试试输入英文专名或更换关键词。",
        found: "共命中 {n} 条结果",
        transcript: "原始转录",
        clear: "按 Esc 关闭",
      }
    : {
        loading: "Loading site index…",
        db: "Zeedex, Items, Tools & Links",
        guides: "Strategy Guides",
        ama: "AMA Recaps & Transcripts",
        empty: "No matches found. Try an English item/Zee name or shorter keyword.",
        found: "{n} matching results",
        transcript: "Transcript",
        clear: "Esc to close",
      };

  const matchesExpanded = (haystack, termGroups) =>
    termGroups.every((alts) => alts.some((a) => haystack.includes(a)));

  const formatClock = (sec) => {
    if (sec == null) return "";
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    const h = Math.floor(m / 60);
    const mm = String(m % 60).padStart(2, "0");
    const ss = String(s).padStart(2, "0");
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  };

  function renderGroup(title, hits, highlightRe) {
    if (!hits.length) return null;
    const sec = document.createElement("div");
    sec.className = "global-group";
    const h3 = document.createElement("h3");
    h3.textContent = `${title} (${hits.length})`;
    sec.append(h3);
    const ul = document.createElement("ul");
    ul.className = "global-hit-list";
    for (const hit of hits) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "global-hit";
      a.href = hit.href;
      if (onNavigate) a.addEventListener("click", onNavigate);
      const top = document.createElement("span");
      top.className = "global-hit-title";
      top.append(makeHighlightFragment(hit.title, highlightRe));
      if (hit.badge) {
        const b = document.createElement("span");
        b.className = "badge badge-mono";
        b.textContent = hit.badge;
        top.append(b);
      }
      a.append(top);
      if (hit.sub) {
        const sub = document.createElement("span");
        sub.className = "global-hit-sub";
        sub.append(makeHighlightFragment(hit.sub, highlightRe));
        a.append(sub);
      }
      li.append(a);
      ul.append(li);
    }
    sec.append(ul);
    return sec;
  }

  function renderResults() {
    const raw = normalizeText(inputEl.value).trim();
    if (!raw) {
      panelEl.hidden = true;
      panelEl.replaceChildren();
      return;
    }
    loadSharedSearchIndex(indexSrc);
    loadSharedTranscripts(transcriptSrc);
    panelEl.hidden = false;
    if (sharedSearchState !== "ready" || !sharedSearchData) {
      panelEl.textContent = labels.loading;
      return;
    }
    const terms = raw.toLowerCase().split(" ").filter(Boolean);
    const groups = expandSearchTerms(terms);
    const highlightRe = new RegExp(
      terms.map((t) => t.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&")).join("|"),
      "giu"
    );

    const rawLow = raw.toLowerCase();
    const rawIdLow = rawLow.replace(/^#(?=\d+$)/, "");
    const scoreHit = (titlesLow, hayLow, idLow = "") => {
      if (idLow && (idLow === rawLow || idLow === rawIdLow)) return 5;
      if (titlesLow.some((t) => t === rawLow)) return 5;
      if (titlesLow.some((t) => t.includes(rawLow))) return 4;
      const joinedTitle = titlesLow.join(" ");
      if (terms.every((t) => joinedTitle.includes(t))) return 3;
      if (hayLow.includes(rawLow) || (rawIdLow !== rawLow && hayLow.includes(rawIdLow)) || terms.every((t) => hayLow.includes(t))) return 2;
      if (matchesExpanded(hayLow, groups)) return 1;
      return 0;
    };

    const dbScored = [];
    for (let i = 0; i < (sharedSearchData.db || []).length; i++) {
      const entry = sharedSearchData.db[i];
      const title = locale === "zh" ? entry.title_zh : entry.title_en;
      const titlesLow = [
        normalizeText(entry.title_en).toLowerCase(),
        normalizeText(entry.title_zh).toLowerCase(),
      ].filter(Boolean);
      const hay = normalizeText(entry.search).toLowerCase();
      const idLow = String(entry.badge || "").replace(/^#/, "").toLowerCase();
      const score = scoreHit(titlesLow, hay, idLow);
      if (score > 0) {
        dbScored.push({
          score,
          idx: i,
          hit: {
            title,
            sub: locale === "zh" ? entry.sub_zh : entry.sub_en,
            badge: entry.badge,
            href: prefix + localePrefix + entry.path,
          },
        });
      }
    }
    dbScored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    const dbHits = dbScored.slice(0, 6).map((x) => x.hit);

    const guideScored = [];
    for (let i = 0; i < (sharedSearchData.guides || []).length; i++) {
      const g = sharedSearchData.guides[i];
      if (g.locale !== locale) continue;
      const titleLow = normalizeText(g.title).toLowerCase();
      const hay = normalizeText(g.title + " " + g.summary + " " + g.body).toLowerCase();
      const score = scoreHit([titleLow], hay);
      if (score > 0) {
        const bodyLow = normalizeText(g.body).toLowerCase();
        const firstTerm = terms.find((t) => bodyLow.includes(t)) || terms[0];
        const idx = bodyLow.indexOf(firstTerm);
        guideScored.push({
          score,
          idx: i,
          hit: {
            title: g.title,
            sub: idx >= 0 ? makeSnippet(g.body, idx, firstTerm.length) : g.summary,
            badge: "v" + g.patch,
            href: prefix + g.href,
          },
        });
      }
    }
    guideScored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    const guideHits = guideScored.map((x) => x.hit);

    const amaScored = [];
    for (let i = 0; i < (sharedSearchData.ama || []).length; i++) {
      const r = sharedSearchData.ama[i];
      if (r.locale !== locale) continue;
      const titleLow = normalizeText(`${r.day} ${r.topic}`).toLowerCase();
      const hay = normalizeText(r.day + " " + r.topic + " " + r.body).toLowerCase();
      const score = scoreHit([titleLow], hay);
      if (score > 0) {
        const bodyLow = normalizeText(r.body).toLowerCase();
        const firstTerm = terms.find((t) => bodyLow.includes(t)) || terms[0];
        const idx = bodyLow.indexOf(firstTerm);
        amaScored.push({
          score,
          idx: i,
          hit: {
            title: `${r.day} · ${r.topic}`,
            sub: idx >= 0 ? makeSnippet(r.body, idx, firstTerm.length) : "",
            badge: "AMA",
            href: prefix + r.href,
          },
        });
      }
    }
    amaScored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    const amaHits = amaScored.slice(0, 5).map((x) => x.hit);

    if (sharedTranscriptMap && amaHits.length < 7) {
      for (const [day, passages] of sharedTranscriptMap.entries()) {
        for (const p of passages) {
          if (terms.every((t) => p.low.includes(t))) {
            const idx = p.low.indexOf(terms[0]);
            amaHits.push({
              title: `${day} · ${labels.transcript}${p.seconds != null ? " " + formatClock(p.seconds) : ""}`,
              sub: makeSnippet(p.text, idx, terms[0].length),
              badge: locale === "zh" ? "原声" : "Audio",
              href: `${prefix}transcripts/${day}.html#${p.anchor}`,
            });
            break;
          }
        }
        if (amaHits.length >= 8) break;
      }
    }

    const total = dbHits.length + guideHits.length + amaHits.length;
    const frag = document.createDocumentFragment();
    const head = document.createElement("div");
    head.className = "global-results-head";
    const left = document.createElement("span");
    left.textContent = total ? labels.found.replace("{n}", total) : labels.empty;
    const right = document.createElement("span");
    right.textContent = labels.clear;
    head.append(left, right);
    frag.append(head);

    const g1 = renderGroup(labels.db, dbHits, highlightRe);
    const g2 = renderGroup(labels.guides, guideHits, highlightRe);
    const g3 = renderGroup(labels.ama, amaHits, highlightRe);
    if (g1) frag.append(g1);
    if (g2) frag.append(g2);
    if (g3) frag.append(g3);
    panelEl.replaceChildren(frag);
  }

  searchListeners.add(() => {
    if (inputEl.value.trim()) renderResults();
  });
  inputEl.addEventListener("focus", () => {
    loadSharedSearchIndex(indexSrc);
    loadSharedTranscripts(transcriptSrc);
  }, {once: true});
  inputEl.addEventListener("input", renderResults);
  return { renderResults, preload: () => loadSharedSearchIndex(indexSrc) };
}

const globalQuery = document.getElementById("global-query");
if (globalQuery) {
  const wrap = document.getElementById("global-search-wrap");
  const panel = document.getElementById("global-results");
  const api = attachGlobalSearch(globalQuery, panel, wrap);
  globalQuery.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      globalQuery.value = "";
      api?.renderResults();
      globalQuery.blur();
    }
  });
  window.addEventListener("load", () => {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => api?.preload(), {timeout: 1200});
    } else {
      window.setTimeout(() => api?.preload(), 200);
    }
  }, {once: true});
}

const searchModal = document.getElementById("nav-search-modal");
const searchOpenBtn = document.getElementById("nav-search-open");
const modalQuery = document.getElementById("nav-search-query");
const modalResults = document.getElementById("nav-search-results");
if (searchModal && searchOpenBtn && modalQuery && modalResults) {
  const closeModal = () => {
    searchModal.hidden = true;
    document.body.style.overflow = "";
  };
  const modalApi = attachGlobalSearch(modalQuery, modalResults, searchModal, closeModal);
  const openModal = () => {
    if (mobileDrawer && !mobileDrawer.hidden) {
      mobileDrawer.hidden = true;
      drawerToggle?.setAttribute("aria-expanded", "false");
    }
    searchModal.hidden = false;
    document.body.style.overflow = "hidden";
    modalApi?.preload();
    modalQuery.focus();
    modalQuery.select();
  };
  searchOpenBtn.addEventListener("click", () => {
    if (globalQuery && window.scrollY < 260) {
      globalQuery.focus();
      globalQuery.scrollIntoView({behavior: "smooth", block: "center"});
    } else {
      openModal();
    }
  });
  searchModal.querySelectorAll("[data-search-close]").forEach((el) => el.addEventListener("click", closeModal));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !searchModal.hidden) {
      closeModal();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (searchModal.hidden) openModal();
      else closeModal();
      return;
    }
    if (event.key === "/" && !event.altKey && !event.ctrlKey && !event.metaKey
        && !event.target.closest("input, textarea, select, [contenteditable]")) {
      if (globalQuery) {
        event.preventDefault();
        globalQuery.focus();
      } else if (!document.getElementById("query")) {
        event.preventDefault();
        openModal();
      }
    }
  });
}

// 2. AMA Archive Page Search (preserved 100%)
const query = document.getElementById("query");
if (query) {
  const filter = document.getElementById("filter");
  const status = document.getElementById("result");
  const index = document.getElementById("report-search-index");
  const reports = index ? JSON.parse(index.textContent) : {};
  const months = Array.from(document.querySelectorAll(".month"), (section) => ({
    section,
    count: section.querySelector(".month-count"),
    rows: Array.from(section.querySelectorAll(".entries li"), (row) => {
      const day = row.querySelector("time").dateTime;
      const body = normalizeText(reports[day] || "");
      const transcriptLink = row.querySelector(".transcript-hit");
      return {
        day, row, body,
        title: normalizeText(row.dataset.search).toLowerCase(),
        bodySearch: body.toLowerCase(),
        excerpt: row.querySelector(".entry-excerpt"),
        transcriptLink,
        transcriptHref: transcriptLink?.getAttribute("href"),
        transcriptTime: transcriptLink?.querySelector(".transcript-hit-time"),
        transcriptExcerpt: transcriptLink?.querySelector(".transcript-hit-excerpt"),
      };
    }),
  }));
  const transcripts = new Map();
  let transcriptState = "idle";
  function loadTranscripts() {
    if (transcriptState !== "idle" || !filter.dataset.transcriptIndex) return;
    transcriptState = "loading";
    const script = document.createElement("script");
    script.src = filter.dataset.transcriptIndex;
    script.addEventListener("load", () => {
      for (const [day, records] of Object.entries(globalThis.zeeverseTranscriptData || {})) {
        let offset = 0;
        let textOffset = 0;
        const normalized = [];
        const text = [];
        const passages = records.map(([anchor, seconds, source]) => {
          const part = normalizeText(source).toLowerCase();
          const passage = {anchor, seconds, offset, textOffset, length: source.length};
          normalized.push(part);
          text.push(source);
          offset += part.length + 1;
          textOffset += source.length + 1;
          return passage;
        });
        transcripts.set(day, {passages, search: normalized.join(" "), text: text.join(" ")});
      }
      delete globalThis.zeeverseTranscriptData;
      transcriptState = "ready";
      script.remove();
      if (query.value.trim()) filterReports();
    }, {once: true});
    script.addEventListener("error", () => {
      transcriptState = "failed";
      script.remove();
      if (query.value.trim()) filterReports();
    }, {once: true});
    document.head.append(script);
  }

  function showExcerpt(item, term) {
    if (!item.excerpt) return;
    item.excerpt.hidden = !term;
    if (!term) return;
    const hit = item.bodySearch.indexOf(term);
    item.excerpt.textContent = makeSnippet(item.body, hit, term.length);
  }

  function transcriptMatch(item, terms, missing) {
    const transcript = transcripts.get(item.day);
    if (!transcript || !terms.length) return null;
    const topicalTerms = terms.filter((term) => !item.title.includes(term));
    const required = missing.length ? missing : (topicalTerms.length ? topicalTerms : terms);
    if (!required.every((term) => transcript.search.includes(term))) return null;

    let needle = topicalTerms.length ? topicalTerms.join(" ") : terms.join(" ");
    let hit = transcript.search.indexOf(needle);
    if (hit < 0) {
      needle = required.reduce((longest, term) => term.length > longest.length ? term : longest);
      hit = transcript.search.indexOf(needle);
    }
    const passage = transcript.passages.findLast((part) => part.offset <= hit);
    const textHit = passage.textOffset + Math.min(hit - passage.offset, passage.length - 1);
    return {passage, excerpt: makeSnippet(transcript.text, textHit, needle.length)};
  }

  function showTranscript(item, hit, highlight) {
    if (!item.transcriptLink) return;
    item.transcriptLink.hidden = !hit;
    if (!hit) return;
    const {anchor, seconds} = hit.passage;
    item.transcriptLink.setAttribute("href", item.transcriptHref + "#" + anchor);
    if (seconds === null) {
      item.transcriptTime.textContent = "";
    } else {
      const minute = Math.floor(seconds / 60);
      const clock = [minute % 60, seconds % 60].map((unit) => String(unit).padStart(2, "0")).join(":");
      item.transcriptTime.textContent = " · " + (minute >= 60 ? Math.floor(minute / 60) + ":" : "") + clock;
    }
    item.transcriptExcerpt.replaceChildren(makeHighlightFragment(hit.excerpt, highlight));
  }

  function filterReports() {
    const terms = normalizeText(query.value).toLowerCase().trim().split(" ").filter(Boolean);
    if (terms.length) loadTranscripts();
    const highlight = new RegExp(terms.map((term) => term.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&")).join("|"), "giu");
    let count = 0;
    for (const month of months) {
      let hits = 0;
      for (const item of month.rows) {
        const missing = terms.filter((term) => !item.title.includes(term) && !item.bodySearch.includes(term));
        const original = transcriptMatch(item, terms, missing);
        const visible = !missing.length || original !== null;
        item.row.hidden = !visible;
        showExcerpt(item, visible && terms.find((term) => !item.title.includes(term) && item.bodySearch.includes(term)));
        showTranscript(item, original, highlight);
        if (visible) hits += 1;
      }
      month.section.hidden = hits === 0;
      month.count.textContent = hits;
      count += hits;
    }
    if (!terms.length) {
      status.textContent = status.dataset.count.replace("{count}", count);
    } else {
      const result = count === 0 ? status.dataset.empty
        : count === 1 ? status.dataset.one : status.dataset.found.replace("{count}", count);
      const pending = transcriptState === "loading" ? status.dataset.loading
        : transcriptState === "failed" ? status.dataset.unavailable : "";
      status.textContent = pending ? (count ? result + " · " + pending : pending) : result;
    }
  }
  filter.hidden = false;
  query.addEventListener("focus", loadTranscripts, {once: true});
  query.addEventListener("input", filterReports);
  window.addEventListener("pageshow", filterReports);
  window.addEventListener("load", () => {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(loadTranscripts, {timeout: 1000});
    } else {
      window.setTimeout(loadTranscripts, 0);
    }
  }, {once: true});
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !event.altKey && !event.ctrlKey && !event.metaKey
        && !event.target.closest("input, textarea, select, [contenteditable]")) {
      event.preventDefault();
      query.focus();
    }
  });
  filterReports();
}

const toc = document.querySelector(".toc");
if (toc) {
  toc.addEventListener("click", (event) => {
    if (event.target.closest("a")) toc.open = false;
  });
}

const recording = document.getElementById("original-audio");
if (recording) {
  const errorMessage = document.getElementById("audio-error");
  function seekToTranscriptPassage() {
    const passage = document.getElementById(location.hash.slice(1));
    const cue = passage?.matches(".transcript-passage") && passage.querySelector("[data-audio-time]");
    if (!cue) return;
    recording.preload = "metadata";
    recording.currentTime = Number(cue.dataset.audioTime);
  }
  recording.addEventListener("error", () => { errorMessage.hidden = false; });
  recording.addEventListener("playing", () => { errorMessage.hidden = true; });
  window.addEventListener("hashchange", seekToTranscriptPassage);
  seekToTranscriptPassage();
  document.addEventListener("click", (event) => {
    const cue = event.target.closest("a[data-audio-time]");
    if (!cue || event.defaultPrevented || event.button !== 0 || event.ctrlKey
        || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    recording.currentTime = Number(cue.dataset.audioTime);
    recording.play().catch((error) => {
      if (error.name !== "AbortError") errorMessage.hidden = false;
    });
  });
}

const progress = document.querySelector(".reading-progress");
if (progress) {
  const links = Array.from(document.querySelectorAll(".toc-rail a"));
  const headings = links.map((link) => document.getElementById(link.hash.slice(1)));
  const audioPlayer = document.querySelector(".audio-player");
  let active = null;
  let frame = 0;
  function updateReadingPosition() {
    frame = 0;
    const maximum = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = "scaleX(" + (maximum > 0 ? Math.min(1, window.scrollY / maximum) : 0) + ")";
    let position = 0;
    const readingEdge = 96 + (audioPlayer?.offsetHeight ?? 0);
    for (let index = 0; index < headings.length; index += 1) {
      if (headings[index] && headings[index].getBoundingClientRect().top > readingEdge) break;
      position = index;
    }
    const next = links[position];
    if (next && next !== active) {
      if (active) active.removeAttribute("aria-current");
      next.setAttribute("aria-current", "location");
      active = next;
    }
  }
  function scheduleReadingUpdate() {
    if (!frame) frame = window.requestAnimationFrame(updateReadingPosition);
  }
  window.addEventListener("scroll", scheduleReadingUpdate, {passive: true});
  window.addEventListener("resize", scheduleReadingUpdate);
  window.addEventListener("pageshow", scheduleReadingUpdate);
  window.addEventListener("hashchange", scheduleReadingUpdate);
  updateReadingPosition();
}

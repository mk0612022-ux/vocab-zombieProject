// Dev-only (not shipped). (story series, round 12) Story Mode's own words on screen, every line of them, in the
// menus' languages and at the page's size: the characters' lines with their subtitles (G.StoryDialogue's box),
// the glasses' system lines (G.LexiLens, #lens-sys), the objectives (#story-obj) and the hints (#story-hint) --
// each shown as the game shows it, then measured:
//   off   the box leaves the screen (top, bottom or a side)
//   tall  the box takes more than its share of the screen's height (dialogue 42%, a system line 25%,
//         a hint 22%, an objective 18% -- a phone's 375 px)
//   clip  its text is cut (wider than its box)
//   sub   a line with no subtitle in that language (the menus not in English)
//   key   a string the language does not have (G.T fell back)
// The game must be in a Story Mode scene (the test starts one): the HUD's parts and the body's classes as in play.
//   const r = await G.StoryTextAudit.run({ langs: ["en", "th", "zh", "fr"] })
//   r.problems, r.stats[lang] = { lines, sys, obj, hints, dlgMax, sysMax, ... }
window.G = window.G || {};
G.StoryTextAudit = {
  // the chapter's text, from its data: every { who, line } (a dialogue line), every ["sys", ...], ["objective", ...],
  // ["hint", ...] in its scenes' beats and rules
  keys(chId) {
    const ch = G.STORY_CHAPTERS[chId || "ch1"], out = { lines: new Map(), sys: new Set(), obj: new Set(), hints: new Set() };
    const seen = new Set();
    const walk = (x) => {
      if (!x || typeof x !== "object" || seen.has(x)) return;
      seen.add(x);
      if (Array.isArray(x)) {
        const [a, b] = x;
        if (a === "sys" && b) out.sys.add(typeof b === "string" ? b : b.key);
        if (a === "objective" && typeof b === "string") out.obj.add(b);
        if (a === "hint" && b) out.hints.add(typeof b === "string" ? b : b.key);
        x.forEach(walk);
        return;
      }
      if (typeof x.line === "string" && /^story\./.test(x.line)) out.lines.set(x.line, x.who || "");
      Object.keys(x).forEach((k) => walk(x[k]));
    };
    walk(ch);
    (ch.scenes || []).forEach((s) => { if (typeof s.objective === "string") out.obj.add(s.objective); });
    // (the generic lines of the glasses and the hints the modules show by themselves)
    Object.keys(G.STRINGS.en).forEach((k) => {
      if (/^story\.(lens|assist)\.sys/.test(k) || k === "story.lens.correct") out.sys.add(k);
      if (/^story\.hint\.[A-Za-z0-9]+$/.test(k)) out.hints.add(k);
    });
    out.sys.delete(undefined); out.hints.delete(undefined);
    return out;
  },
  async run(opts) {
    opts = opts || {};
    const langs = opts.langs || [G.lang];
    const W = () => window.innerWidth, H = () => window.innerHeight;
    const lim = Object.assign({ dlg: 0.42, sys: 0.25, hint: 0.22, obj: 0.18 }, opts.lim || {});
    const prevLang = G.lang, problems = [], stats = {};
    const freeze = document.createElement("style");
    freeze.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; }";
    document.head.appendChild(freeze);
    const K = this.keys(opts.ch);
    const vars = (() => { try { return G.Story && G.Story.vars ? G.Story.vars() : {}; } catch (e) { return {}; } })();
    const rect = (el) => el.getBoundingClientRect();
    const where = (r) => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(",");
    const box = (kind, key, el, frac, lang, extra) => {
      if (!el || el.classList.contains("hidden") || !el.getClientRects().length) { problems.push({ lang, kind, key, why: "not shown" }); return 0; }
      const r = rect(el), h = r.height / H();
      if (r.top < -1 || r.bottom > H() + 1 || r.left < -1 || r.right > W() + 1) problems.push({ lang, kind, key, why: "off", r: where(r) });
      if (h > frac) problems.push({ lang, kind, key, why: "tall", frac: +h.toFixed(2), r: where(r) });
      el.querySelectorAll("*").forEach((c) => {
        if (c.children.length || !c.textContent.trim() || !c.getClientRects().length) return;
        if (c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).overflowX !== "visible") problems.push({ lang, kind, key, why: "clip", sw: c.scrollWidth, cw: c.clientWidth });
      });
      if (extra) extra(r);
      return h;
    };
    try {
      for (const lang of langs) {
        if (G.lang !== lang) await new Promise((res) => G.setUILang(lang, { done: res }));
        G._missingKeys = {};
        const st = stats[lang] = { lines: 0, sys: 0, obj: 0, hints: 0, dlgMax: 0, dlgMaxKey: "", sysMax: 0, sysMaxKey: "", objMax: 0, hintMax: 0, nosub: 0 };
        const D = G.StoryDialogue, L = G.LexiLens, SS = G.StoryScreen;
        // the characters' lines, with their subtitles (the fullest level)
        const lvl0 = G.save.settings.storySubs;
        G.save.settings.storySubs = "full";
        for (const [key, who] of K.lines) {
          D.clear();
          D.say([{ who: who || undefined, line: key, vars }]);
          const el = document.getElementById("story-dlg");
          const h = box("line", key, el, lim.dlg, lang);
          if (h > st.dlgMax) { st.dlgMax = +h.toFixed(3); st.dlgMaxKey = key; }
          if (lang !== "en" && !(G.STRINGS[lang] || {})[key]) { st.nosub++; problems.push({ lang, kind: "line", key, why: "sub" }); }
          st.lines++;
        }
        D.clear();
        G.save.settings.storySubs = lvl0;
        // the glasses' system lines (each at once, as a red one does)
        for (const key of K.sys) {
          L.sys(key, vars, { now: true, dur: 30 });
          const el = document.getElementById("lens-sys");
          const h = box("sys", key, el, lim.sys, lang);
          if (h > st.sysMax) { st.sysMax = +h.toFixed(3); st.sysMaxKey = key; }
          st.sys++;
          L.cut(key);
        }
        // the objectives (their own chip: shown while the glasses' word box is not)
        const lens0 = document.body.dataset.lens;
        document.body.dataset.lens = "";
        let obj = document.getElementById("story-obj");
        if (!obj) { obj = document.createElement("div"); obj.id = "story-obj"; obj.className = "story-obj hidden"; document.body.appendChild(obj); }
        const objText0 = obj.textContent, objHidden0 = obj.classList.contains("hidden");
        for (const key of K.obj) {
          obj.textContent = G.T(key, vars); obj.classList.remove("hidden");
          const h = box("obj", key, obj, lim.obj, lang);
          st.objMax = Math.max(st.objMax, +h.toFixed(3));
          st.obj++;
        }
        obj.textContent = objText0; obj.classList.toggle("hidden", objHidden0);
        if (lens0 == null) delete document.body.dataset.lens; else document.body.dataset.lens = lens0;
        // the hints, as this device has them (".touch" / ".pad" variants by themselves)
        for (const key of K.hints) {
          SS.setHint({ key, bind: "interact" });
          const h = box("hint", key, document.getElementById("story-hint"), lim.hint, lang);
          st.hintMax = Math.max(st.hintMax, +h.toFixed(3));
          st.hints++;
        }
        SS.setHint(null);
        Object.keys(G._missingKeys || {}).forEach((k) => problems.push({ lang, kind: "key", key: k, why: "key" }));
      }
    } finally {
      freeze.remove();
      if (G.lang !== prevLang) await new Promise((res) => G.setUILang(prevLang, { done: res }));
    }
    return { viewport: W() + "x" + H(), touch: document.body.classList.contains("touch-mode"), counts: { lines: K.lines.size, sys: K.sys.size, obj: K.obj.size, hints: K.hints.size }, stats, problems };
  },
};

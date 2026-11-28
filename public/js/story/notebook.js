// ===================================================================
// A chapter's notebook (story series, round 11)
// -------------------------------------------------------------------
// The design's collectibles page: the chapter's fourteen in their three kinds -- evidence, memories, golden words
// -- each one found shown (tap it to read its card again; a golden word with its meaning), each one not yet found a
// question mark and the scene it is in; then the rewards (the Exam Day skin, the LexiLens charm, the principal's
// whistle) and the six achievements, won or not. What was found counts over every play-through (the chapter's
// save: `collected`, `achievements`).
// Opened from the chapter's window (G.Story.open: "Notebook") and from its summary. A G.Modal window
// ("story-notebook", the world held when a run is under way): a click or a tap, keys (the arrows and Enter on an
// entry, Escape), a controller (js/gamepad.js: its window navigation, B back).
//   G.StoryNotebook.open(chId, onClose) / close() / info()
// ===================================================================
window.G = window.G || {};

G.StoryNotebook = (function () {
  const T = (k, v) => G.T(k, v);
  const esc = (s) => G.escapeHtml(String(s == null ? "" : s));
  let el = null, open0 = false, cur = null, after = null, readId = null;
  const KINDS = ["evidence", "memory", "golden"];

  function ensure() {
    if (el) return el;
    el = document.createElement("div");
    el.id = "story-notebook-box"; el.className = "story-notebook hidden";
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "snb-title");
    document.body.appendChild(el);
    el.addEventListener("click", (e) => {
      const it = e.target.closest("[data-item]");
      if (it && !it.disabled) { read(it.dataset.item); return; }
      if (e.target.closest(".snb-back")) { readId = null; render(); return; }
      if (e.target.closest(".snb-close")) close();
    });
    return el;
  }
  const chapter = () => (G.Story ? G.Story.chapter(cur) : null);
  const save = () => (G.save && G.save.story && G.save.story.ch && G.save.story.ch[cur]) || null;
  const has = (id) => { const d = save(); return !!(d && (d.collected || []).includes(id)); };
  const sceneName = (sid) => { const c = chapter(), i = c ? c.scenes.findIndex((s) => s.id === sid) : -1; return i < 0 ? "" : i === 0 ? T("story.nb.prologue") : T("story.nb.scene", { n: c.n, i }); };

  function entryHtml(x) {
    const got = has(x.id), name = T("story.item." + x.id);
    if (!got) return `<button type="button" class="snb-item locked" disabled aria-label="${esc(T("story.nb.notFound"))}"><span class="snb-icon">?</span><span class="snb-name">${esc(T("story.nb.notFound"))}</span><span class="snb-where">${esc(sceneName(x.where))}</span></button>`;
    const gold = x.golden ? `<span class="snb-gold" lang="en">${esc(x.golden)}</span>` : "";
    return `<button type="button" class="snb-item${x.golden ? " golden" : ""}" data-item="${esc(x.id)}"><span class="snb-icon">${x.icon}</span><span class="snb-name">${gold || esc(name)}</span><span class="snb-where">${esc(sceneName(x.where))}</span></button>`;
  }
  function render() {
    const c = chapter();
    if (!c || !el) return;
    const list = c.collectibles || [], main = list.filter((x) => !x.extra);
    const n = main.filter((x) => has(x.id)).length;
    if (readId) { renderRead(list.find((x) => x.id === readId)); return; }
    const sec = (k) => {
      const items = main.filter((x) => x.kind === k);
      return `<section class="snb-sec"><h3>${esc(T("story.nb.kind." + k, { n: items.filter((x) => has(x.id)).length, of: items.length }))}</h3><div class="snb-grid">${items.map(entryHtml).join("")}</div></section>`;
    };
    const rew = G.StoryAwards ? G.StoryAwards.rewards(cur) : [];
    const ach = G.StoryAwards ? G.StoryAwards.list(cur) : [];
    el.innerHTML = `<div class="snb-head"><div class="snb-kicker">${esc(T("story.chapterN", { n: c.n }))} · ${esc(T(c.title))}</div>`
      + `<h2 id="snb-title">${esc(T("story.nb.title"))}</h2><div class="snb-count">${esc(T("story.nb.count", { n, of: main.length }))}</div></div>`
      + `<div class="snb-body">${KINDS.map(sec).join("")}`
      + `<section class="snb-sec"><h3>${esc(T("story.nb.rewards"))}</h3><div class="snb-list">`
      + rew.map((r) => `<div class="snb-row${r.won ? " won" : ""}"><span class="snb-icon">${r.won ? r.icon : "🔒"}</span><div><b>${esc(T("story.reward." + r.id))}</b><span>${esc(T(r.won ? "story.reward." + r.id + ".got" : "story.reward." + r.id + ".how"))}</span></div></div>`).join("")
      + `</div></section>`
      + `<section class="snb-sec"><h3>${esc(T("story.nb.achievements", { n: ach.filter((a) => a.won).length, of: ach.length }))}</h3><div class="snb-list">`
      + ach.map((a) => `<div class="snb-row${a.won ? " won" : ""}"><span class="snb-icon">${a.won ? a.icon : "🔒"}</span><div><b>${esc(T("ach." + a.gid + ".name"))}</b><span>${esc(T("ach." + a.gid + ".desc"))}</span></div></div>`).join("")
      + `</div></section></div>`
      + `<div class="snb-foot"><button type="button" class="btn btn-primary snb-close" data-pad-back>${esc(T("story.nb.close"))}${G.Input.mode === "touch" ? "" : ' <span class="dlg-key">(Esc)</span>'}</button></div>`;
  }
  // an entry found: its card again -- what it says (a golden word: the word, its meaning)
  function renderRead(x) {
    if (!x) { readId = null; render(); return; }
    const D = G.StoryDialogue, v = G.Story.vars(), r = x.read || {};
    if (D && D.ensure) D.ensure();
    let gold = "";
    if (x.golden) {
      const e = G.WordBank ? (G.WordBank.byId(x.golden) || G.WordBank.lookup(x.golden)) : null, p = e ? G.WordBank.pairOf(e) : null;
      const c = chapter(), pr = c && c.practice ? c.practice[x.golden] : null;
      const mean = p ? p[1] : (G.StoryQuiz ? G.StoryQuiz.glossOf(pr) : "") || "";
      gold = `<div class="story-golden"><div class="sg-word" lang="en">${esc(x.golden)}</div>${mean ? `<div class="sg-mean">${esc(mean)}</div>` : ""}</div>`;
    }
    const lines = (r.lines || []).map((k) => { const text = D ? D.en(k, v) : T(k); return `<div class="story-card-line"><p class="scl-en">${D ? D.mark(text) : esc(text)}</p>${D ? D.subHtml(k, v, text, "scl-sub") : ""}</div>`; }).join("");
    el.innerHTML = `<div class="snb-head"><div class="snb-kicker">${esc(T("story.nb.title"))}</div><h2 id="snb-title">${x.icon} ${esc(T(r.title || "story.item." + x.id))}</h2></div>`
      + `<div class="snb-body snb-read">${gold}${lines}</div>`
      + `<div class="snb-foot"><button type="button" class="btn btn-primary snb-back" data-pad-back>${esc(T("story.nb.back"))}${G.Input.mode === "touch" ? "" : ' <span class="dlg-key">(Esc)</span>'}</button></div>`;
    if (G.Input.mode !== "touch") setTimeout(() => { const b = el.querySelector(".snb-back"); if (b && open0) b.focus({ preventScroll: true }); }, 0);
  }
  function read(id) {
    readId = id; render();
    if (G.Audio && G.Audio.sfx) G.Audio.sfx("click");
  }
  function keys(e) {
    if (!open0) return false;
    if (e.code === "Escape" || e.code === "Backspace") { if (readId) { readId = null; render(); focusFirst(); } else close(); return true; }
    if (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space") {
      const f = document.activeElement && el.contains(document.activeElement) ? document.activeElement : null;
      if (f && f.click) f.click(); else if (!readId) close();
      return true;
    }
    if (/^Arrow/.test(e.code)) {
      const list = Array.from(el.querySelectorAll("button:not(:disabled)"));
      if (!list.length) return true;
      const i = list.indexOf(document.activeElement), d = e.code === "ArrowUp" || e.code === "ArrowLeft" ? -1 : 1;
      list[(i + d + list.length) % list.length].focus({ preventScroll: false });
      return true;
    }
    return true;
  }
  function focusFirst() { if (G.Input.mode === "touch") return; setTimeout(() => { const b = el && el.querySelector(".snb-item:not(:disabled)") || el && el.querySelector(".snb-close"); if (b && open0) b.focus({ preventScroll: true }); }, 0); }
  function open(chId, onClose) {
    if (!G.Story || !G.Story.chapter(chId)) return false;
    cur = chId; after = typeof onClose === "function" ? onClose : null; readId = null;
    ensure();
    render();
    if (!open0) { G.Modal.open("story-notebook", { pause: !!(G.Game && G.Game.state === "GAMEPLAY"), keys }); open0 = true; }
    el.classList.remove("hidden");
    focusFirst();
    if (G.Bus) G.Bus.emit("story:notebook", { ch: chId });
    return true;
  }
  function close() {
    if (el) el.classList.add("hidden");
    if (open0) { open0 = false; G.Modal.close("story-notebook"); }
    const f = after; after = null;
    if (f) f();
  }
  function info() { return { open: open0, ch: cur, reading: readId }; }

  return { open, close, info, get open0() { return open0; } };
})();

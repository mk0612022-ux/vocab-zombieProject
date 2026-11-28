// ===================================================================
// The two difficulty axes (story series, round 11; decision D7: Story Mode's own)
// -------------------------------------------------------------------
// Picked apart -- someone who shoots well but is new to the words takes Hard + Beginner, and the other way
// round -- in the chapter's window (G.Story.open) and on the Gameplay page of Settings; kept in the settings
// (storyCombat, storyLang), so a chapter played again, or another one, keeps them. The numbers are
// G.CONFIG.story.difficulty.
//   combat     story | normal | hard: the damage the player takes, the zombies a scene sends (a group's size: at
//              least one, never more standing than its `max`), the rounds found and given
//   language   beginner | ielts55 | ielts7: the clue each word on the field is asked with, by its box (its meaning ->
//              an English definition -> a sentence with a gap), when a look-alike comes among the answers
//              (js/distract.js), the final test's kinds of question (js/story/summary.js), and the subtitles set
//              when it is picked (they can be changed apart after: Settings > Language)
//   G.StoryDiff.combat() / lang()          the settings, made valid
//   G.StoryDiff.dmgK() / countK() / ammoK()   the combat axis's numbers
//   G.StoryDiff.count(n) / ammo(n)         a group's size and some rounds, made so (a group never empty)
//   G.StoryDiff.rules()                    a chapter run's learning rules (the shape of js/learnmodes.js run())
//   G.StoryDiff.lookFrom()                 the box a look-alike comes from in a chapter run (null outside one)
//   G.StoryDiff.testTypes()                the final test's kinds, or null (by the word's box)
//   G.StoryDiff.set(axis, value)           from the chapter's window or Settings
//   G.StoryDiff.html()                     the chapter window's two rows; the buttons work by themselves
// ===================================================================
window.G = window.G || {};

G.StoryDiff = (function () {
  const T = (k, v) => G.T(k, v);
  const esc = (s) => G.escapeHtml(String(s == null ? "" : s));
  const C = () => (G.CONFIG.story && G.CONFIG.story.difficulty) || { combat: {}, lang: {} };
  const COMBAT = ["story", "normal", "hard"], LANG = ["beginner", "ielts55", "ielts7"];
  const set0 = () => (G.save && G.save.settings) || {};

  function combat() { const v = set0().storyCombat; return COMBAT.includes(v) ? v : "normal"; }
  function lang() { const v = set0().storyLang; return LANG.includes(v) ? v : "ielts55"; }
  const cOf = () => C().combat[combat()] || { dmg: 1, count: 1, ammo: 1 };
  const lOf = () => C().lang[lang()] || {};
  // (a chapter under way: the numbers count only there)
  const inRun = () => !!(G.Story && G.Story.run && G.Game && G.Game.mode === "story");

  function dmgK() { const k = Number(cOf().dmg); return Number.isFinite(k) && k > 0 ? k : 1; }
  function countK() { const k = Number(cOf().count); return Number.isFinite(k) && k > 0 ? k : 1; }
  function ammoK() { const k = Number(cOf().ammo); return Number.isFinite(k) && k > 0 ? k : 1; }
  function count(n) { n = Math.max(0, n | 0); return n <= 0 ? n : Math.max(1, Math.round(n * countK())); }
  // the zombies standing at once that the extra ones never take a scene past (a group's own count always comes)
  function cap() { const k = Number(C().aliveCap); return Number.isFinite(k) && k > 0 ? k : 14; }
  function ammo(n) { n = Math.max(0, +n || 0); return n <= 0 ? 0 : Math.max(1, Math.round(n * ammoK())); }

  // ---------------- the language axis ----------------
  // the clue a word is asked with: one of its box's list that its data allows (a player's own word, or the chapter's
  // practice words, have no definition: their meaning), the same all day for that word -- as Adaptive does
  function pick(pair) {
    const byBox = lOf().byBox || [["thai"]];
    const b = Math.min(6, Math.max(0, G.SRS ? G.SRS.box(pair) : 0));
    const list = (byBox[b] || ["thai"]).filter((c) => (!G.Learn.CLUES[c] || G.Learn.CLUES[c].available) && G.Learn.usable(pair, c));
    if (!list.length) return { clue: "thai", answer: "shoot" };
    const k = String(G.wordKey(pair)) + ":" + (G.Clock ? G.Clock.today() : 0);
    let h = 0;
    for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
    return { clue: list[h % list.length], answer: "shoot" };
  }
  function rules() {
    return {
      id: "story-" + lang(), adaptive: false, story: true,
      pick, clueFor(pair) { return pick(pair).clue; }, answerFor() { return "shoot"; },
      spells: false, shoots: true, clue: null,
    };
  }
  function lookFrom() {
    if (!inRun()) return null;
    const k = Number(lOf().lookFrom);
    return Number.isFinite(k) ? k : null;
  }
  function testTypes() { const t = lOf().test; return Array.isArray(t) && t.length ? t.slice() : null; }

  // ---------------- picking ----------------
  function set(axis, value) {
    const s = set0();
    if (axis === "combat" && COMBAT.includes(value)) s.storyCombat = value;
    else if (axis === "lang" && LANG.includes(value)) {
      s.storyLang = value;
      // (the subtitles the level goes with -- full, its words only, none -- set with it; Settings > Language changes them apart)
      const subs = lOf().subs;
      if (subs) { if (G.StoryDialogue && G.StoryDialogue.setLevel) G.StoryDialogue.setLevel(subs); else s.storySubs = subs; }
      // (a chapter under way: its next words asked the new way)
      if (inRun() && G.Game) G.Game.learn = rules();
    } else return false;
    if (G.persist) G.persist();
    if (G.Bus) G.Bus.emit("story:difficulty", { combat: combat(), lang: lang() });
    return true;
  }
  const desc = (axis, v) => T("story.diff." + axis + "Desc." + v);
  function row(axis, list, cur) {
    return `<div class="sdiff-row"><div class="sdiff-name" id="sdiff-${axis}-name">${esc(T("story.diff." + axis))}</div>`
      + `<div class="sdiff-seg" role="radiogroup" aria-labelledby="sdiff-${axis}-name">`
      + list.map((v) => `<button type="button" class="sdiff-btn${v === cur ? " on" : ""}" role="radio" aria-checked="${v === cur}" data-sdiff="${axis}" data-v="${v}">${esc(T("story.diff." + axis + "." + v))}</button>`).join("")
      + `</div><div class="sdiff-desc" data-sdiff-desc="${axis}">${esc(desc(axis, cur))}</div></div>`;
  }
  function html() {
    return `<div class="sdiff"><div class="sdiff-title">${esc(T("story.diff.title"))}</div>${row("combat", COMBAT, combat())}${row("lang", LANG, lang())}</div>`;
  }
  // (the buttons of html(), wherever it is shown: a click, a tap, Enter on one in focus)
  document.addEventListener("click", (e) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-sdiff]") : null;
    if (!b) return;
    const axis = b.dataset.sdiff, v = b.dataset.v;
    if (!set(axis, v)) return;
    const box = b.closest(".sdiff") || document;
    box.querySelectorAll(`[data-sdiff="${axis}"]`).forEach((x) => { const on = x.dataset.v === v; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
    const d = box.querySelector(`[data-sdiff-desc="${axis}"]`);
    if (d) d.textContent = desc(axis, v);
    if (G.Audio && G.Audio.sfx) G.Audio.sfx("click");
  });

  // (Enter or Space on one in focus is that button's: never the window's main button -- G.Dialog's Enter takes the
  // window's main button unless a button of its own row is focused; this runs before the game's keys, on window)
  document.addEventListener("keydown", (e) => {
    const b = document.activeElement;
    if (!b || !b.dataset || !b.dataset.sdiff || (e.code !== "Enter" && e.code !== "NumpadEnter" && e.code !== "Space")) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) b.click();
  });

  return { combat, lang, dmgK, countK, ammoK, count, cap, ammo, rules, pick, lookFrom, testTypes, set, html, COMBAT, LANG };
})();

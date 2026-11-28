// ===================================================================
// LEXA Assist (story series, round 11; decision D6)
// -------------------------------------------------------------------
// The design: the glasses offer a hint button that takes one wrong answer away; it can be used as often as
// wanted, but a word answered with it counts as "hard" -- here, the game's own rule for a helped answer: its
// memory box does not move (js/srs.js, assisted) -- and the chapter's achievement No Shortcuts is lost for the
// play-through. A press takes away ONE wrong answer, never the last `keep` of them (it is never the answer).
//   where     the question under way, the window on top first: the final test (G.Quiz), a question in the lines
//             (js/story/dialogue.js), the PA's gaps (pa.js), a cabinet's labels (pick.js), the principal's plates
//             (principal.js), the answers in the air (aimquiz.js) -- then the zombies on the field: one carrying a
//             wrong word is crossed out (grey, "✗" -- the Fifty-Fifty ability's look) until the word asked changes
//   the key   H (Settings: keybinds, Story Mode), the button that shows by the word box while there is something to
//             take away (a click, a tap: #story-assist), a controller's D-pad right (in a window: Y)
//   counted   the play-through's presses (the chapter's save: curAssist -- No Shortcuts wants none -- and assists)
// A module that asks something answers assistable(game) (a press would do something) and assist(game) (did it).
//   G.StoryAssist.can() / use()    the button's state; a press
//   G.StoryAssist.onKey(e)         js/game.js G.onKeyDown, before any window's own keys
//   G.StoryAssist.update(game, dt) / reset() / info()
// Numbers: G.CONFIG.story.assist.
// ===================================================================
window.G = window.G || {};

G.StoryAssist = (function () {
  const T = (k, v) => G.T(k, v);
  const C = () => (G.CONFIG.story && G.CONFIG.story.assist) || {};
  const keep = () => Math.max(1, C().keep | 0 || 1);
  let btn = null, marked = [], markKey = null, used = 0, told = false, last = null;

  const run = () => (G.Story ? G.Story.run : null);
  // (the final test comes after the chapter's end: its run is over, its window is G.Quiz's with the chapter's log)
  const testing = () => !!(G.Quiz && G.Quiz.active && G.Quiz.log && G.Quiz.log.story && G.Quiz.stage === "question");
  const game = () => G.Game;
  const playing = (g) => !!(g && g.mode === "story" && g.state === "GAMEPLAY" && !g.paused && run() && !run().over);

  // ---------------- the final test (js/quiz.js) ----------------
  function testWrong() {
    const Q = G.Quiz, q = Q.qs && Q.qs[Q.i];
    if (!q || q.spell || !Array.isArray(q.choices)) return [];
    return q.choices.map((_, k) => k).filter((k) => k !== q.answer && !(q.out && q.out.includes(k)));
  }
  function testAssist() {
    const wrong = testWrong();
    if (wrong.length <= keep()) return false;
    const Q = G.Quiz, q = Q.qs[Q.i], k = wrong[Math.floor(Math.random() * wrong.length)];
    q.out = (q.out || []).concat(k);
    q.hints = (q.hints || 0) + 1;                          // (a hint: the answer moves no box -- js/quiz.js)
    const b = document.querySelector(`#quiz-choices [data-k="${k}"]`);
    if (b) {
      const had = document.activeElement === b;
      b.disabled = true; b.classList.add("q-out"); b.setAttribute("aria-disabled", "true");
      if (had) { const o = document.querySelector("#quiz-choices [data-k]:not(:disabled)"); if (o) o.focus({ preventScroll: true }); }
    }
    return true;
  }

  // ---------------- the field: a zombie carrying a wrong word, crossed out ----------------
  function fieldWrong(g) {
    const tp = g && g.targetPair, tw = tp && tp[0];
    if (!tw) return [];
    const me = g.yawObject.position;
    return g.zombies.filter((z) => z.alive && z.word && z.word !== tw && !z.ruledOut && !z.noTarget && !z.principal && !z.storyBoss && !z.emerge
      && Math.hypot(z.mesh.position.x - me.x, z.mesh.position.z - me.z) < 40);
  }
  function fieldAssist(g) {
    const wrong = fieldWrong(g);
    if (wrong.length <= keep() - 1 || wrong.length < 1) return false;
    // (never the last wrong one standing: there must still be a choice to make)
    const others = g.zombies.filter((z) => z.alive && z.word && z.word !== g.targetPair[0] && !z.ruledOut && !z.noTarget).length;
    if (others <= keep()) return false;
    const key = G.wordKey(g.targetPair), me = g.yawObject.position;
    // a look-alike first -- the one most like to be taken for it -- else the nearest
    const look = wrong.filter((z) => z.lookAlikeFor === key || z.decoy);
    const pickFrom = look.length ? look : wrong;
    pickFrom.sort((a, b) => Math.hypot(a.mesh.position.x - me.x, a.mesh.position.z - me.z) - Math.hypot(b.mesh.position.x - me.x, b.mesh.position.z - me.z));
    const z = pickFrom[0];
    z.ruledOut = true; z._lexaOut = true; z.setTarget(false);
    marked.push(z); markKey = key;
    if (g._attempt && g._attempt.key === key) g._attempt.assisted = true;   // (the shot that answers it moves no box: js/game.js learnRight)
    return true;
  }
  function clearMarks() {
    marked.forEach((z) => { if (z._lexaOut) { z._lexaOut = false; z.ruledOut = false; if (z.alive && z.setTarget) z.setTarget(!!z.isTarget); } });
    marked = []; markKey = null;
  }

  // ---------------- what a press would do ----------------
  // the modules that ask, the window on top first ([name, the module])
  const MODS = () => [G.StoryDialogue, G.StoryPA, G.StoryPick, G.StoryPrincipal, G.StoryQuiz, G.StoryBoss].filter((m) => m && m.assistable && m.assist);
  function where(g) {
    if (testing()) return testWrong().length > keep() ? "test" : null;
    if (!g || g.mode !== "story" || !run() || run().over) return null;
    if (g.state !== "GAMEPLAY") return null;                // (the pause screen over a question: nothing to take away)
    for (const m of MODS()) if (m.assistable(g)) return m;
    if (!playing(g) || (G.Modal && G.Modal.isOpen())) return null;
    if (G.StoryLock && G.StoryLock.holds && G.StoryLock.holds()) return null;
    const others = g.targetPair ? g.zombies.filter((z) => z.alive && z.word && z.word !== g.targetPair[0] && !z.ruledOut && !z.noTarget).length : 0;
    return fieldWrong(g).length >= 1 && others > keep() ? "field" : null;
  }
  function can() { return !!where(game()); }
  function use() {
    const g = game(), w = where(g);
    if (!w) return false;
    const done = w === "test" ? testAssist() : w === "field" ? fieldAssist(g) : !!w.assist(g);
    if (!done) return false;
    used++;
    last = { where: typeof w === "string" ? w : (w === G.StoryDialogue ? "dialogue" : w === G.StoryPA ? "pa" : w === G.StoryPick ? "pick" : w === G.StoryPrincipal ? "plates" : w === G.StoryQuiz ? "quiz" : "boss"), at: Date.now() };
    const r = run(), d = r && G.Story ? G.Story.data(r.id) : null;
    if (d) { d.curAssist = (d.curAssist || 0) + 1; d.assists = (d.assists || 0) + 1; if (G.persist) G.persist(); }
    if (r) r.flags.add("assist");
    if (G.Audio && G.Audio.sfx) G.Audio.sfx("click");
    // the glasses say what it costs, the first time in a run; a word after that
    if (G.LexiLens && G.LexiLens.sys && !testing()) G.LexiLens.sys(told ? "story.assist.sysShort" : "story.assist.sys", {}, { dur: C().sysSec || 3.4, now: true });
    told = true;
    if (G.Bus) G.Bus.emit("story:assist", { where: last.where, n: d ? d.curAssist : used });
    refresh(true);
    return true;
  }

  // ---------------- the button, the key ----------------
  function ensure() {
    if (btn) return btn;
    btn = document.createElement("button");
    btn.type = "button"; btn.id = "story-assist"; btn.className = "story-assist hidden";
    btn.addEventListener("click", (e) => { e.preventDefault(); use(); });
    // (a touch screen: the button is under the finger, not a shot)
    btn.addEventListener("touchstart", (e) => { e.stopPropagation(); }, { passive: true });
    document.body.appendChild(btn);
    return btn;
  }
  function label() {
    const kb = G.save && G.save.settings.keybinds, k = kb && kb.assist ? G.keyLabel(kb.assist) : "";
    const touch = G.Input && G.Input.mode === "touch", pad = G.Input && G.Input.padActive;
    const hint = pad ? (testing() || (G.Modal && G.Modal.isOpen()) ? "Y" : "→") : touch ? "" : k;
    return `<span class="sa-icon" aria-hidden="true">💡</span><span class="sa-name">${G.escapeHtml(T("story.assist.btn"))}</span>` + (hint ? `<span class="sa-key">${G.escapeHtml(hint)}</span>` : "");
  }
  let shown = false, lastLabel = "";
  function refresh(force) {
    const on = can();
    if (!btn && !on) return;
    ensure();
    if (on !== shown || force) { shown = on; btn.classList.toggle("hidden", !on); btn.setAttribute("aria-hidden", String(!on)); }
    if (on) {
      const l = label();
      if (l !== lastLabel) { btn.innerHTML = l; lastLabel = l; btn.title = T("story.assist.title"); btn.setAttribute("aria-label", T("story.assist.title")); }
      btn.classList.toggle("in-test", testing());
    }
  }
  function onKey(e) {
    const kb = G.save && G.save.settings.keybinds;
    if (!kb || !kb.assist || e.code !== kb.assist || e.repeat) return false;
    if (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return false;
    if (G.StoryLock && G.StoryLock.holds && G.StoryLock.holds()) return false;
    // (a chapter being played, or its final test: never the pause screen, Settings -- a key being bound there -- or the menus)
    if (!testing() && !(G.Game && G.Game.state === "GAMEPLAY" && G.Game.mode === "story" && run() && !run().over)) return false;
    if (!can()) return false;
    use();
    return true;
  }
  function update(g, dt) {
    // (the word asked changed: the crossed-out zombie is just a zombie again -- its word may be the next one asked)
    if (markKey && (!g.targetPair || G.wordKey(g.targetPair) !== markKey)) clearMarks();
    refresh(false);
  }
  // (called by js/story/summary.js while the final test is open: the run is over, update() no longer runs)
  function tick() { refresh(false); }
  function reset() {
    clearMarks(); used = 0; told = false; last = null;
    if (btn) { btn.classList.add("hidden"); shown = false; }
  }
  function info() { return { used, shown, can: can(), marked: marked.length, last }; }

  return { can, use, onKey, update, tick, reset, info, refresh, clearMarks };
})();

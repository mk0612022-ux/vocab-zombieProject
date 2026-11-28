// ===================================================================
// The end-of-wave quiz (new series, round 1, A)
// -------------------------------------------------------------------
// After every wave, boss waves included, six questions on the words that
// wave brought -- the words on every zombie that came in it, a boss's
// minions too, and nothing else. Four right (two mistakes at most) and the
// shop opens; three mistakes and there is no shop: the next wave starts.
//
//   the words    G.Game.waveWords, noted as each zombie spawns; the spawner
//                gives every wave at least six different ones. With more than
//                six, the ones the player shot wrong this wave go first.
//   a question   four choices; Thai meaning -> English word and English word
//                -> Thai meaning in turn; the wrong choices are other words of
//                the level, never one meaning the same (vocabulary series
//                round 2: look-alikes for a word being learnt, clearly
//                different words for a new one -- js/distract.js). Fifteen seconds; out
//                of time is a mistake. The answer shows at once -- the right
//                one lit green, a wrong pick red -- and (overhaul, round 7)
//                explained (js/explain.js): a wrong one until Continue, a
//                right one going on by itself after Settings > Auto-continue.
//   the window   a G.Modal window that pauses everything; "Correct: X/6" and
//                "Mistakes: X/2" all the while; at the end, passed or not and
//                the review: the words missed explained in full, then the
//                ones got right. Keys 1-4 (weapon keys do nothing while it
//                is open), a tap or a click, or a controller's D-pad and A.
// Every answer goes into the long-term word statistics and the word's memory
// box (G.Learning.answerWord), so a word missed here comes up more often, and onto the run's list of
// words to review. The numbers are G.CONFIG.quiz (js/config.js).
// (expansion, round 6) The Word Forge's test is this window too: open(game,
// done, opts) with its own questions and rules -- opts: { qs, kicker,
// seconds, maxMistakes, noHint (no hints on a written answer), verdict:
// { passed, failed, passedSub, failedSub, vars }, summary (a line under the
// verdict), reviewTitle, log (kept by the caller, not in G.Quiz.history) }.
// ===================================================================
(function () {
  const T = (k, v) => G.T(k, v);
  const esc = (s) => G.escapeHtml(String(s));
  const C = () => G.CONFIG.quiz;
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

  G.Quiz = {
    active: false,

    // ---- the words of a wave ----
    resetWave(game) { game.waveWords = []; game.waveMissed = new Set(); },
    noteWord(game, pair) {
      if (!game.waveWords) this.resetWave(game);
      if (!game.waveWords.some((p) => same(p[0], pair[0]))) game.waveWords.push([pair[0], pair[1]]);
    },
    noteMissed(game, word) { if (word && game.waveMissed) game.waveMissed.add(word.toLowerCase()); },
    usedThisWave(game, word) { return !!game.waveWords && game.waveWords.some((p) => same(p[0], word)); },

    // ---- the questions ----
    // six of the wave's words (the missed ones first); (vocabulary series,
    // round 3, H5) each asked one of the eight kinds, chosen by its box --
    // js/questions.js
    build(game) {
      const words = (game.waveWords || []).slice();
      const missed = G.shuffle(words.filter((p) => game.waveMissed && game.waveMissed.has(p[0].toLowerCase())));
      const rest = G.shuffle(words.filter((p) => !(game.waveMissed && game.waveMissed.has(p[0].toLowerCase()))));
      const chosen = missed.concat(rest).slice(0, C().questions);
      const pool = (game.wordPool && game.wordPool.length ? game.wordPool : G.getAllBuiltinWords());
      let prev = null;
      G.Questions._fi = 0;
      return chosen.map((w) => {
        // (the wave's words are kept as [english, thai]: the bank's own pair, with its id)
        const pair = pool.find((p) => G.wordKey(p) === G.wordKey(w)) || w;
        const type = G.Questions.pickType(pair, prev);
        prev = type;
        return G.Questions.build(pair, type, pool);
      });
    },

    // ---- the window ----
    // done(passed) once the player has seen the result and pressed Continue
    open(game, done, opts) {
      opts = opts || {};
      const qs = opts.qs || this.build(game);
      if (!qs.length) { done(true); return; }
      this.game = game; this.done = done; this.opts = opts;
      this.maxMistakes = opts.maxMistakes != null ? opts.maxMistakes : C().maxMistakes;
      this.qs = qs; this.i = -1; this.correct = 0; this.mistakes = 0; this.missed = [];
      this.stage = "question"; this.t = 0; this.active = true;
      if (opts.log) this.log = opts.log;
      else {
        this.log = { wave: game.wave, words: (game.waveWords || []).map((p) => p[0]), asked: qs.map((q) => q.pair[0]), types: qs.map((q) => q.type), missedFirst: Array.from(game.waveMissed || []) };
        (G.Quiz.history = G.Quiz.history || []).push(this.log);
        if (G.Quiz.history.length > 30) G.Quiz.history.shift();
      }
      G.Modal.open("quiz", { pause: true, keys: (e) => this.key(e) });
      const el = (id) => document.getElementById(id);
      el("quiz-kicker").textContent = opts.kicker || T("quiz.kicker", { n: game.wave });
      document.getElementById("screen-quiz").classList.toggle("quiz-forge", !!opts.qs);
    // (story series, round 10: a test with nothing to lose -- a chapter's final test: no mistakes counter)
    document.getElementById("screen-quiz").classList.toggle("quiz-nofail", !!opts.noFail);
      el("quiz-q").classList.remove("hidden");
      el("quiz-result").classList.add("hidden");
      G.UI.showScreen("screen-quiz");
      this.next();
    },
    next() {
      if (this.xv) { this.xv.closed = true; this.xv = null; }
      this.i++;
      if (this.i >= this.qs.length) { this.finish(); return; }
      this.stage = "question"; this.t = 0;
      const q = this.qs[this.i], el = (id) => document.getElementById(id);
      // (Extra Time adds to every word question; some kinds take longer)
      this.limit = G.Questions.seconds(q.type, this.opts.seconds || C().seconds) + (G.Perks.val("extra_time") || 0);
      el("quiz-progress").textContent = T("quiz.progress", { i: this.i + 1, n: this.qs.length });
      el("quiz-q").dataset.type = q.type;
      this.view = G.QuestionView.fill({ ask: el("quiz-ask"), prompt: el("quiz-prompt"), choices: el("quiz-choices") }, q, this.handlers());
      el("quiz-feedback").innerHTML = "";
      el("quiz-feedback").className = "quiz-feedback";
      el("quiz-hint").textContent = T(q.spell ? (this.opts.noHint ? "forge.hintNoHelp" : "quiz.hintSpell") : "quiz.hint");
      this.counters();
      this.timerBar();
      if (q.speak) this.say();
      if (G.Input.mode !== "touch" && !q.spell) setTimeout(() => { const b = el("quiz-choices").querySelector(".quiz-choice"); if (b && this.active && this.stage === "question") b.focus({ preventScroll: true }); }, 0);
    },
    handlers() {
      return {
        pick: (k) => this.answer(k),
        spell: (text) => this.answer(text),
        hint: () => { const q = this.qs[this.i]; q.hints = (q.hints || 0) + 1; },
        speak: () => this.say(true),
        noHint: !!this.opts.noHint,
      };
    },
    // the spoken word of a Listening question -- Play Once: the first time only
    say(again) {
      const q = this.qs[this.i];
      if (!q || !q.speak) return;
      if (again && q.played && G.save.settings.playOnce) { G.UI.flashAbilityNote && G.UI.flashAbilityNote(T("hud.playedOnce")); return; }
      q.played = (q.played || 0) + 1;
      G.Audio.speak(q.speak);
    },
    // (tests and the playtest bot) the question answered right or wrong, whatever its kind
    answerAs(right) {
      const q = this.qs && this.qs[this.i];
      if (!q || this.stage !== "question") return;
      // (a gap's written form is the one to type, not the headword -- the Word Forge asks those)
      if (q.spell) this.answer(right ? G.Questions.spellTarget(q)[0] : "qqqqq");
      else this.answer(right ? q.answer : (q.answer + 1) % q.choices.length);
    },
    counters() {
      const el = (id) => document.getElementById(id);
      el("quiz-correct").textContent = T("quiz.correct", { x: this.correct, n: this.qs.length });
      el("quiz-mistakes").textContent = T("quiz.mistakes", { x: this.mistakes, n: this.maxMistakes });
      el("quiz-mistakes").classList.toggle("over", this.mistakes > this.maxMistakes);
    },
    timerBar() {
      const f = document.getElementById("quiz-timer-fill");
      if (!f) return;
      const left = Math.max(0, 1 - this.t / this.limit);
      f.style.transform = "scaleX(" + left.toFixed(3) + ")";
      f.classList.toggle("warn", this.limit - this.t <= 5);
    },
    // k: the choice picked, the word spelt, or -1 (out of time)
    answer(k) {
      if (!this.active || this.stage !== "question") return;
      const q = this.qs[this.i], game = this.game;
      if (q.spell && typeof k === "string" && !G.Spell.norm(k)) return;
      if (typeof k === "number" && q.out && q.out.includes(k)) return;          // (story round 11: a choice LEXA Assist took away -- its number key too)
      const right = k !== -1 && G.Questions.isRight(q, k);
      this.stage = "feedback"; this.t = 0;
      if (right) this.correct++;
      else { this.mistakes++; this.missed.push(q.pair); game.trackWrongWord(q.pair[0], q.pair[1]); }
      // its box -- 3-6 and spelling are recall answers, a hint moves nothing --
      // and a wrong word picked or typed is a pair the player confuses (E2)
      G.Learning.answerWord(q.pair, right, { recall: q.recall, assisted: (q.hints || 0) > 0, picked: right ? null : G.Questions.picked(q, k), typed: q.spell && !right && typeof k === "string" ? G.Spell.norm(k) : null, inView: G.Questions.inView(q), skills: q.skills, form: q.answerText || null });
      q.picked = k; q.right = right;
      if (q.spell) {
        if (!right && this.view.pad) this.view.pad.showFeedback(typeof k === "string" ? k : "", G.Questions.rightText(q), typeof k === "string" ? G.Spell.tipFor(k, q.pair) : "");
      } else {
        const btns = document.querySelectorAll("#quiz-choices .quiz-choice");
        btns.forEach((b, i) => { b.disabled = true; b.classList.toggle("is-right", i === q.answer); b.classList.toggle("is-wrong", i === k && !right); });
      }
      const fb = document.getElementById("quiz-feedback");
      const ans = G.Questions.rightText(q);
      // (round 3) right without its accents (French, Strict accents off): the word as written
      const fix = right && q.spell && typeof k === "string" ? G.Spell.accentFix(k, G.Questions.spellTarget(q)) : "";
      const head = right ? (fix ? T("quiz.right") + " " + T("spell.accentNote") + " " + fix : T("quiz.right")) : T(k === -1 ? "quiz.timeUp" : "quiz.wrong", { a: ans });
      // (overhaul, round 7) the answer explained, right or wrong (js/explain.js):
      // a wrong one stays until Continue -- the clock waits -- a right one goes
      // on by itself after Settings > Auto-continue
      q.ex = G.Explain.forQuestion(q, k, right, true);
      fb.innerHTML = `<div class="qf-line">${esc(head)}</div><div class="qf-xp"></div>`;
      fb.className = "quiz-feedback " + (right ? "ok" : "bad");
      this.xv = G.ExplainView.show(fb.querySelector(".qf-xp"), q.ex, { onContinue: () => { if (this.stage === "feedback") this.next(); }, label: T("quiz.next"), auto: right ? G.ExplainView.autoSeconds() : 0 });
      G.Audio.sfx(right ? "correct" : "wrong");
      if ((G.save.settings.speechMode || "after") !== "off" || q.speak) G.Audio.speak(q.answerText || q.pair[0]);
      this.counters();
    },
    finish() {
      this.stage = "result";
      const passed = this.mistakes <= this.maxMistakes;
      this.passed = passed;
      this.log.correct = this.correct; this.log.mistakes = this.mistakes; this.log.passed = passed;
      const el = (id) => document.getElementById(id);
      el("quiz-q").classList.add("hidden");
      el("quiz-result").classList.remove("hidden");
      el("quiz-result").classList.toggle("fail", !passed);
      // (expansion, round 6: the Word Forge's own words for it, and its summary)
      const V = this.opts.verdict, vars = Object.assign({ x: this.correct, n: this.qs.length }, (V && V.vars) || {});
      el("quiz-verdict").textContent = T(V ? (passed ? V.passed : V.failed) : passed ? "quiz.passed" : "quiz.failed", vars);
      el("quiz-verdict-sub").textContent = T(V ? (passed ? V.passedSub : V.failedSub) : passed ? "quiz.passedSub" : "quiz.failedSub", vars)
        + (this.opts.summary ? "\n" + this.opts.summary(this) : "");
      // (overhaul, round 7) the review, the game still paused: the words missed
      // first, each explained in full; then the ones got right, short, each
      // with More
      this.review(el("quiz-missed"), this.qs, this.opts.reviewTitle);
      G.Audio.sfx(passed ? "unlock" : "wrong");
      this.counters();
      if (G.Input.mode !== "touch") setTimeout(() => { const b = el("btn-quiz-continue"); if (b && this.active) b.focus({ preventScroll: true }); }, 0);
    },
    // the questions answered, explained (q.ex): into `box`
    review(box, qs, title) {
      const done = qs.filter((q) => q.ex);
      const wrong = done.filter((q) => !q.ex.right), right = done.filter((q) => q.ex.right);
      box.innerHTML = (wrong.length
        ? `<div class="qm-title">${esc(T(title || "quiz.review"))}</div>` + wrong.map((q) => `<div class="qm-row qm-xp">${G.Explain.html(q.ex, true)}</div>`).join("")
        : `<div class="qm-none">${esc(T("quiz.noneMissed"))}</div>`)
        + (right.length ? `<div class="qm-title qm-title-ok">${esc(T("quiz.reviewRight"))}</div>` + right.map((q, i) => `<div class="qm-right"><div class="qm-xp">${G.Explain.html(q.ex, false)}</div>${G.Explain.hasMore(q.ex) ? `<button class="btn qm-more" type="button" data-r="${i}" aria-expanded="false">${esc(T("explain.more"))}</button>` : ""}</div>`).join("") : "");
      G.VocabCard.bind(box);
      box.querySelectorAll(".qm-more").forEach((b) => {
        b.onclick = () => {
          const open = b.getAttribute("aria-expanded") !== "true", row = b.parentNode.querySelector(".qm-xp");
          row.innerHTML = G.Explain.html(right[+b.dataset.r].ex, open);
          G.VocabCard.bind(row);
          b.setAttribute("aria-expanded", open);
          b.textContent = T(open ? "explain.less" : "explain.more");
        };
      });
      box.scrollTop = 0;
    },
    close() {
      if (!this.active || this.stage !== "result") return;
      this.active = false;
      const done = this.done, passed = this.passed;
      this.done = null;
      G.UI.showScreen(null);
      // (the callback opens the shop first, so the mouse is not re-locked in between)
      try { if (done) done(passed); } finally { G.Modal.close("quiz"); }
    },

    // the quiz's own clock (the rest of the game is paused)
    update(dt) {
      if (!this.active) return;
      // (a phone turned upright: the "Rotate your device" card is over the
      // question, so its clock waits -- js/pwa.js)
      if (G.Modal.isOpen("rotate")) return;
      this.t += dt;
      if (this.stage === "question") {
        this.timerBar();
        if (this.t >= this.limit) this.answer(-1);
      } else if (this.stage === "feedback") G.ExplainView.tick(this.xv, dt);
    },
    key(e) {
      if (this.stage === "question") { G.QuestionView.key(e, this.qs[this.i], this.view && this.view.pad, this.handlers()); return true; }
      // (the explanation: Enter / Space go on, M for More; 1-4 do nothing)
      if (this.stage === "feedback") { G.ExplainView.key(this.xv, e); return true; }
      if (this.stage === "result" && (e.code === "Enter" || e.code === "Space" || e.code === "KeyE")) this.close();
      return true;
    },
    // leaving the run with it open
    reset() { this.active = false; this.done = null; },
  };

  if (!G.UI.ALL_SCREENS.includes("screen-quiz")) G.UI.ALL_SCREENS.push("screen-quiz");
  window.addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("btn-quiz-continue");
    if (b) b.onclick = () => G.Quiz.close();
  });
})();

// ============================================================
// UI: menus, HUD, settings, leaderboard, achievements, import,
//     practice mode screens, shop screen, crate screen
// ============================================================
window.G = window.G || {};

G.UI = {
  el(id) { return document.getElementById(id); },

  ALL_SCREENS: [
    "screen-home", "screen-mainmenu", "screen-levelselect", "screen-howtoplay", "screen-settings",
    "screen-leaderboard", "screen-achievements", "screen-import", "screen-practice-setup",
    "screen-practice-play", "screen-shop", "screen-crate", "screen-pause",
    "screen-gameover", "screen-victory", "screen-vocablog", "screen-weaponlog",
    "screen-mystery", "screen-inventory", "screen-customvocab",
  ],

  showScreen(id) {
    // Crossfade instead of an instant cut: the outgoing screen fades out
    // briefly before being hidden, the incoming one fades/scales in.
    const prevId = this._currentScreen;
    if (prevId && prevId !== id && !this.el(prevId).classList.contains("hidden")) {
      const prevEl = this.el(prevId);
      prevEl.classList.add("fade-out");
      // (unless it has been shown again in the meantime -- closing one note
      // and opening the next, or backing out of a menu at once, used to hide
      // the screen that had just come back)
      setTimeout(() => { prevEl.classList.remove("fade-out"); if (this._currentScreen !== prevId) prevEl.classList.add("hidden"); }, 150);
      this.ALL_SCREENS.forEach((s) => { if (s !== id && s !== prevId) this.el(s).classList.add("hidden"); });
    } else {
      this.ALL_SCREENS.forEach((s) => { if (s !== id) this.el(s).classList.add("hidden"); });
    }
    if (id) {
      const el = this.el(id);
      el.classList.remove("hidden", "fade-in", "fade-out");
      void el.offsetWidth; // restart the animation even if this screen was already showing recently
      el.classList.add("fade-in");
    }
    this._currentScreen = id;
    // (story series, round 12) How to Play's Story Mode part, only while Story Mode is on
    if (id === "screen-howtoplay") {
      const hs = this.el("howto-story");
      if (hs) hs.classList.toggle("hidden", !(G.Story && G.Story.on && G.Story.on()));
      this.el(id).scrollTop = 0;
    }
    if (G.Tips) G.Tips.hide();
    // the lobby is refreshed each time it comes back (scores, notes, words
    // and locks may have changed behind it)
    if (id === "screen-mainmenu" && G.Lobby) G.Lobby.open(this._lobbyOpts);
    if (id === "screen-mainmenu") this.menuOrigin = "lobby";      // (overhaul, round 5: Back from here on goes to the lobby)
    this._lobbyOpts = null;
    // a new version found during a run is offered once back in the lobby
    if ((id === "screen-mainmenu" || id === "screen-home") && G.PWA) G.PWA.maybeShow();
    // (new series, round 2, E) the lobby's music, back from a level (the
    // first time, the first touch on the Main Menu starts it -- js/mainmenu.js)
    if (id === "screen-mainmenu" && G.Audio && G.Audio.ctx && G.Audio.menuMusic) G.Audio.menuMusic(true);
    // (overhaul, round 5) the Main Menu, the lobby or nothing: no page over the menu's scene any more
    if (id === "screen-home" || id === "screen-mainmenu" || !id) document.body.classList.remove("over-home");
  },
  hideAllScreens() { this.showScreen(null); },
  // (story series, round 12) How to Play scrolled to one of its parts ("story": Story Mode's,
  // from Story Mode's "What's new" notes)
  helpAt(part) {
    const el = part === "story" ? this.el("howto-story") : null, sc = this.el("screen-howtoplay");
    if (!el || !sc || el.classList.contains("hidden")) return false;
    sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12;
    return true;
  },
  // (round 3, H) the menus in another language, or the words in other
  // languages: the screen in view written again where it is drawn from code
  // (static text: G.applyStaticStrings, js/strings.js)
  languageChanged() {
    const id = this._currentScreen;
    if (G.Lobby) G.Lobby.relabel();
    if (G.MainMenu) G.MainMenu.relabel();
    if (id === "screen-mainmenu" && G.Lobby) G.Lobby.open();
    else if (id === "screen-customvocab" && G.CustomVocabUI) G.CustomVocabUI.render();
    else if (id === "screen-vocablog" && this._vocabLogLevel) this.renderVocabLog(this._vocabLogLevel);
    else if (id === "screen-progress" && G.Progress && G.Progress.render) G.Progress.render();
    else if (id === "screen-practice-setup" && G.Practice && G.Practice.render) G.Practice.render();
    if (G.Game && G.Game.zombies) G.Game.zombies.forEach((z) => { if (z.alive) { z._label = null; z.setTarget(z.isTarget); } });
    // the HUD parts that only redraw when their state changes keep their old
    // words: forget what they drew so the next frame writes them again
    this._hudPerkSig = this._abSig = this._shopSec = null;
    if (G.Hud) { G.Hud.invalidate(); G.Hud.refit(); }
    if (G.Floor3) { G.Floor3._hudSig = null; if (G.Game && G.Floor3.s) G.Floor3.hud(G.Game); }
  },
  setHudVisible(v) {
    this.el("hud").classList.toggle("hidden", !v);
    // (new series, round 1, F) the player's HUD sizes, fitted to the screen
    if (v && G.HudCfg) G.HudCfg.refresh();
  },
  setTouchControlsVisible(v) {
    this.el("touch-controls").classList.toggle("hidden", !v);
    // A hidden control measures 0x0, so a stored custom position can only be
    // resolved to pixels once it is on screen.
    if (v && G.TouchCfg) G.TouchCfg.apply();
  },

  applyControlMode() {
    // The layout editor owns the controls while it is open -- it shows them
    // outside gameplay on purpose, and this would hide them again.
    if (G.TouchCfg && G.TouchCfg.editing) return;
    const mode = G.Input.mode;
    this.setTouchControlsVisible(mode === "touch" && G.Game && G.Game.state === "GAMEPLAY");
    const was = document.body.classList.contains("touch-mode");
    document.body.classList.toggle("touch-mode", mode === "touch");
    // (the HUD is laid out differently for touch: fit its sizes again)
    if (was !== (mode === "touch") && G.HudCfg) G.HudCfg.refresh();
  },

  init() {
    if (G.Tips) G.Tips.init();
    this.bindMainMenu();
    this.bindLevelSelect();
    this.bindHowTo();
    this.bindSettings();
    this.bindLeaderboard();
    this.bindAchievements();
    this.bindVocabLog();
    this.bindWeaponLog();
    this.bindImport();
    this.bindPractice();
    this.bindPause();
    this.bindGameOverVictory();
    this.bindShop();
    this.bindCrate();
    this.bindMystery();
    G.CustomVocabUI.bind();
    if (this.bindJournal) this.bindJournal();
    if (this.bindCodex) this.bindCodex();
    this.applyFontSizeClass();
  },

  // (overhaul, round 8) UI scale: the text of every menu, window and the HUD
  // (sized in rem) at 90% / 100% / 112%; and the screen effects' strength
  applyFontSizeClass() {
    document.body.classList.remove("font-small", "font-large");
    const fs = G.save.settings.fontSize;
    if (fs === "small") document.body.classList.add("font-small");
    if (fs === "large") document.body.classList.add("font-large");
    document.documentElement.style.fontSize = (G.CONFIG.ui && G.CONFIG.ui.textScale[fs]) || "";
    if (G.Access) G.Access.apply();
    if (G.Hud && G.Hud.refit) G.Hud.refit();
  },

  // ---------------- Main menu ----------------
  // (round 4: the main menu is the lobby carousel, js/lobby.js -- every mode
  // and every menu the old button list had is a card or an icon there; the
  // tutorial replay moved to How to Play, Import to Custom Vocabulary)
  bindMainMenu() {
    G.Lobby.build();
    this.el("btn-tutorial-replay").onclick = () => { G.Tutorial.reset(); G.Game.newRun(1); };
    // (expansion, round 7) the Training Yard, from How to Play
    const ty = this.el("btn-help-training");
    if (ty) { ty.onclick = () => { if (G.TrainingYard) G.TrainingYard.open(); }; ty.classList.toggle("hidden", !(G.TrainingYard && G.TrainingYard.on())); }
  },
  // (overhaul, round 5) where "back" from a page goes: the Main Menu when the
  // page was opened from it, else the lobby (after a run, the lobby's own
  // choices -- opts.tab, opts.select -- and PLAY: opts.lobby)
  menuOrigin: "home",
  goToMainMenu(opts) {
    // (expansion, round 7) back from the languages the offer sent the player to: it comes again (once answered, never)
    if (G.TrainingYard && G.TrainingYard._offerAgain) { G.TrainingYard._offerAgain = false; setTimeout(() => G.TrainingYard.maybeOffer(), 300); }
    if (this.menuOrigin === "home" && G.MainMenu && !(opts && (opts.lobby || opts.tab || opts.select))) { G.MainMenu.show(); return; }
    if (opts && opts.lobby) opts = null;
    this._lobbyOpts = opts || null;
    this.showScreen("screen-mainmenu"); this.setHudVisible(false); this.setTouchControlsVisible(false);
  },

  // ---------------- Level select ----------------
  bindLevelSelect() {
    this.el("btn-levelselect-back").onclick = () => this.goToMainMenu();
  },
  renderLevelSelect() {
    const wrap = this.el("level-cards");
    wrap.innerHTML = "";
    G.LEVELS.forEach((lvl, i) => {
      const unlocked = G.save.unlockedLevels.includes(lvl.id);
      const card = document.createElement("div");
      card.className = "level-card" + (unlocked ? "" : " locked");
      const hs = G.save.levelHighScores[lvl.id];
      card.innerHTML = `
        <div class="level-card-thumb">${lvl.icon}</div>
        <div class="level-card-body">
          <div class="level-card-title">${G.T("common.levelNamed", { n: lvl.id, name: lvl.name })}</div>
          <div class="level-card-sub">${G.T("levels.info", { waves: lvl.waves, diff: lvl.difficulty.toFixed(1) })}</div>
          ${unlocked ? `<div class="level-card-score">${G.T("levels.best", { score: hs || "-" })}</div>` : `<div class="level-card-lock">${G.T("levels.locked")}</div>`}
        </div>`;
      // (round 3: a level with a checkpoint asks whether to continue it)
      if (unlocked) card.onclick = () => G.Checkpoint.chooseRun(lvl.id);
      wrap.appendChild(card);
    });
  },

  // ---------------- How to play ----------------
  bindHowTo() {
    this.el("btn-howtoplay-back").onclick = () => this.goToMainMenu();
    this.el("btn-help-report").onclick = () => G.BugReport.open();
  },

  // ---------------- Settings ----------------
  // Settings is reachable from the main menu AND from the pause screen; "back"
  // used to always drop to the main menu, which quietly threw away the run.
  // (new series, round 2, F: the page itself is js/settings.js)
  bindSettings() {
    this.el("btn-settings-back").onclick = () => G.SettingsUI.back();
  },
  refreshSettingsScreen() { if (!this.el("screen-settings").classList.contains("hidden")) this.renderSettings(); },
  renderSettings() {
    if (G.Hud) G.Hud.invalidate();        // the HUD slot row shows the keys set here
    G.SettingsUI.render();
  },
  // ---------------- Leaderboard ----------------
  bindLeaderboard() { this.el("btn-leaderboard-back").onclick = () => this.goToMainMenu(); },
  // (vocabulary series, round 4, J3) the game's boards, then the learning
  // ones: Daily Review and one a mode (a pairing of the player's own all go
  // on "Custom"); a campaign entry shows the Learning Style it was played in,
  // a Custom one its pairing
  renderLeaderboard(cat) {
    const content = this.el("leaderboard-content"), T = G.T, esc = G.escapeHtml;
    const game = [
      { id: "level1", label: T("common.level", { n: 1 }) }, { id: "level2", label: T("common.level", { n: 2 }) }, { id: "level3", label: T("common.level", { n: 3 }) },
      { id: "daily", label: T("leaderboard.daily") }, { id: "endless", label: T("leaderboard.endless") },
    ];
    const learn = [{ id: "review", label: T("lobby.mode.review") }].concat(G.Learn.PRESETS.map((p) => ({ id: "mode_" + p.id, label: T("learn.preset." + p.id) })), [{ id: "mode_custom", label: T("learn.preset.custom") }]);
    const tabs = (list) => list.map((c) => `<button type="button" class="tab-btn ${c.id === cat ? "active" : ""}" data-cat="${c.id}">${esc(c.label)}</button>`).join("");
    const list = (G.save.leaderboards[cat] || []);
    const badge = (e) => {
      const b = [];
      if (e.style) b.push(`<span class="lb-style">${esc(G.Learn.label(e.style))}</span>`);
      else if (cat === "mode_custom" && e.mode) b.push(`<span class="lb-style">${esc(G.Learn.label(e.mode))}</span>`);
      if (e.words) b.push(`<span class="lb-words">${esc(T("leaderboard.words", { n: e.words }))}</span>`);
      return b.join(" ");
    };
    content.innerHTML = `<div class="lb-group">${esc(T("leaderboard.gameHead"))}</div><div class="leaderboard-tabs">${tabs(game)}</div>
      <div class="lb-group">${esc(T("leaderboard.learnHead"))}</div><div class="leaderboard-tabs">${tabs(learn)}</div>
      <ul class="leaderboard-list">${list.length ? list.map((e, i) => `<li><span>#${i + 1} ${esc(e.date)} ${badge(e)}</span><span>${e.meta === "continued" ? `<span class="lb-cont" title="${esc(T("leaderboard.continued"))}" aria-label="${esc(T("leaderboard.continued"))}">💾</span> ` : ""}${Number(e.score).toLocaleString("en-GB")}</span></li>`).join("") : `<li>${T("leaderboard.empty")}</li>`}</ul>
      ${list.some((e) => e.meta === "continued") ? `<div class="lb-legend">💾 ${esc(T("leaderboard.continued"))}</div>` : ""}`;
    content.querySelectorAll(".tab-btn").forEach((t) => t.onclick = () => {
      this.renderLeaderboard(t.dataset.cat);
      const b = content.querySelector(`.tab-btn[data-cat="${t.dataset.cat}"]`);
      if (b && G.Input.mode !== "touch") { b.focus({ preventScroll: true }); if (G.Pad.focused) G.Pad.setFocus(b); }
    });
  },

  // ---------------- Achievements ----------------
  bindAchievements() { this.el("btn-achievements-back").onclick = () => this.goToMainMenu(); },
  renderAchievements() {
    const content = this.el("achievements-content");
    content.innerHTML = (G.shownAchievements ? G.shownAchievements() : G.ACHIEVEMENTS).map((a) => {          // (story round 11: Story Mode's while it is there)
      const unlocked = !!G.save.achievements[a.id];
      return `<div class="achievement-item ${unlocked ? "" : "locked"}">
        <div class="achievement-icon">${unlocked ? a.icon : "🔒"}</div>
        <div><div class="achievement-name">${a.name}</div><div class="achievement-desc">${a.desc}</div></div>
      </div>`;
    }).join("") + (G.Attach && G.Attach.on() ? G.Attach.awardsHtml() : "");     // (expansion, round 5: what learning unlocks)
  },
  showAchievementToast(id) {
    const a = G.ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    const toast = this.el("hud-achievement-toast");
    // (vocabulary series, round 4) one won outside a run -- in Practice Mode --
    // shows over the menus: the HUD it lives in is hidden there
    const hud = this.el("hud"), menu = hud.classList.contains("hidden");
    if (toast.parentNode !== (menu ? document.body : hud)) (menu ? document.body : hud).appendChild(toast);
    toast.classList.toggle("toast-menu", menu);
    toast.innerHTML = `<b>${G.T("achievements.unlocked")}</b><br>${a.icon} ${a.name}`;
    toast.classList.remove("hidden");
    toast.style.opacity = "1"; toast.style.transform = "translateX(0)";
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { toast.style.opacity = "0"; toast.style.transform = "translateX(20px)"; setTimeout(() => toast.classList.add("hidden"), 300); }, 3200);
  },

  // ---------------- Vocabulary Log (category F) ----------------
  bindVocabLog() {
    this.el("btn-vocablog-back").onclick = () => this.showScreen(this._logReturnScreen || "screen-mainmenu");
    // J3: every word in the log can be heard
    this.el("vocablog-content").addEventListener("click", (e) => {
      // (expansion, round 2) the word reported
      const fl = e.target.closest("[data-flag]");
      if (fl && this._vocabLogWords) { G.WordReport.open(this._vocabLogWords[+fl.dataset.flag], { where: "log" }); return; }
      const b = e.target.closest(".speak-btn");
      if (b) { G.Audio.unlock(); G.Audio.speak(b.dataset.word); return; }
      // (vocabulary series, round 3, H2) a word: its vocabulary card
      const o = e.target.closest("[data-card]");
      if (o && this._vocabLogWords) G.VocabCard.open(this._vocabLogWords[+o.dataset.card]);
    });
    const hs = this.el("hud-speak");
    const replay = (e) => { e.preventDefault(); e.stopPropagation(); G.Audio.unlock(); G.Game.speakCurrentWord(); };
    hs.addEventListener("click", replay);
    hs.addEventListener("touchstart", replay, { passive: false });
    // (round 3, F) the Thai of an English clue
    const th = this.el("hud-thai");
    const showThai = (e) => { e.preventDefault(); e.stopPropagation(); G.Game.showThai(); };
    th.addEventListener("click", showThai);
    th.addEventListener("touchstart", showThai, { passive: false });
  },
  renderVocabLog(levelId) {
    // (2026-11-30 bugfix, BUG-011: a Story Mode run has a level of its own -- "story_ch1", not one of the campaign's --
    // and the pause menu's Vocabulary Log threw on it and never opened: the first level's list instead, where
    // Chapter 1 takes place)
    if (!G.getLevel(levelId)) levelId = G.LEVELS[0].id;
    this._vocabLogLevel = levelId;
    const tabs = this.el("vocablog-tabs");
    tabs.innerHTML = G.LEVELS.map((l) => `<div class="tab-btn ${l.id === levelId ? "active" : ""}" data-id="${l.id}">${G.T("common.levelNamed", { n: l.id, name: l.name })}</div>`).join("");
    tabs.querySelectorAll(".tab-btn").forEach((t) => (t.onclick = () => this.renderVocabLog(parseInt(t.dataset.id))));
    const level = G.getLevel(levelId);
    const words = G.WORD_SETS[level.wordsKey].words;
    const builtinCount = G.CustomVocab.builtin(level.wordsKey).length;
    const esc = G.escapeHtml;
    const items = words.map((pair, i) => {
      const en = pair[0], th = pair[1];
      const mine = i >= builtinCount ? ` <span class="vocab-badge custom">${G.T("vocablog.custom")}</span>` : "";
      const stat = G.wordStat(pair);
      let badge = `<span class="vocab-badge unseen">${G.T("vocablog.unseen")}</span>`;
      if (stat && (stat.correct > 0 || stat.wrong > 0)) {
        const R = G.T("vocablog.right", { n: stat.correct }), W = G.T("vocablog.wrong", { n: stat.wrong });
        badge = stat.correct >= stat.wrong
          ? `<span class="vocab-badge correct">${R}${stat.wrong ? ` / ${W}` : ""}</span>`
          : `<span class="vocab-badge wrong">${W}${stat.correct ? ` / ${R}` : ""}</span>`;
      }
      // (vocabulary series, round 2) its memory box and next review, and the
      // words it is mixed up with (E2), each with what it means
      const st = G.SRS.state(pair);
      let box = "";
      if (st) {
        const d = st.due - G.Clock.today();
        const when = G.T(d <= 0 ? "learn.dueToday" : d === 1 ? "learn.dueTomorrow" : "learn.dueIn", { n: d });
        box = `<div class="vw-box b${st.b}">${esc(st.b >= G.Learning.MASTERED ? G.T("learn.boxMastered") : G.T("learn.box", { n: st.b }))} · ${esc(G.T("learn.due", { when }))}</div>`;
      }
      const conf = G.SRS.confusedWith(pair).slice(0, 2).map((x) => G.Distract.resolve(x)).filter(Boolean);
      // (round 3: the word and meaning in their languages, Chinese with its pinyin)
      const confLine = conf.length ? `<div class="vw-conf">${esc(G.T("learn.confusedWith")).replace("{x}", conf.map((p) => `<b${G.Lang.attr(p, 0)}>${G.Lang.html(p, 0)}${G.POS.tag(p)}</b> <span${G.Lang.attr(p, 1)}>(${G.Lang.html(p, 1)})</span>`).join(", "))}</div>` : "";
      return `<div class="vocab-item"><div><div class="vw-en"><button class="vw-open" type="button" data-card="${i}" aria-label="${esc(G.T("card.open", { word: en }))}"${G.Lang.attr(pair, 0)}>${G.Lang.html(pair, 0)}</button>${G.POS.tag(pair)} <button class="speak-btn" data-word="${esc(en)}" aria-label="${G.T("vocablog.hear", { word: esc(en) })}">🔊</button><button class="speak-btn vw-flag" type="button" data-flag="${i}" aria-label="${esc(G.T("word.flag"))}" title="${esc(G.T("word.flag"))}">🚩</button>${mine}</div><div class="vw-th"${G.Lang.attr(pair, 1)}>${G.Lang.html(pair, 1)}</div>${box}${confLine}</div>${badge}</div>`;
    }).join("");
    this._vocabLogWords = words;
    this.el("vocablog-content").innerHTML = `<div class="vocab-grid">${items}</div>`;
  },

  // ---------------- Weapon Log (category F) ----------------
  bindWeaponLog() {
    this.el("btn-weaponlog-back").onclick = () => this.showScreen(this._logReturnScreen || "screen-mainmenu");
  },
  renderWeaponLog(levelId) {
    if (!G.getLevel(levelId)) levelId = G.LEVELS[0].id;     // (BUG-011: Story Mode's level -- an empty log before)
    this._weaponLogLevel = levelId;
    const tabs = this.el("weaponlog-tabs");
    tabs.innerHTML = G.LEVELS.map((l) => `<div class="tab-btn ${l.id === levelId ? "active" : ""}" data-id="${l.id}">${G.T("common.levelNamed", { n: l.id, name: l.name })}</div>`).join("");
    tabs.querySelectorAll(".tab-btn").forEach((t) => (t.onclick = () => this.renderWeaponLog(parseInt(t.dataset.id))));
    const level = G.getLevel(levelId);
    // Derived, not hand-listed: the wall guns for a level are simply its
    // wallExclusive weapons, so adding one to a level plan lists it here too.
    const wallIds = G.weaponsForLevel(levelId, (w) => w.wallExclusive).map((w) => w.id);
    let html = "";
    G.RARITY_ORDER.forEach((rk) => {
      const weapons = G.weaponsForLevel(levelId, (w) => w.rarity === rk && !w.wallExclusive && !w.boxOnly);
      if (!weapons.length) return;
      html += `<div class="weaponlog-section-title rarity-${rk}">${G.RARITY[rk].label}${G.save.settings.colorblindMode ? ` [${rk[0].toUpperCase()}]` : ""}</div>`;
      html += `<div class="weaponlog-grid">${weapons.map((w) => this.weaponLogCardHtml(w)).join("")}</div>`;
    });
    if (wallIds.length) {
      html += `<div class="weaponlog-section-title rarity-secret">${G.T("weaponlog.wall", { n: wallIds.length })}</div>`;
      html += `<div class="weaponlog-grid">${wallIds.map((id) => this.weaponLogCardHtml(G.WEAPON_DEFS[id])).join("")}</div>`;
    }
    const boxGuns = G.weaponsForLevel(levelId, (w) => w.boxOnly);
    if (boxGuns.length) {
      const eliteTotal = boxGuns.filter((w) => w.boxTier === "elite").reduce((s, w) => s + w.boxWeight, 0);
      const stdTotal = boxGuns.filter((w) => w.boxTier === "standard").reduce((s, w) => s + w.boxWeight, 0);
      html += `<div class="weaponlog-section-title rarity-epic">${G.T("weaponlog.box", { cost: G.MYSTERY_BOX_COST })}</div>`;
      html += `<div class="weaponlog-grid">${boxGuns.map((w) => {
        const pct = w.boxTier === "elite" ? (100 / 6) * (w.boxWeight / eliteTotal) : (500 / 6) * (w.boxWeight / stdTotal);
        return this.weaponLogCardHtml(w, pct.toFixed(2) + "%");
      }).join("")}</div>`;
    }
    // (expansion, round 4) the melee slot: the knife and this level's wall weapons,
    // never locked -- where each one hangs is on its card
    if (G.Melee.on()) {
      html += `<div class="weaponlog-section-title rarity-rare">${G.T("weaponlog.melee")}</div>`;
      html += `<div class="weaponlog-grid">${G.Melee.ofLevel(levelId).map((m) => this.weaponLogMeleeHtml(m)).join("")}</div>`;
    }
    this.el("weaponlog-content").innerHTML = html;
    // pass C: every gun sounds different, so let it be heard before it is
    // bought or picked up (a locked one too -- only its name is secret)
    this.el("weaponlog-content").querySelectorAll(".wl-listen").forEach((b) => {
      b.onclick = () => {
        const len = b.dataset.melee ? G.Melee.audio.preview(G.MELEE_WEAPONS[b.dataset.melee]) : G.GunAudio.preview(G.WEAPON_DEFS[b.dataset.id]);
        this.el("weaponlog-content").querySelectorAll(".wl-listen.playing").forEach((o) => o.classList.remove("playing"));
        b.classList.add("playing");
        clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove("playing"), (len || 1) * 1000);
      };
    });
    this.bindAttachBtns(this.el("weaponlog-content"), () => this.renderWeaponLog(levelId));
  },
  listenBtn(w) { return `<button class="btn wl-listen" data-id="${w.id}">${G.T("weaponlog.listen")}</button>`; },
  weaponLogMeleeHtml(m) {
    return `<div class="weaponlog-card border-rare" style="border-style:solid">
      ${G.StatCard.html(m, { compare: G.StatCard.heldMelee() })}
      <div class="wl-stats">${G.T("melee.where." + m.key)}${m.price ? ` · ${G.T("weaponlog.price", { p: m.price })}` : ""}</div>
      <button class="btn wl-listen" data-melee="${m.key}">${G.T("weaponlog.listen")}</button>
    </div>`;
  },
  weaponLogCardHtml(w, dropChance) {
    const unlocked = (G.save.unlockedWeapons || []).includes(w.id);
    const odds = dropChance ? `<br>${G.T("weaponlog.odds", { p: dropChance })}` : "";
    if (!unlocked) {
      return `<div class="weaponlog-card locked"><div class="wl-icon">🔒</div><div class="wl-name">???</div><div class="wl-stats">${G.T("weaponlog.locked")}${odds}</div>${this.listenBtn(w)}</div>`;
    }
    // (expansion, round 3) the Stat Card; in a run, against the gun in hand
    const pen = Math.round((1 - G.weightClass(w).speedMult) * 100);
    return `<div class="weaponlog-card border-${w.rarity}" style="border-style:solid">
      ${G.StatCard.html(w, { compare: G.StatCard.held() })}
      <div class="wl-stats">${pen ? G.T("weapon.speedPenalty", { p: pen }) : G.T("weapon.noPenalty")}${w.price ? ` · ${G.T("weaponlog.price", { p: w.price })}` : ""}${odds}</div>
      ${this.listenBtn(w)}${this.attachBtn(w)}
    </div>`;
  },
  // (expansion, round 5) the gun's attachments and skin: its window (js/attachments.js)
  attachBtn(w) { return G.Attach && G.Attach.on() ? `<button class="btn wl-attach" data-attach="${w.id}">${G.T("att.customize")}</button>` : ""; },
  bindAttachBtns(root, after) {
    root.querySelectorAll("[data-attach]").forEach((b) => { b.onclick = () => G.Attach.openEditor(G.WEAPON_DEFS[b.dataset.attach], after); });
  },

  // ---------------- Import vocabulary ----------------
  _pendingImport: null,
  // The import page is reached from the main menu and from Custom
  // Vocabulary (which opens it set to the level it was showing).
  openImport(returnTo, levelKey) {
    this._importReturn = returnTo || "screen-mainmenu";
    // (round 3, H5) the file's languages: those chosen on the Custom
    // Vocabulary page when it comes from there, else the player's own pair
    this._importLangs = returnTo === "screen-customvocab" && G.CustomVocabUI ? G.CustomVocabUI.langs() : { wl: G.Lang.word(), ml: G.Lang.meaning() };
    const sel = this.el("import-dest");
    sel.innerHTML = `<option value="practice">${G.T("import.destPractice")}</option>` +
      G.CustomVocab.LEVEL_KEYS.map((k) => `<option value="${k}">${G.T("import.destLevel", { level: G.CustomVocab.levelName(k) })}</option>`).join("");
    sel.value = levelKey || "practice";
    const L = this._importLangs;
    this.el("import-summary").innerHTML = `<div class="sum-head">${G.escapeHtml(G.T("import.langs", { pair: G.Lang.label(L.wl) + " → " + G.Lang.label(L.ml) }))}</div>`;
    this.renderImportedSets();
    this.showScreen("screen-import");
  },
  bindImport() {
    this.el("btn-import-back").onclick = () => {
      if (this._importReturn === "screen-customvocab") { G.CustomVocabUI.render(); this.showScreen("screen-customvocab"); }
      else this.goToMainMenu();
    };
    this.el("import-file-input").onchange = (e) => this.handleImportFile(e.target.files[0]);
    this.el("import-image-input").onchange = (e) => this.handleImportImage(e.target.files[0]);
    this.el("btn-import-save").onclick = () => this.saveImportedSet();
  },
  handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const pairs = this.parseCsvVocab(reader.result);
      this._pendingImport = { name: file.name.replace(/\.[^.]+$/, ""), words: pairs };
      this.renderImportPreview(pairs);
    };
    reader.readAsText(file);
  },
  parseCsvVocab(text) {
    return text.split(/\r?\n/).map((line) => line.split(",")).filter((parts) => parts.length >= 2 && parts[0].trim())
      .map((parts) => [parts[0].trim(), parts.slice(1).join(",").trim()]);
  },
  renderImportPreview(pairs) {
    const prev = this.el("import-preview");
    prev.innerHTML = pairs.length
      ? pairs.slice(0, 50).map((p) => `<div>${G.escapeHtml(p[0])} — ${G.escapeHtml(p[1])}</div>`).join("") + (pairs.length > 50 ? `<div>${G.T("import.more", { n: pairs.length - 50 })}</div>` : "")
      : `<div>${G.T("import.none")}</div>`;
    this.el("btn-import-save").disabled = pairs.length === 0;
  },
  handleImportImage(file) {
    if (!file) return;
    const status = this.el("import-ocr-status");
    status.textContent = G.T("import.ocrLoading");
    const run = () => {
      status.textContent = G.T("import.ocrReading");
      const url = URL.createObjectURL(file);
      // (round 3: the words' own language)
      const ocrLang = { en: "eng", fr: "fra", th: "tha", zh: "chi_sim" }[(this._importLangs || {}).wl] || "eng";
      Tesseract.recognize(url, ocrLang).then(({ data }) => {
        status.textContent = G.T("import.ocrDone");
        const lines = data.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        // OCR only reliably gives English words; pair each with a blank Thai meaning for manual edit
        const pairs = lines.map((l) => [l.split(/\s+/)[0], ""]);
        this._pendingImport = { name: file.name.replace(/\.[^.]+$/, "") + "_ocr", words: pairs };
        this.renderImportPreview(pairs);
      }).catch((err) => { status.textContent = G.T("import.ocrFailed", { msg: err.message }); });
    };
    if (window.Tesseract) { run(); return; }
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/4.1.1/tesseract.min.js";
    script.onload = run;
    script.onerror = () => { status.textContent = G.T("import.ocrNoLib"); };
    document.head.appendChild(script);
  },
  // Every row goes through the Custom Vocabulary checks (js/customvocab.js).
  // Into a level: nothing already in the game anywhere, in any level, gets
  // in twice. As a practice set: game words are the point of it, so only
  // broken rows and the file's own repeats are dropped. Either way the page
  // then says what went in and what was left out, and why.
  saveImportedSet() {
    if (!this._pendingImport || !this._pendingImport.words.length) return;
    const dest = this.el("import-dest").value;
    const T = G.T, esc = G.escapeHtml;
    let res, head;
    if (dest === "practice") {
      const L = this._importLangs || { wl: "en", ml: "th" };
      const clean = G.CustomVocab.cleanPracticeSet(this._pendingImport.words, L);
      res = { added: clean.words.map((p) => p[0]), dupes: clean.dupes, invalid: clean.invalid, sameMeaning: [] };
      if (clean.words.length) {
        // (round 3: with its languages, when not English > Thai)
        const set = { name: this._pendingImport.name, words: clean.words };
        if (!(L.wl === "en" && L.ml === "th")) { set.wl = L.wl; set.ml = L.ml; }
        G.save.importedSets["import_" + Date.now()] = set;
        G.persist();
      }
      head = T("import.sumPractice", { n: res.added.length });
    } else {
      res = G.CustomVocab.importPairs(this._pendingImport.words, dest, this._importLangs);
      head = T("import.sumLevel", { n: res.added.length, level: G.CustomVocab.levelName(dest) });
    }
    const reason = (d) => d.key ? T("import.whyDup", { level: G.CustomVocab.levelName(d.key) }) : T("import.whyDupFile");
    let html = `<div class="sum-head">${head}</div>`;
    if (res.dupes.length) html += `<div class="sum-skip"><b>${T("import.sumDupes", { n: res.dupes.length })}</b> ${res.dupes.map((d) => `${esc(d.en)} <i>(${reason(d)})</i>`).join(", ")}</div>`;
    if (res.invalid.length) html += `<div class="sum-skip"><b>${T("import.sumInvalid", { n: res.invalid.length })}</b> ${res.invalid.map((d) => `${esc(d.en)} <i>(${T(d.reason)})</i>`).join(", ")}</div>`;
    if (res.sameMeaning.length) html += `<div class="sum-warn">${T("import.sumSame", { words: res.sameMeaning.map(esc).join(", ") })}</div>`;
    this.el("import-summary").innerHTML = html;
    this._pendingImport = null;
    this.el("import-preview").innerHTML = "";
    this.el("btn-import-save").disabled = true;
    this.el("import-file-input").value = "";
    this.el("import-image-input").value = "";
    this.renderImportedSets();
  },
  renderImportedSets() {
    const wrap = this.el("imported-sets-list");
    const ids = Object.keys(G.save.importedSets);
    wrap.innerHTML = ids.length ? ids.map((id) => {
      const set = G.save.importedSets[id];
      return `<div class="imported-set-row"><span>${G.T("import.setRow", { name: G.escapeHtml(set.name), n: set.words.length })}</span><button class="btn" data-id="${id}">${G.T("import.delete")}</button></div>`;
    }).join("") : `<div style='opacity:.6'>${G.T("import.empty")}</div>`;
    wrap.querySelectorAll("button[data-id]").forEach((b) => b.onclick = () => { delete G.save.importedSets[b.dataset.id]; G.persist(); this.renderImportedSets(); });
  },

  // ---------------- Practice mode (vocabulary series round 4: js/practice.js) ----------------
  bindPractice() {},

  // ---------------- Pause ----------------
  bindPause() {
    this.el("btn-resume").onclick = () => G.Game.resume();
    // Category O: replay the tutorial mid-run, and skip it from the card
    this.el("btn-pause-tutorial").onclick = () => { G.Tutorial.reset(); G.Tutorial.startRun(G.Game); G.Game.resume(); };
    const skip = (e) => { e.preventDefault(); e.stopPropagation(); G.Tutorial.skip(); };
    this.el("hud-tip-skip").addEventListener("click", skip);
    this.el("hud-tip-skip").addEventListener("touchstart", skip, { passive: false });
    this.el("btn-pause-vocablog").onclick = () => {
      this._logReturnScreen = "screen-pause";
      const lvlId = (G.Game.level && G.Game.level.id) || 1;
      this.renderVocabLog(lvlId); this.showScreen("screen-vocablog");
    };
    this.el("btn-pause-weaponlog").onclick = () => {
      this._logReturnScreen = "screen-pause";
      const lvlId = (G.Game.level && G.Game.level.id) || 1;
      this.renderWeaponLog(lvlId); this.showScreen("screen-weaponlog");
    };
    this.el("btn-pause-settings").onclick = () => { this._settingsReturn = "screen-pause"; this.renderSettings(); this.showScreen("screen-settings"); };
    this.el("btn-pause-report").onclick = () => G.BugReport.open();
    // (2026-11-30 bugfix, B8) in Story Mode the Main Menu asks first: what was done since the last checkpoint is lost
    this.el("btn-pause-mainmenu").onclick = () => {
      if (G.Game.mode !== "story") { G.Game.quitToMainMenu(); return; }
      G.Dialog.confirm({ icon: "🚪", title: G.T("pause.storyQuitQ"), text: G.T("pause.storyQuitText") }, () => G.Game.quitToMainMenu());
    };
    // ...and back to the chapter's last checkpoint, asked first too (js/game.js retry: Story Mode's checkpoint)
    const scp = this.el("btn-pause-storycp");
    if (scp) scp.onclick = () => G.Dialog.confirm({ icon: "💾", title: G.T("pause.storyCheckpointQ"), text: G.T("pause.storyQuitText") }, () => { G.Game.resume(); G.Game.retry(); });
    // (expansion, round 7) the Training Yard: skip the rest of it (asked first)
    this.el("btn-pause-skiptrain").onclick = () => { if (G.TrainingYard) G.TrainingYard.skip(); };
  },

  // ---------------- Game over / Victory ----------------
  bindGameOverVictory() {
    this.el("btn-gameover-retry").onclick = () => G.Game.retry();
    this.el("btn-gameover-menu").onclick = () => G.Game.quitToMainMenu();
    this.el("btn-victory-levelselect").onclick = () => G.Game.goToLevelSelect();
    this.el("btn-victory-retry").onclick = () => G.Game.retry();
    this.el("btn-victory-menu").onclick = () => G.Game.quitToMainMenu();
  },
  renderResultScreen(kind, stats, wrongWords) {
    const statsWrap = this.el(kind === "win" ? "victory-stats" : "gameover-stats");
    statsWrap.innerHTML = ["score", "wave", "correct", "wrong", "money"].map((k) =>
      `<div class="result-stat"><div class="result-stat-value">${stats[k]}</div><div class="result-stat-label">${G.T("result." + k)}</div></div>`).join("");
    const reviewWrap = this.el(kind === "win" ? "victory-review" : "gameover-review");
    const sorted = Object.entries(wrongWords || {}).sort((a, b) => b[1].count - a[1].count);
    // (G4) the bosses beaten this run, by name and title, and the wave
    const downs = stats.bosses || [];
    const bossHtml = `<div class="result-bosses"><div class="result-bosses-title">${G.T("result.bosses")}</div>` +
      (downs.length ? downs.map((d) => {
        const def = G.BOSS_BY_ID[d.id];
        return `<div class="result-boss"><span class="rb-name">${G.escapeHtml(G.Bosses.label(def))}</span><span class="rb-wave">${G.T("cine.wave", { n: d.wave })}</span></div>`;
      }).join("") : `<div class="result-boss none">${G.T("result.bossesNone")}</div>`) + "</div>";
    reviewWrap.innerHTML = bossHtml + (sorted.length
      ? `<div style="opacity:.7;margin-bottom:6px">${G.T("result.review")}</div>` + sorted.map(([w, d]) => `<div class="review-item"><span>${G.escapeHtml(w)}${G.POS.tag(w)} — ${G.escapeHtml(d.meaning)}</span><span class="wrong-count">${G.T("result.wrongTimes", { n: d.count })}</span></div>`).join("")
      : `<div style="opacity:.6">${G.T("result.perfect")}</div>`);
  },

  // ---------------- Shop ----------------
  bindShop() { this.el("btn-shop-continue").onclick = () => G.Game.leaveShop(); },
  // (C) the countdown: big seconds and a bar that empties; red and pulsing
  // for the last ten; with no limit, a line saying the wave waits for Ready
  updateShopTimer(t, lim) {
    const box = this.el("shop-timer");
    const s = Number.isFinite(t) ? Math.max(0, Math.ceil(t)) : -1;
    if (s === this._shopSec && lim === this._shopLim) return;
    this._shopSec = s; this._shopLim = lim;
    if (s < 0) {
      box.innerHTML = `<span class="st-label">${G.T("shop.noLimit")}</span>`;
      box.classList.remove("warn");
      return;
    }
    box.innerHTML = `<span class="st-label">${G.T("shop.timerLabel")}</span> <b class="st-num">${s}</b><span class="st-unit">s</span>` +
      `<span class="st-bar"><i style="transform:scaleX(${lim > 0 ? Math.min(1, t / lim) : 1})"></i></span>`;
    box.classList.toggle("warn", s <= 10);
  },
  renderShop() {
    this.el("shop-money").textContent = G.Game.player.money;
    const g = G.Game, pl = g.player;
    const bonus = this.el("shop-bonus");
    if (bonus) {
      const b = g._waveBonus || 0, it = g._interest || 0;
      const parts = [];
      if (b) parts.push(G.T("shop.bonus", { w: g.wave, b }));
      if (it) parts.push(G.T("shop.interest", { v: it }));
      bonus.textContent = parts.join(" · ");
      bonus.classList.toggle("hidden", !parts.length);
    }
    // Three sections: what is always on sale, this wave's four perks (the
    // shuffle bag, js/perks.js), and the armory.
    const grid = this.el("shop-grid");
    grid.innerHTML = "";
    const section = (key) => {
      const h = document.createElement("div");
      h.className = "shop-section";
      h.textContent = G.T(key);
      grid.appendChild(h);
    };
    const card = (o) => {
      const div = document.createElement("div");
      div.className = "shop-item" + (o.perk ? " shop-perk cat-" + o.perk.cat : "");
      const blocked = o.owned || o.maxed || o.full;
      div.innerHTML = `<div class="shop-item-title">${o.icon ? `<span class="shop-icon">${o.icon}</span>` : ""}${o.title}</div>
        ${o.level ? `<div class="shop-item-level">${o.level}</div>` : ""}
        <div class="shop-item-desc">${o.desc || ""}</div>
        ${o.detail || ""}
        <div class="shop-item-price">💰 ${o.owned ? G.T("shop.owned") : o.maxed ? G.T("shop.max") : o.price}</div>
        <button class="btn ${blocked ? "" : "btn-primary"}" ${blocked || pl.money < o.price ? "disabled" : ""}>${o.full ? G.T("shop.full") : blocked ? "-" : G.T("shop.buy")}</button>`;
      if (!blocked) div.querySelector("button").onclick = () => { o.buy(); this.renderShop(); };
      grid.appendChild(div);
    };
    const cur = g.currentWeaponDef();
    const itemCard = (item, extra) => {
      const price = G.Shop.priceFor(item.id, item.base, item.growth);
      const vars = { w: cur.name, hp: Math.round(pl.hp), max: pl.maxHp };
      card(Object.assign({ title: item.label, price, desc: G.T("shopItem." + item.id + ".desc", vars), buy: () => g.buyShopItem(item, price) }, extra || {}));
    };
    section("shop.essentials");
    // nothing to fill: not for sale (no paying for nothing)
    const ammoFull = pl.gunSlots.every((id) => pl.ammo[id].mag >= Math.round(G.WEAPON_DEFS[id].magSize * pl.weaponLevels[id].mag) && pl.ammo[id].reserve >= g.fullReserve(id));
    G.SHOP_ITEMS.filter((i) => i.section === "essential").forEach((item) => itemCard(item, {
      icon: item.id === "heal" ? "❤" : "🔋",
      full: item.id === "heal" ? pl.hp >= pl.maxHp : ammoFull,
    }));
    section("shop.perks");
    (g._perkOffer || []).forEach((id) => {
      const def = G.PERK_BY_ID[id], lvl = G.Perks.level(id), maxed = lvl >= def.max;
      card({
        perk: def, icon: def.icon, title: G.Perks.name(id), maxed, price: G.Perks.price(id),
        level: G.T("shop.perkLevel", { l: lvl, m: def.max }) + " · " + G.T("perkCat." + def.cat),
        desc: (lvl && !maxed ? `<b>${G.T("shop.nextLevel")}</b> ` : "") + G.Perks.describe(id, maxed ? lvl : lvl + 1),
        buy: () => g.buyPerk(id),
      });
    });
    section("shop.armory");
    G.SHOP_ITEMS.filter((i) => i.section !== "essential").forEach((item) => {
      // (expansion, round 3) a gun on sale shows its card, against the one in hand
      const gun = item.kind === "unlock" && G.WEAPON_DEFS[item.weapon];
      itemCard(item, { owned: !!gun && pl.gunSlots.includes(item.weapon), detail: gun ? G.StatCard.html(gun, { compare: G.StatCard.held(), name: false }) : "" });
    });
    // (expansion, round 5) the guns carried: their attachments and skins, free
    // (in the armory: the shop keeps its three sections)
    if (G.Attach && G.Attach.on() && G.CONFIG.attach.changeInShop) {
      pl.gunSlots.forEach((id) => {
        const d = G.WEAPON_DEFS[id];
        if (!d) return;
        const div = document.createElement("div");
        div.className = "shop-item shop-attach";
        const on = G.Attach.chips(d).map((a) => `<span class="att-chip">${G.escapeHtml(G.T("att." + a + ".name"))}</span>`).join("") || `<span class="att-chip off">${G.escapeHtml(G.T("att.none"))}</span>`;
        div.innerHTML = `<div class="shop-item-title">${G.escapeHtml(d.name)}</div><div class="shop-item-level">${G.escapeHtml(G.T("shop.attach"))}</div><div class="shop-item-desc">${on}</div><button class="btn" data-attach="${id}">${G.T("att.customize")}</button>`;
        grid.appendChild(div);
      });
      this.bindAttachBtns(grid, () => this.renderShop());
    }
    // (expansion, round 6) the Word Forge, when it works only between waves
    // (G.CONFIG.forge.onlyBetweenWaves): a row a gun carried, here
    if (G.Forge && G.Forge.on() && G.CONFIG.forge.onlyBetweenWaves) {
      pl.gunSlots.forEach((id) => {
        const r = G.Forge.shopRow(g, id);
        if (!r) return;
        const div = document.createElement("div");
        div.className = "shop-item shop-forge" + (r.ok ? "" : " locked");
        div.innerHTML = `<div class="shop-item-title">⚒ ${G.escapeHtml(r.name)}</div><div class="shop-item-level">${G.escapeHtml(G.T("forge.title"))}</div><div class="shop-item-desc">${G.escapeHtml(r.desc)}</div><button class="btn" data-forge="${id}">${G.escapeHtml(G.T("forge.openBtn"))}</button>`;
        grid.appendChild(div);
      });
      grid.querySelectorAll("[data-forge]").forEach((b) => { b.onclick = () => G.Forge.open(g, b.dataset.forge); });
    }
  },

  // ---------------- Crate open ----------------
  bindCrate() { this.el("btn-crate-continue").onclick = () => G.Game.closeCrateScreen(); },
  showCrateScreen(rarityKey, weaponDef) {
    const panel = this.el("crate-open-panel");
    panel.className = "crate-open-panel border-" + rarityKey;
    this.el("crate-rarity-label").className = "crate-rarity-label rarity-" + rarityKey;
    this.el("crate-rarity-label").textContent = G.RARITY[rarityKey].label + (G.save.settings.colorblindMode ? ` [${rarityKey[0].toUpperCase()}]` : "");
    this.el("crate-weapon-name").textContent = weaponDef.name;
    this.el("crate-weapon-stats").innerHTML = G.StatCard.html(weaponDef, { compare: G.StatCard.held(), name: false });
    this.showScreen("screen-crate");
  },

  // ---------------- Inventory Full (js/loadout.js) ----------------
  // The new gun on top, then one card per slot: that gun's numbers, and what
  // each would become if this slot took the new one -- green when the new gun
  // is better at it, red when it is worse. The whole card is the button.
  gunStats(def, lvl) {
    lvl = lvl || { dmg: 1, rate: 1, mag: 1 };
    return {
      dmg: Math.round(def.damage * lvl.dmg * (def.pellets || 1)),
      dmgLabel: def.pellets ? `${Math.round(def.damage * lvl.dmg)}×${def.pellets}` : String(Math.round(def.damage * lvl.dmg)),
      rate: Math.round(1000 / def.fireRate * lvl.rate * 10) / 10,
      mag: Math.round(def.magSize * lvl.mag),
      weight: G.weaponWeight(def),
    };
  },
  renderInventoryFull(newId, opts) {
    const g = G.Game, pl = g.player, T = G.T, esc = G.escapeHtml;
    const nd = G.WEAPON_DEFS[newId];
    const ns = this.gunStats(nd, opts.carry ? opts.carry.levels : null);
    const col = (r) => "#" + G.RARITY[r].color.toString(16).padStart(6, "0");
    const statRow = (label, v) => `<div class="inv-stat"><span>${label}</span><b>${v}</b></div>`;
    this.el("inv-new").innerHTML = `
      <div class="inv-new-tag">${T("inv.newGun")}</div>
      <div class="inv-name" style="color:${col(nd.rarity)}">${esc(nd.name)}</div>
      <div class="inv-rarity">${G.RARITY[nd.rarity].label} · ${G.fireModeLabel(nd)}</div>
      <div class="inv-stats">${statRow(T("inv.damage"), nd.pellets ? `${ns.dmg} <small>(${ns.dmgLabel})</small>` : ns.dmg)}${statRow(T("inv.rate"), ns.rate + "/s")}${statRow(T("inv.mag"), ns.mag)}${statRow(T("inv.weight"), G.weightClass(nd).label + " " + ns.weight.toFixed(1))}</div>`;
    const kb = G.save.settings.keybinds;
    // + / - for the new gun against this slot's; `lowerBetter` for weight
    const cmp = (label, oldV, newV, show, lowerBetter) => {
      const diff = newV - oldV;
      const better = lowerBetter ? diff < 0 : diff > 0;
      const cls = Math.abs(diff) < 1e-6 ? "same" : better ? "up" : "down";
      const arrow = cls === "same" ? "=" : better ? "▲" : "▼";
      return `<div class="inv-stat ${cls}"><span>${label}</span><b>${show(oldV)} → ${show(newV)} <i>${arrow}</i></b></div>`;
    };
    this.el("inv-slots").innerHTML = pl.gunSlots.map((id, i) => {
      const d = G.WEAPON_DEFS[id], s = this.gunStats(d, pl.weaponLevels[id]);
      const a = pl.ammo[id];
      return `<button class="inv-slot" data-idx="${i}">
        <div class="inv-slot-head"><span class="inv-key">${G.keyLabel(kb["slot" + (i + 2)])}</span>
          <span class="inv-name" style="color:${col(d.rarity)}">${esc(d.name)}</span>${pl.currentSlot === i + 1 ? `<span class="inv-held">${T("inv.held")}</span>` : ""}</div>
        <div class="inv-stats">
          ${cmp(T("inv.damage"), s.dmg, ns.dmg, (v) => v)}
          ${cmp(T("inv.rate"), s.rate, ns.rate, (v) => v + "/s")}
          ${cmp(T("inv.mag"), s.mag, ns.mag, (v) => v)}
          ${cmp(T("inv.weight"), s.weight, ns.weight, (v) => v.toFixed(1), true)}
        </div>
        <div class="inv-ammo">${T("inv.ammo", { m: a.mag, r: a.reserve })}</div>
        <div class="inv-replace">${T("inv.replace")}</div>
      </button>`;
    }).join("");
    this.el("inv-slots").querySelectorAll(".inv-slot").forEach((b) => (b.onclick = () => G.Loadout.choose(parseInt(b.dataset.idx, 10))));
    // (overhaul, round 6) the HUD's slot row over the cards: the slot a card
    // would give up lights up in it -- the mouse on the card, its focus, a
    // controller on it -- and a gun's cell chooses too
    const row = this.el("inv-slotrow");
    row.innerHTML = G.Hud.slotRowHTML(G.Hud.cellsOf(g));
    const cards = Array.from(this.el("inv-slots").querySelectorAll(".inv-slot"));
    const mark = (i) => {
      row.querySelectorAll(".hud-slot").forEach((c) => c.classList.toggle("replace", i != null && +c.dataset.slot === i + 1));
      cards.forEach((b) => b.classList.toggle("replace-hl", i != null && +b.dataset.idx === i));
    };
    cards.forEach((b) => {
      const i = parseInt(b.dataset.idx, 10);
      b.addEventListener("mouseenter", () => mark(i)); b.addEventListener("focus", () => mark(i));
      b.addEventListener("mouseleave", () => mark(null)); b.addEventListener("blur", () => mark(null));
    });
    row.onmouseover = (e) => { const c = e.target.closest(".hud-slot.gun"); mark(c ? +c.dataset.slot - 1 : null); };
    row.onmouseleave = () => mark(null);
    row.onclick = (e) => { const c = e.target.closest(".hud-slot.gun"); if (c) G.Loadout.choose(+c.dataset.slot - 1); };
    const keepNote = { wall: "inv.keepWall", shop: "inv.keepWall", mystery: "inv.keepBox", crate: "inv.keepFloor", drop: "inv.keepFloor", floor: "inv.keepStays" }[opts.source] || "inv.keepFloor";
    this.el("inv-note").textContent = T("inv.dropNote", { s: G.Loadout.RETURN_SECONDS }) + " " + T(keepNote);
    this.el("btn-inv-keep").onclick = () => G.Loadout.keep();
  },

  // ---------------- HUD update ----------------
  // The word to find at the top is drawn here; the bottom-centre HUD -- money,
  // score, health, stamina, the slots, what is in hand, the level's tasks --
  // and the header over the word are js/hud.js (overhaul, round 6). Every
  // value is the game's own, exact: a number that eased towards its value
  // read differently from the state for half a second.
  updateHud(p) {
    // under 30% the edges of the screen go red, deeper the lower it gets (the
    // heartbeat is in game.js updateAudio)
    const low = p.hp > 0 && p.hp < 30 ? (30 - p.hp) / 30 : 0;
    if (low !== this._lowHp) {
      this._lowHp = low;
      const v = this.el("hud-lowhp");
      v.classList.toggle("on", low > 0);
      v.style.setProperty("--low", (0.35 + low * 0.65).toFixed(2));
    }
    // (round 3, H4: a Chinese meaning with its pinyin over it)
    const mr = p.meaningRuby, esc = G.escapeHtml;
    const mHtml = mr && mr.py ? `<ruby>${esc(mr.text)}<rt>${esc(mr.py)}</rt></ruby>${esc(mr.rest || "")}` : null;
    const mKey = mHtml || "t:" + (p.currentMeaning || "-");
    if (mKey !== this._meaningKey) {
      this._meaningKey = mKey;
      if (mHtml) this.el("hud-meaning").innerHTML = mHtml; else this.el("hud-meaning").textContent = p.currentMeaning || "-";
    }
    // (vocabulary series, round 3) which clue: its look, the Thai line under
    // a definition, or the button for it (a helper)
    const kind = p.clueKind || "thai";
    if (kind !== this._clueKind) {
      this._clueKind = kind;
      const box = document.querySelector(".hud-meaning-box");
      if (box) { box.classList.remove("clue-thai", "clue-definition", "clue-cloze", "clue-audio"); box.classList.add("clue-" + kind); }
    }
    // (round 3: the meaning in the Meaning Language; the English clues are English)
    const lang = kind === "thai" ? G.Lang.TAG[G.Lang.meaning()] || "th" : "en";
    if (this.el("hud-meaning").lang !== lang) this.el("hud-meaning").lang = lang;
    const sub = this.el("hud-meaning-sub");
    if (sub.textContent !== (p.clueSub || "") && sub.dataset.text !== (p.clueSub || "")) {
      // (round 3: a Chinese meaning under the definition, with its pinyin)
      const e = p.clueSub && G.Lang.meaning() === "zh" && G.Lang.showPinyin() ? G.WordBank.byText(p.clueSub, "zh") : null;
      if (e && e.pinyin) sub.innerHTML = `<ruby>${esc(p.clueSub)}<rt>${esc(e.pinyin)}</rt></ruby>`; else sub.textContent = p.clueSub || "";
      sub.dataset.text = p.clueSub || "";
      sub.lang = G.Lang.TAG[G.Lang.meaning()] || "th";
    }
    if (sub.classList.contains("hidden") !== !p.clueSub) sub.classList.toggle("hidden", !p.clueSub);
    // (touch: a definition or a sentence is fitted between the pause button
    // and the minimap, wrapping, rather than running under them)
    const fitSig = innerWidth + "|" + kind + "|" + document.body.classList.contains("touch-mode");
    if (fitSig !== this._clueFitSig) {
      this._clueFitSig = fitSig;
      const box = document.querySelector(".hud-meaning-box");
      let w = "";
      if (box && kind !== "thai" && document.body.classList.contains("touch-mode")) {
        const pz = this.el("touch-pause").getBoundingClientRect(), mm = this.el("hud-minimap").getBoundingClientRect();
        const lRight = pz.width ? pz.right : 0, rLeft = mm.width ? mm.left : innerWidth;
        const half = Math.min(innerWidth / 2 - lRight, rLeft - innerWidth / 2) - 10;
        if (half > 90) w = Math.floor(half * 2) + "px";
      }
      if (box) box.style.maxWidth = w;
    }
    const tb = this.el("hud-thai");
    if (tb.classList.contains("hidden") === !!p.thaiBtn) {
      tb.classList.toggle("hidden", !p.thaiBtn);
      this.el("hud-thai-key").textContent = "(" + G.keyLabel(G.save.settings.keybinds.thaiHint) + ")";
    }
    // (vocabulary series, round 2) "Shoot the word for" or "Spell the word for"
    if (p.meaningLabel && p.meaningLabel !== this._meaningLabel) {
      this._meaningLabel = p.meaningLabel;
      const lab = document.querySelector(".hud-meaning-label");
      if (lab) lab.textContent = p.meaningLabel;
    }
    const comboText = this._comboSavedUntil > performance.now() ? G.T("hud.comboSaved", { n: p.combo }) : p.combo > 1 ? G.T("hud.combo", { n: p.combo }) : "";
    if (comboText !== this._comboText) {
      this._comboText = comboText;
      this.el("hud-combo").classList.toggle("hidden", !comboText);
      if (comboText) this.el("hud-combo").textContent = comboText;
    }
    if (G.Input.mode === "touch") {
      // (new series, round 1, E) the reload button fills its ring as the gun reloads
      const f = Math.round((p.reloadFrac || 0) * 50) / 50;
      if (f !== this._reloadRing) {
        this._reloadRing = f;
        const rb = this.el("touch-reload");
        rb.style.setProperty("--rp", f);
        rb.classList.toggle("reloading", f > 0);
      }
    }
    G.Hud.update(p);
    this.updateHudPerks();
  },
  noteComboSaved() { this._comboSavedUntil = performance.now() + 1600; },
  // Small perk icons under the stats: out of the way of the crosshair. A
  // spent Combo Shield or Second Life is dimmed until it is ready again;
  // Focus Time and Adrenaline glow while they run.
  updateHudPerks() {
    const g = G.Game, pl = g.player;
    // (no run yet -- the touch layout editor opened from the menu shows a
    // sample HUD before any player exists)
    if (!pl || !pl.perks) { this._hudPerkSig = ""; this.el("hud-perks").classList.add("hidden"); return; }
    const ids = G.PERKS.map((d) => d.id).filter((id) => pl.perks[id]);
    const state = (id) => {
      if (id === "combo_shield") return pl.comboShield && pl.comboShield.charged ? "" : " spent";
      if (id === "second_life") return pl.secondLifeUsed ? " spent" : "";
      if (id === "focus_time") return g._slowmoT > 0 ? " live" : "";
      if (id === "adrenaline") return g._adrenalineT > 0 ? " live" : "";
      return "";
    };
    const sig = ids.map((id) => id + pl.perks[id] + state(id)).join("|");
    if (sig === this._hudPerkSig) return;
    this._hudPerkSig = sig;
    const wrap = this.el("hud-perks");
    wrap.classList.toggle("hidden", !ids.length);
    wrap.innerHTML = ids.map((id) => `<span class="hud-perk${state(id)}" title="${G.escapeHtml(G.Perks.name(id))}">${G.PERK_BY_ID[id].icon}${pl.perks[id] > 1 ? `<sub>${pl.perks[id]}</sub>` : ""}</span>`).join("");
  },
  // Pause screen: every perk owned, with what it does on hover, tap, focus
  // or a controller's A.
  renderPausePerks() {
    const box = this.el("pause-perks");
    const pl = G.Game.player;
    const ids = pl ? G.PERKS.map((d) => d.id).filter((id) => pl.perks[id]) : [];
    if (!ids.length) { box.innerHTML = `<h4>${G.T("pause.perks")}</h4><div class="pause-perk-detail">${G.T("pause.noPerks")}</div>`; return; }
    box.innerHTML = `<h4>${G.T("pause.perks")}</h4><div class="pause-perk-icons">${ids.map((id) =>
      `<button class="pause-perk" data-id="${id}" data-tip="${G.escapeHtml(G.Perks.name(id))}" aria-label="${G.escapeHtml(G.Perks.name(id))}"><span class="pp-ico">${G.PERK_BY_ID[id].icon}${pl.perks[id] > 1 ? `<sub>${pl.perks[id]}</sub>` : ""}</span><span class="icon-label">${G.escapeHtml(G.T("perk." + id + ".short"))}</span></button>`).join("")}</div>
      <div class="pause-perk-detail" id="pause-perk-detail">${G.T("pause.perkHint")}</div>`;
    const detail = box.querySelector("#pause-perk-detail");
    const show = (b) => {
      const id = b.dataset.id, def = G.PERK_BY_ID[id], lvl = pl.perks[id];
      box.querySelectorAll(".pause-perk").forEach((x) => x.classList.toggle("sel", x === b));
      detail.innerHTML = `<b>${def.icon} ${G.escapeHtml(G.Perks.name(id))}</b> <span class="pp-lvl">${G.T("shop.perkLevel", { l: lvl, m: def.max })}</span><br>${G.Perks.describe(id, lvl)}`;
    };
    box.querySelectorAll(".pause-perk").forEach((b) => {
      b.onmouseenter = () => show(b); b.onfocus = () => show(b); b.onclick = () => show(b);
    });
  },
  // Category I: the full checklist, shown on the pause screen.
  renderPauseObjectives() {
    const box = this.el("pause-objectives");
    const game = G.Game;
    if (!G.Objectives.state) { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    const rows = G.Objectives.list(game);
    box.innerHTML = `<h4>${G.T("obj.title", { d: rows.filter((r) => r.done).length, n: rows.length })}</h4>` +
      rows.map((r) => `<div class="obj-row ${r.done ? "done" : "todo"}"><span>${r.done ? "✔" : "○"} ${r.label}</span><span class="obj-val">${r.value}</span></div>`).join("");
  },
  setAimingVisual(v) { this.el("hud-crosshair").classList.toggle("aiming", !!v); },
  // Category N: the scope replaces the crosshair entirely -- a reticle drawn
  // on top of a scope ring reads as two sights at once.
  setScopeVisual(v, kind) {
    const box = this.el("hud-scope");
    // (gun reference pass) the clips' scope: a thick low-poly tube of sixteen
    // sides, dark outside it, a duplex reticle with range ticks; the white
    // sniper's has a small red dot in the middle (GUN_REFERENCE.md 3.8)
    // (expansion, round 5) a magnified optic fitted ("oct"): the low-poly
    // octagon of its tube, and its red dot
    const sides = kind === "oct" ? 8 : 16;
    if (v && (!box.querySelector("svg") || box.dataset.sides !== String(sides))) {
      box.dataset.sides = String(sides);
      const pts = (r) => Array.from({ length: sides }, (_, i) => { const a = (i + 0.5) / sides * Math.PI * 2; return (Math.cos(a) * r).toFixed(2) + "," + (Math.sin(a) * r).toFixed(2); }).join(" ");
      const ticks = [];
      for (let d = 3; d < 12; d += 3) ticks.push(`<line x1="${d}" y1="-0.9" x2="${d}" y2="0.9"/><line x1="${-d}" y1="-0.9" x2="${-d}" y2="0.9"/><line x1="-0.9" y1="${d}" x2="0.9" y2="${d}"/>`);
      box.innerHTML = `<svg class="hud-scope-svg" viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs><mask id="hud-scope-hole"><rect x="-600" y="-600" width="1200" height="1200" fill="#fff"/><polygon points="${pts(39)}" fill="#000"/></mask></defs>
        <rect x="-600" y="-600" width="1200" height="1200" fill="rgba(4,5,6,0.95)" mask="url(#hud-scope-hole)"/>
        <polygon points="${pts(40.2)}" fill="none" stroke="#0b0c0e" stroke-width="2.6"/>
        <polygon points="${pts(38.4)}" fill="none" stroke="#2b313a" stroke-width="0.7"/>
        <g class="hud-scope-thick" stroke="#0b0c0e" stroke-width="1.3"><line x1="-39" y1="0" x2="-12" y2="0"/><line x1="12" y1="0" x2="39" y2="0"/><line x1="0" y1="12" x2="0" y2="39"/><line x1="0" y1="-39" x2="0" y2="-24"/></g>
        <g class="hud-scope-thin" stroke="#0b0c0e" stroke-width="0.22"><line x1="-12" y1="0" x2="12" y2="0"/><line x1="0" y1="-24" x2="0" y2="12"/>${ticks.join("")}</g>
        <circle class="hud-scope-dot" r="0.55" fill="#ff3b3b"/></svg>`;
    }
    box.classList.toggle("hidden", !v);
    box.classList.toggle("no-dot", kind !== "white" && kind !== "oct");
    this.el("hud-crosshair").classList.toggle("hidden", !!v);
  },
  setChargeMeter(frac) {
    const box = this.el("hud-charge");
    if (frac == null) { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    const fill = this.el("hud-charge-fill");
    fill.style.width = Math.round(Math.min(1, frac) * 100) + "%";
    fill.classList.toggle("full", frac >= 0.999);
  },

  // ---------------- Mystery weapon box (category C3) ----------------
  bindMystery() {
    this.el("btn-mystery-take").onclick = () => G.Game.confirmMysteryPick();
  },
  showMysteryCards(hand, onPick) {
    const wrap = this.el("mystery-cards");
    this.el("mystery-result").classList.add("hidden");
    this.el("mystery-title").textContent = G.T("mystery.pick");
    this.el("mystery-sub").textContent = G.T("mystery.pickSub");
    // Face-down colours are deliberately NOT the weapon's rarity colour, so
    // the backs can't be read as a hint about which card is the elite one.
    const backs = ["#3dff9e", "#ff4fd8", "#4fd2ff", "#3dff9e", "#ff4fd8", "#4fd2ff"];
    wrap.innerHTML = hand.map((w, i) => `
      <div class="mcard" data-idx="${i}" style="--mc:${backs[i % backs.length]}; animation-delay:${i * 70}ms">
        <div class="mc-back">?</div>
        <div class="mc-face"></div>
      </div>`).join("");
    wrap.querySelectorAll(".mcard").forEach((el) => {
      el.onclick = () => { if (!el.classList.contains("revealed")) onPick(parseInt(el.dataset.idx, 10)); };
    });
    this.showScreen("screen-mystery");
  },
  revealMysteryCards(hand, pickedIdx) {
    const wrap = this.el("mystery-cards");
    this.el("mystery-title").textContent = G.T("mystery.reveal");
    this.el("mystery-sub").textContent = G.T("mystery.revealSub");
    wrap.querySelectorAll(".mcard").forEach((el, i) => {
      const w = hand[i];
      const col = G.RARITY[w.rarity].color;
      const hex = "#" + col.toString(16).padStart(6, "0");
      el.style.setProperty("--mc", hex);
      el.classList.add("revealed");
      if (w.boxTier === "elite") el.classList.add("elite");
      if (i === pickedIdx) el.classList.add("picked");
      el.style.animationDelay = (i * 60) + "ms";
      const dps = Math.round(G.GunStats.dps(G.GunStats.of(w)));
      el.querySelector(".mc-face").innerHTML =
        `<div class="mc-name" style="color:${hex}">${w.name}</div>
         <div class="mc-tier">${G.RARITY[w.rarity].label}${w.boxTier === "elite" ? " ★" : ""}</div>
         <div class="mc-dps">${G.T("mystery.dps", { n: dps })}</div>
         ${i === pickedIdx ? `<div class="mc-tier" style="margin-top:6px;color:#fff">${G.T("mystery.yourPick")}</div>` : ""}`;
    });
    const picked = hand[pickedIdx];
    const pcol = "#" + G.RARITY[picked.rarity].color.toString(16).padStart(6, "0");
    const res = this.el("mystery-result");
    res.classList.remove("hidden");
    this.el("mystery-result-rarity").textContent = G.RARITY[picked.rarity].label + (picked.boxTier === "elite" ? G.T("mystery.elite") : "");
    this.el("mystery-result-rarity").style.color = pcol;
    this.el("mystery-result-name").textContent = picked.name;
    this.el("mystery-result-stats").innerHTML = G.StatCard.html(picked, { compare: G.StatCard.held(), name: false });
    // rarer pull = bigger screen flash
    const flash = this.el("mystery-flash");
    const strength = { common: 0, uncommon: 0, rare: 1, epic: 1, secret: 1 }[picked.rarity];
    if (strength) {
      flash.style.setProperty("--mc", pcol);
      flash.classList.remove("go"); void flash.offsetWidth; flash.classList.add("go");
    }
  },
  // `head`: a headshot -- the marker turns red (a later plain call in the
  // same shot keeps it red)
  showHitmarker(head) {
    const hm = this.el("hud-hitmarker");
    if (head) this._hmHeadAt = performance.now();
    hm.classList.toggle("head", performance.now() - (this._hmHeadAt || -1e9) < 60);
    hm.classList.remove("hidden");
    clearTimeout(this._hmTimer);
    this._hmTimer = setTimeout(() => hm.classList.add("hidden"), 120);
  },
  // Big celebratory banner for special one-off moments (buying a wall-mounted
  // weapon, unlocking the hospital's 2nd floor) -- more prominent than the
  // achievement toast since these are rarer, deliberate player achievements.
  flashPurchaseBanner(name, subtitle) {
    const el = this.el("hud-purchase-banner");
    el.innerHTML = `<div class="pb-title">${subtitle || G.T("banner.unlocked")}</div><div class="pb-name">${name}</div>`;
    el.classList.remove("hidden", "showing");
    void el.offsetWidth;
    el.classList.add("showing");
    clearTimeout(this._pbTimer);
    this._pbTimer = setTimeout(() => el.classList.add("hidden"), 2200);
  },
  // Brief pulse on the relevant HUD stat when a drop is collected (item A1's
  // "items fly into the HUD" feedback).
  pulseHudStat(kind) {
    const idMap = { money: "hud-money", ammo: "hud-ammo", health: "hud-hp-text" };
    const el = this.el(idMap[kind]);
    if (!el) return;
    el.classList.remove("hud-pulse"); void el.offsetWidth; // restart the animation if it's already running
    el.classList.add("hud-pulse");
  },
  flashDamage() {
    const f = this.el("hud-damage-flash");
    f.classList.add("active");
    clearTimeout(this._dmgTimer);
    this._dmgTimer = setTimeout(() => f.classList.remove("active"), 200);
  },
  setInteractPrompt(visible, text) {
    const el = this.el("hud-interact-prompt");
    el.classList.toggle("hidden", !visible);
    if (text && el.textContent !== text) el.textContent = text;
  },
  // (round 2, G4) The boss's health: a big red bar across the top with its
  // name and title over it; it pulses while the boss is open to extra damage.
  // (New series, round 2) two marks on it where phases 2 and 3 begin (66%
  // and 33%, G.CONFIG.boss.phases), lit once passed; the bar takes the
  // phase's colour.
  // (story series, round 10: `marks` -- where its phases begin, when not the campaign's G.CONFIG.boss.phases)
  setBossBar(visible, name, hpPct, vulnerable, phase, marks) {
    const bar = this.el("hud-boss-bar");
    if (bar.classList.contains("hidden") === !visible && !visible) return;
    bar.classList.toggle("hidden", !visible);
    document.body.classList.toggle("boss-on", !!visible);
    if (!visible) { this.setBossHint(null); return; }
    if (name && this.el("hud-boss-name").textContent !== name) this.el("hud-boss-name").textContent = name;
    const w = Math.max(0, Math.min(100, hpPct)).toFixed(1) + "%";
    const fill = this.el("hud-boss-hp-fill");
    if (fill.style.width !== w) { fill.style.width = w; this.el("hud-boss-hp-lag").style.width = w; }
    bar.classList.toggle("vuln", !!vulnerable);
    const P = marks || G.CONFIG.boss.phases, ph = phase || 1;
    [2, 3].forEach((n) => {
      const m = this.el("hud-boss-mark" + n);
      const left = Math.round(P[n - 2] * 1000) / 10 + "%";
      if (m.style.left !== left) m.style.left = left;
      m.classList.toggle("passed", ph >= n);
    });
    bar.classList.toggle("phase2", ph === 2);
    bar.classList.toggle("phase3", ph >= 3);
  },
  // (new series, round 2) a line under the boss's bar: what to do about the
  // move under way; gone after secs (null: at once)
  setBossHint(text, secs) {
    const el = this.el("hud-boss-hint");
    if (!el) return;
    clearTimeout(this._bossHintT);
    if (!text) { el.classList.add("hidden"); return; }
    if (el.textContent !== text) el.textContent = text;
    el.classList.remove("hidden");
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    this._bossHintT = setTimeout(() => el.classList.add("hidden"), Math.max(1, secs || 4) * 1000);
  },
  // (overhaul, round 3) a short line over the crosshair -- "No spare ammo" --
  // gone after secs; the same line again only flashes
  hudNote(text, secs) {
    const el = this.el("hud-note");
    if (!el) return;
    clearTimeout(this._hudNoteT);
    if (!text) { el.classList.add("hidden"); return; }
    if (el.textContent !== text) el.textContent = text;
    el.classList.remove("hidden");
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    this._hudNoteT = setTimeout(() => el.classList.add("hidden"), (secs || 1.6) * 1000);
  },
  // Desktop, mid-game, no window open and still no pointer lock: the browser
  // refused to re-lock (a question timed out, the shop timer ran out -- no
  // click or key behind them) or the player alt-tabbed back. Say so, rather
  // than leave a view that ignores the mouse. Held briefly so the frames
  // between asking for the lock and getting it don't flash it.
  updateResumeHint() {
    const g = G.Game, now = performance.now();
    // (a controller needs no mouse lock, so it never needs the hint)
    const want = G.Input.mode === "desktop" && !G.Input.padActive && g.state === "GAMEPLAY" && !g.paused && !G.Modal.isOpen() && !G.Input.pointerLocked;
    if (!want) this._hintSince = 0; else if (!this._hintSince) this._hintSince = now;
    const show = want && now - this._hintSince > 350;
    if (show !== this._hintShown) { this._hintShown = show; this.el("hud-resume-hint").classList.toggle("hidden", !show); }
  },

  // `boss`: the one hard word after a boss -- its own red frame
  setChallengeVisible(v, label, boss) {
    this.el("hud-challenge-box").classList.toggle("hidden", !v);
    if (v) this.el("hud-challenge-box").classList.toggle("boss", !!boss);
    if (label) this.el("hud-challenge-label").textContent = label;
  },
  setChallengeMeaning(meaning) { this.el("hud-challenge-meaning").textContent = meaning || ""; },
  setChallengeChoices(choices) {
    const wrap = this.el("hud-challenge-choices");
    wrap.innerHTML = (choices || []).map((c, i) => `<div class="hud-boss-choice" role="button" data-idx="${i}"><b>[${i + 1}]</b>${G.escapeHtml(c)}</div>`).join("");
    wrap.querySelectorAll(".hud-boss-choice").forEach((el) => {
      el.onclick = () => G.Game.answerChallenge(parseInt(el.dataset.idx, 10));
    });
  },
  setChallengeTimer(pct) { this.el("hud-challenge-timer-fill").style.width = Math.max(0, pct * 100) + "%"; },
  // (vocabulary series, round 3, H5) the question, of whichever kind
  setChallengeQuestion(q, h) {
    const box = this.el("hud-challenge-box");
    box.dataset.type = q.type;
    box.classList.remove("revealed", "right");
    this.el("hud-challenge-reveal").classList.add("hidden");
    this.el("hud-challenge-reveal").innerHTML = "";
    this.setChallengeTimer(1);
    const view = G.QuestionView.fill({ ask: this.el("hud-challenge-ask"), prompt: this.el("hud-challenge-meaning"), choices: this.el("hud-challenge-choices") }, q, Object.assign({ choiceClass: "hud-boss-choice" }, h));
    if (G.Input.mode !== "touch" && !q.spell) setTimeout(() => { const b = this.el("hud-challenge-choices").querySelector("button"); if (b && !box.classList.contains("hidden")) b.focus({ preventScroll: true }); }, 0);
    return view;
  },
  // (H3) wrong or out of time: the right one lit, the wrong one red (or the
  // spelling marked), and the word in context, until Continue; (overhaul,
  // round 7) right too, each explained (`ex`, js/explain.js) -- a right one
  // goes on by itself after `auto` seconds. Returns the explanation's view.
  showChallengeReveal(q, k, view, onContinue, ex, auto) {
    const T = G.T, esc = G.escapeHtml;
    const box = this.el("hud-challenge-box");
    const right = !!ex && ex.right;
    box.classList.add("revealed");
    box.classList.toggle("right", right);
    if (q.spell) { if (!right && view && view.pad) view.pad.showFeedback(typeof k === "string" ? k : "", G.Questions.rightText(q), typeof k === "string" ? G.Spell.tipFor(k, q.pair) : ""); }
    else this.el("hud-challenge-choices").querySelectorAll("[data-k]").forEach((b, i) => { b.disabled = true; b.classList.toggle("is-right", i === q.answer); b.classList.toggle("is-wrong", i === k && !right); });
    const r = this.el("hud-challenge-reveal");
    const ans = G.Questions.rightText(q);
    r.innerHTML = `<div class="qf-line">${esc(right ? T("quiz.right") : k === -1 ? T("quiz.timeUp", { a: ans }) : T("quiz.wrong", { a: ans }))}</div><div class="qf-xp"></div>`;
    r.classList.toggle("ok", right);
    r.classList.remove("hidden");
    return G.ExplainView.show(r.querySelector(".qf-xp"), ex || G.Explain.forQuestion(q, k, false, false), { onContinue, label: T("challenge.continue"), auto: auto || 0 });
  },
  // Category K: FPS and draw calls, each toggleable in Settings
  updateFpsCounter(fps) {
    const el = this.el("hud-fps-counter");
    const s = G.save.settings;
    if (!s.showFpsCounter && !s.showDrawCalls) { el.classList.add("hidden"); return; }
    el.classList.remove("hidden");
    const parts = [];
    if (s.showFpsCounter) parts.push(G.T("hud.fps", { n: Math.round(fps) }));
    if (s.showDrawCalls && G.Game.renderer) {
      const r = G.Game.renderer.info.render;
      parts.push(G.T("hud.draws", { n: r.calls }), G.T("hud.tris", { n: Math.round(r.triangles / 1000) }));
    }
    const txt = parts.join(" · ");
    if (el.textContent !== txt) el.textContent = txt;
  },
};

// (round 3) a language changed: what is in view, written again
["vz-uilang", "vz-langs"].forEach((ev) => window.addEventListener(ev, () => { if (G.UI && G.save) G.UI.languageChanged(); }));

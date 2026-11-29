// Dev-only (not shipped). Walks every menu screen and every runtime popup and
// reports, for each one:
//   thai      -- Thai text that is NOT a vocabulary meaning (the UI must be
//                English; the meanings in js/data/words_*.js stay Thai)
//   overflow  -- text clipped by its box, or an element running off-screen
// plus any string key G.T could not find.
//
// Load it into the running game, then:
//   const r = await G.UIAudit.run();          // whole tour
//   r.problems                                  // [] when everything is clean
// (Round 3: G.UIAudit.run({ lang: "fr" }) tours it with the menus in that
// language -- French is the longest, Thai the tallest. (Story round 12: { only: "story:" }
// tours only Story Mode's screens.) Thai is only "left
// over" while the menus are not Thai; a word or meaning marked with its own
// lang, and the language choices (each named in itself), are not counted.)
window.G = window.G || {};
// Thai block U+0E00-U+0E7F, built from char codes so this file itself stays
// free of Thai characters (tools/thai-scan.ps1 checks it too)
const THAI = new RegExp("[" + String.fromCharCode(0x0E00) + "-" + String.fromCharCode(0x0E7F) + "]");
G.UIAudit = {
  _meanings: null,
  meanings() {
    if (!this._meanings) {
      // (round 2: the bosses' epithets are vocabulary too, with their Thai)
      // (vocabulary series round 2: and the confusables lexicon's, shown on look-alike zombies and banners)
      const all = G.getAllBuiltinWords().map((p) => p[1]).concat(Object.values(G.BOSS_WORDS || {}).map((w) => w.th), (G.CONFUSABLES || []).map((c) => c.thai)).filter(Boolean);
      this._meanings = Array.from(new Set(all)).sort((a, b) => b.length - a.length);
    }
    return this._meanings;
  },
  visible(el) {
    if (!el.getClientRects().length) return false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
    }
    return true;
  },
  // Thai left over once every known meaning has been cut out of the text
  thai(root) {
    const out = [];
    if (G.lang === "th") return out;
    const walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    const M = this.meanings();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.nodeValue;
      if (!THAI.test(t) || !n.parentElement || !this.visible(n.parentElement)) continue;
      // (new series, round 2: a language named in its own language -- Settings > Language)
      if (n.parentElement.closest("[data-lang-self], .seg-lang, .cv-langs, [lang=\"th\"]")) continue;
      let rest = t;
      for (const m of M) if (rest.includes(m)) rest = rest.split(m).join(" ");
      if (THAI.test(rest)) out.push({ text: t.trim().slice(0, 80), where: this.path(n.parentElement) });
    }
    // attributes a player can see or hear
    (root || document.body).querySelectorAll("[aria-label],[title],[placeholder]").forEach((el) => {
      // (round 3: a language named in itself -- the language choices; and
      // only what is on screen -- a hidden screen is written again when it opens)
      if (el.closest(".seg-lang, [data-lang-self], [lang=\"th\"]") || !this.visible(el)) return;
      ["aria-label", "title", "placeholder"].forEach((a) => {
        const v = el.getAttribute(a);
        if (!v || !THAI.test(v)) return;
        // (story round 12: a word's meaning in a tooltip is vocabulary, as in the text -- the chapter summary's word chips)
        let rest = v;
        for (const m of M) if (rest.includes(m)) rest = rest.split(m).join(" ");
        if (THAI.test(rest)) out.push({ text: a + "=" + v.slice(0, 60), where: this.path(el) });
      });
    });
    return out;
  },
  overflow(root) {
    const out = [], W = window.innerWidth, H = window.innerHeight;
    (root || document.body).querySelectorAll("*").forEach((el) => {
      if (el.closest("#touchcfg-capture") || el.tagName === "CANVAS" || !this.visible(el)) return;
      const hasText = Array.from(el.childNodes).some((c) => c.nodeType === 3 && c.nodeValue.trim());
      if (!hasText && !/^(BUTTON|LABEL|SELECT)$/.test(el.tagName)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const cs = getComputedStyle(el);
      // inside a scrolling panel, being below the fold is fine; sideways is not
      // (or any box that scrolls and is itself on the screen: what is below its fold can be scrolled to)
      const scroller = el.parentElement && (el.parentElement.closest(".screen, .overlay-panel, [class*='panel'], .shop-grid") || this.scrollParent(el));
      if (r.right > W + 1 || r.left < -1) out.push({ kind: "off-screen-x", text: (el.textContent || "").trim().slice(0, 50), where: this.path(el), r: [Math.round(r.left), Math.round(r.right)] });
      else if (!scroller && (r.bottom > H + 1 || r.top < -1)) out.push({ kind: "off-screen-y", text: (el.textContent || "").trim().slice(0, 50), where: this.path(el), r: [Math.round(r.top), Math.round(r.bottom)] });
      const clipsX = cs.overflowX !== "visible" || cs.textOverflow === "ellipsis";
      if (clipsX && el.scrollWidth > el.clientWidth + 1 && hasText) out.push({ kind: "clipped", text: (el.textContent || "").trim().slice(0, 50), where: this.path(el), sw: el.scrollWidth, cw: el.clientWidth });
      // above the top of a scrolled-to-the-top screen: no way to scroll to it
      const screen = el.closest(".screen");
      if (screen && screen.scrollTop === 0 && r.top < screen.getBoundingClientRect().top - 1) out.push({ kind: "unreachable-top", text: (el.textContent || "").trim().slice(0, 50), where: this.path(el), top: Math.round(r.top) });
      const clipsY = cs.overflowY === "hidden";
      if (clipsY && el.scrollHeight > el.clientHeight + 2 && hasText) out.push({ kind: "clipped-y", text: (el.textContent || "").trim().slice(0, 50), where: this.path(el), sh: el.scrollHeight, ch: el.clientHeight });
    });
    return out;
  },
  scrollParent(el) {
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (!/(auto|scroll)/.test(cs.overflowY) || e.scrollHeight <= e.clientHeight + 1) continue;
      const r = e.getBoundingClientRect();
      if (r.top >= -1 && r.bottom <= window.innerHeight + 1) return e;
    }
    return null;
  },
  path(el) {
    const bits = [];
    for (let e = el; e && e !== document.body && bits.length < 4; e = e.parentElement) {
      bits.unshift(e.id ? "#" + e.id : e.tagName.toLowerCase() + (e.classList[0] ? "." + e.classList[0] : ""));
      if (e.id) break;
    }
    return bits.join(" > ");
  },
  // how much visible text a step actually put in front of the checks (a step
  // that shows nothing would otherwise pass without testing anything)
  visibleTexts() {
    let n = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) if (t.nodeValue.trim() && t.parentElement && this.visible(t.parentElement)) n++;
    return n;
  },
  check(name) {
    const r = { name, texts: this.visibleTexts(), thai: this.thai(), overflow: this.overflow() };
    this.results.push(r);
    return r;
  },
  // A timer rather than requestAnimationFrame, which stops in a background
  // tab. 200 ms: the outgoing screen is hidden 150 ms after a switch
  // (UI.showScreen), and until then it would be measured along with the new one.
  frame() { return new Promise((res) => setTimeout(res, 200)); },

  // The tour: every screen, then a live run with each popup forced open.
  async run(opts) {
    opts = opts || {};
    const UI = G.UI, Game = G.Game, T = G.T;
    this.results = [];
    G._missingKeys = {};
    const realAlert = window.alert, realConfirm = window.confirm, realUpdate = Game.update;
    // (round 3) the tour in another UI language
    const prevLang = G.lang;
    if (opts.lang && opts.lang !== G.lang) await new Promise((res) => G.setUILang(opts.lang, { done: res }));
    const backup = JSON.stringify(G.save);   // the tour answers words and buys things; put the save back afterwards
    const dialogs = [];
    // Screens fade in and banners pop in with CSS animations, which stand still
    // in a background tab -- everything would be measured at opacity 0 and
    // pass. Pin every element to its settled, on-screen state instead.
    const freeze = document.createElement("style");
    freeze.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; }"
      + " .hud-purchase-banner:not(.hidden) { opacity: 1 !important; transform: translate(-50%, -50%) !important; }";
    document.head.appendChild(freeze);
    window.alert = (m) => { dialogs.push(String(m)); };
    window.confirm = (m) => { dialogs.push(String(m)); return false; };
    // (story round 12: opts.only -- only the steps whose name starts with it, e.g. "story:")
    const step = async (name, fn) => { if (opts.only && name.indexOf(opts.only) !== 0) return; try { await fn(); } catch (e) { this.results.push({ name, error: e.message }); return; } await this.frame(); this.check(name); };
    try {
      // (story round 12: { only: "story:" } skips the whole tour up to Story Mode's screens -- the code between its
      // steps leans on the steps before it)
      if (opts.only !== "story:") {
      await step("main menu", () => UI.goToMainMenu());
      await step("level select", () => Game.goToLevelSelect());
      // round 4: every card of the lobby, both tabs, and its back button in focus
      for (const m of G.Lobby.MODES) await step("lobby " + m.id, () => UI.goToMainMenu({ tab: m.tab, select: m.id }));
      await step("lobby back focused", () => { UI.goToMainMenu({ tab: "campaign", select: "school" }); G.Lobby.focusBack(true); });
      for (const d of ["pad", "touch", "kb"]) await step("lobby hints " + d, () => { G.Lobby.focusBack(false); G.Lobby.setDevice(d); });
      // new list, round 1: the new-version window
      await step("update window", () => { G.PWA.offer(); });
      G.PWA.later();
      // (new series, round 1, C) the boot screen and its update panels, the corner badge
      const U = G.Updater, keepU = { pending: U.pending, stage: U.stage, offline: U.offline, mismatch: U.mismatch };
      const fake = { version: "2099.12.31-2359", build: 1, files: { "index.html": { size: 2400000, hash: "x" } }, changes: [{ c: "", s: "A very long change note that goes on and on to see that the list wraps and scrolls inside its box without spilling out of the panel" }, { c: "", s: "Second change" }, { c: "", s: "Third change" }, { c: "", s: "Fourth change" }, { c: "", s: "Fifth change" }] };
      await step("boot: checking for updates", () => { document.getElementById("loading-overlay").classList.remove("hidden"); U.panel("boot-main"); U.setStatus(T("boot.checking"), null); });
      await step("boot: Update Available", () => { U.pending = fake; U.showUpdate(); });
      await step("boot: downloading", () => { U.panel("boot-update"); document.getElementById("btn-update-go").classList.add("hidden"); document.getElementById("upd-progress").classList.remove("hidden"); document.getElementById("upd-fill").style.transform = "scaleX(0.45)"; document.getElementById("upd-pct").textContent = T("update.downloading", { p: 45 }); });
      await step("boot: update complete", () => { document.getElementById("upd-pct").textContent = T("update.done"); });
      await step("boot: update failed", () => { U.panel("boot-failed"); document.getElementById("upd-error").textContent = T("update.failedText"); });
      await step("badge: old version", () => { U.panel("boot-main"); document.getElementById("loading-overlay").classList.add("hidden"); G.Modal.reset(); U.mismatch = true; U.badge(); });
      await step("badge: offline", () => { U.mismatch = false; U.offline = true; U.badge(); });
      Object.assign(U, keepU); U.badge(); document.getElementById("btn-update-go").classList.remove("hidden"); document.getElementById("upd-progress").classList.add("hidden");
      await step("how to play", () => UI.showScreen("screen-howtoplay"));
      // (new series, round 2, F) every category of the Settings page; the
      // Learning Style's own rows; the manual screen-edge margin; the privacy policy
      for (const c of ["graphics", "audio", "controls", "gameplay", "language", "accessibility", "account", "data", "help", "about"]) await step("settings: " + c, () => { UI._settingsReturn = "screen-mainmenu"; UI.renderSettings(); UI.showScreen("screen-settings"); G.SettingsUI.select(c); });
      const keepStyle = G.save.settings.campaignStyle, keepSafe = G.save.settings.safeArea;
      await step("settings: gameplay, your own Learning Style", () => { G.SettingsUI.select("gameplay"); document.querySelector('#set-campstyle [data-v="custom"]').click(); });
      await step("settings: graphics, manual margin", () => { G.SettingsUI.select("graphics"); document.querySelector('#set-safearea [data-v="manual"]').click(); });
      G.save.settings.campaignStyle = keepStyle; G.save.settings.safeArea = keepSafe; G.applySafeArea();
      await step("settings: privacy policy", () => { G.SettingsUI.select("about"); G.SettingsUI.openPrivacy(); });
      G.SettingsUI.closePrivacy();
      // (expansion, round 1) the windows of Settings > Data, and the Main Menu's word about a backup
      await step("data: import preview", () => { G.SettingsUI.select("data"); G.DataUI.askImport({ save: G.save, exportedAt: new Date().toISOString(), summary: G.saveSummary(G.save) }); });
      await step("data: reset", () => G.DataUI.askReset());
      await step("data: restore", () => G.DataUI.askRestore({ id: Date.now(), reason: "migration", summary: G.saveSummary(G.save) }));
      await step("data: a file ready", () => G.DataUI.askTap({ name: "x", text: "" }));
      await step("data: not readable", () => G.DataUI.askFailed({ raw: "x", why: T("save.errCorrupt") }));
      await step("data: done", () => G.Dialog.open({ icon: "✅", title: T("data.doneTitle"), text: T("data.done.restore"), buttons: [{ label: T("data.restart"), primary: true, cancel: true }] }));
      G.Dialog.close();
      await step("main menu: the word about a backup", () => { G.DataUI._nudged = true; G.MainMenu.show(); });
      G.DataUI.closeNudge();
      // (visual series, round 1, E4) the brightness calibration window
      if (G.BrightnessCal) {
        const keepB = G.save.settings.brightness, keepSet = G.save.settings.brightnessSet;
        await step("brightness calibration", () => { G.SettingsUI.select("graphics"); G.BrightnessCal.open("settings"); });
        G.BrightnessCal.ok();
        G.save.settings.brightness = keepB; G.save.settings.brightnessSet = keepSet;
        if (G.Visuals && G.Visuals.ready) G.Visuals.applyGrade(G.Visuals.theme);
      }
      // (D) the Loading screen -- words over the heads, a tip, then the Word of
      // the Day
      await step("loading screen", () => { UI.goToMainMenu(); document.getElementById("loading-overlay").classList.remove("hidden"); U.panel("boot-main"); G.Boot.active = true; G.Boot.placeWords(); G.Boot.showWord = false; G.Boot.tip(); G.Boot.update(); });
      await step("loading: word of the day", () => { G.Boot.showWord = true; G.Boot.tip(); });
      await new Promise((r) => setTimeout(r, 300));
      G.Boot.finish(); document.getElementById("loading-overlay").classList.add("hidden");
      // (overhaul, round 5) the Main Menu in the Start screen's place, its Sign In
      await step("home menu", () => { G.MainMenu.show(); });
      await step("home menu: sign in", () => { document.getElementById("home-signin").click(); });
      G.Dialog.close(); G.UI.menuOrigin = "lobby";
      for (const c of ["level1", "daily", "endless"]) await step("leaderboard " + c, () => { UI.renderLeaderboard(c); UI.showScreen("screen-leaderboard"); });
      await step("achievements", () => { UI.renderAchievements(); UI.showScreen("screen-achievements"); });
      for (const l of [1, 2, 3]) await step("word log " + l, () => { UI._logReturnScreen = "screen-mainmenu"; UI.renderVocabLog(l); UI.showScreen("screen-vocablog"); });
      // (expansion, round 3) every gun met: a Stat Card each
      const met0 = G.save.unlockedWeapons;
      G.save.unlockedWeapons = Object.keys(G.WEAPON_DEFS);
      for (const l of [1, 2, 3]) await step("armory " + l, () => { UI._logReturnScreen = "screen-mainmenu"; UI.renderWeaponLog(l); UI.showScreen("screen-weaponlog"); });
      G.save.unlockedWeapons = met0;
      await step("import", () => { UI.openImport("screen-mainmenu"); UI.renderImportPreview(G.WORDS_LEVEL_1.slice(0, 60)); });
      await step("import (empty preview)", () => UI.renderImportPreview([]));
      // (vocabulary series, round 4: Practice Mode is js/practice.js)
      await step("practice setup", () => Game.goToPracticeSetup());
      await step("practice question", () => { G.Practice.f = { mode: "classic", clue: "thai", answer: "shoot", src: "level2", topic: "", boxes: [], wrong: false }; G.Practice.start(); });
      await step("practice feedback", () => G.Practice.answerAs(false));
      await step("practice closed", () => { G.Practice.active = false; clearTimeout(G.Practice._t); G.Modal.reset(); UI.goToMainMenu(); });

      // ---- a live run ----
      const tutorial = G.save.tutorialDone, seen = G.save.tutorialSeen;
      // the game loop would clear a forced prompt/boss bar on its next tick
      Game.update = function () {};
      await step("hud", () => { Game.startLevel(1); Game.player.hp = Game.player.maxHp = 1e9; Game.state = "GAMEPLAY"; UI.setHudVisible(true); UI.showScreen(null); UI.updateHud(Game.buildHudState()); });
      for (const st of G.Tutorial.STEPS) await step("tutorial " + st.id, () => G.Tutorial.show(st));
      G.Tutorial.hide();
      const longest = Object.values(G.WEAPON_DEFS).sort((a, b) => b.name.length - a.name.length)[0];
      const prompts = {
        interact: T("hud.interact"), door: T("prompt.wordDoor"), button: T("prompt.button"), crate: T("prompt.crate"),
        trap: T("prompt.trap"), hatch: T("prompt.hatch"), open: T("prompt.doorOpen"), close: T("prompt.doorClose"),
        mystery: T("prompt.mystery", { cost: G.MYSTERY_BOX_COST }) + T("prompt.notEnough"),
        wallgun: T("prompt.wallGun", { name: longest.name, price: longest.price, weight: G.weightClass(longest).label, short: T("prompt.notEnough") }),
      };
      for (const k in prompts) await step("prompt " + k, () => UI.setInteractPrompt(true, prompts[k]));
      UI.setInteractPrompt(false);
      const banners = [
        [T("banner.objectivesLeft"), T("banner.objectivesLeftText")], [T("banner.noMoney"), T("banner.noMoneyText", { cost: 1000, have: 250 })],
        [T("banner.upstairs"), T("banner.upstairsText", { n: 20 })], [T("banner.explored"), T("banner.exploredText", { n: 6 })],
        [T("banner.key"), T("banner.keyText", { k: 2, n: 3 })], [T("banner.allObjectives"), T("banner.clearThisWave")],
        [T("banner.allObjectives"), T("banner.surviveAll")], [T("save.persistFailTitle"), T("save.persistFailText")], [longest.name],
      ];
      for (const b of banners) await step("banner " + b[0], () => UI.flashPurchaseBanner(b[0], b[1]));
      for (const a of G.ACHIEVEMENTS) {
        const had = G.save.achievements[a.id];
        await step("achievement " + a.id, () => UI.showAchievementToast(a.id));
        G.save.achievements[a.id] = had;
      }
      await step("hud hint perk + combo", () => { Game.player.perks.perk_hint = 1; Game.player.combo = 12; UI.updateHud(Game.buildHudState()); });
      await step("hud overtime", () => { Game.wave = Game.level.waves + 1; UI.updateHud(Game.buildHudState()); Game.wave = 1; });
      // (overhaul, round 3) the line over the crosshair, and three captions (the longest names)
      await step("hud: no spare ammo + captions", () => {
        UI.hudNote(T("hud.noReserve"), 30);
        const C = G.Captions, keep = C.force;
        C.force = true; C.clear();
        const names = Object.values(C.KEYS).filter((n, i, a) => a.indexOf(n) === i).sort((a, b) => T("cap." + b).length - T("cap." + a).length).slice(0, 3);
        names.forEach((n, i) => C.show(n, C.ARROWS[i * 3]));
        C.force = keep;
      });
      UI.hudNote(null); if (G.Captions) G.Captions.clear();
      // (overhaul, round 7) the card under the word box while shooting: the longest meanings
      const longPairs = G.WORDS_LEVEL_1.slice().sort((a, b) => b[1].length - a[1].length);
      await step("explanation card (a wrong shot)", () => G.ExplainCard.show(G.Explain.build({ pair: longPairs[0], picked: longPairs[1], type: "th2en", right: false })));
      await step("explanation card (a right shot)", () => G.ExplainCard.show(G.Explain.build({ pair: longPairs[0], type: "th2en", right: true })));
      await step("explanation card gone", () => G.ExplainCard.hide());
      await step("challenge door", () => Game.startWordChallenge(T("challenge.door"), () => {}, () => {}));
      await step("challenge (answered)", () => Game.answerChallenge(0));
      // (vocabulary series, round 3: a wrong answer shows the word until Continue)
      await step("challenge (reveal closed)", () => Game.closeChallengeReveal());
      // round 2: the boss bar with the longest name and title, the boss's
      // question, the title card of every cutscene
      const longBoss = G.BOSS_DEFS.slice().sort((a, b) => G.Bosses.label(b).length - G.Bosses.label(a).length)[0];
      await step("boss bar", () => { UI.setBossBar(true, G.Bosses.label(longBoss), 64, true); UI.updateHud(Game.buildHudState()); });
      // (newer list, round 2) phase 3, and the longest line under the bar:
      // every move's hint, and Multiple Choice's question with the longest meaning
      const hints = Object.keys(G.STRINGS.en).filter((k) => /^boss\.move\.\w+\.(hint2?|broken)$/.test(k)).map((k) => T(k));
      const longMeaning = G.WORDS_LEVEL_3.slice().sort((a, b) => b[1].length - a[1].length)[0][1];
      hints.push(T("boss.move.choice.prompt", { th: longMeaning }));
      const longHint = hints.sort((a, b) => b.length - a.length)[0];
      await step("boss bar: phase 3, the longest hint", () => { UI.setBossBar(true, G.Bosses.label(longBoss), 25, false, 3); UI.setBossHint(longHint, 30); UI.updateHud(Game.buildHudState()); });
      await step("boss bar: Multiple Choice's question", () => { UI.setBossHint(T("boss.move.choice.prompt", { th: longMeaning }), 30); });
      UI.setBossBar(false);
      await step("boss question", () => Game.startWordChallenge(T("challenge.boss"), () => {}, () => {}, { pair: G.WORDS_LEVEL_3.slice().sort((a, b) => b[1].length - a[1].length)[0], time: 10, boss: true }));
      await step("boss question (answered)", () => Game.answerChallenge(0));
      await step("boss question (reveal closed)", () => Game.closeChallengeReveal());
      for (const d of G.BOSS_DEFS) {
        await step("cutscene card " + d.id, () => {
          G.Cutscene.ensure();
          const E = G.Cutscene.el;
          E.wave.textContent = T("cine.wave", { n: 20 }); E.name.textContent = T("boss." + d.id + ".name");
          E.title.textContent = T("boss.the", { w: d.word }); E.thai.textContent = G.Bosses.thai(d);
          document.body.classList.add("cine-on"); E.card.classList.add("show");
        });
      }
      document.body.classList.remove("cine-on"); G.Cutscene.el.card.classList.remove("show");
      await step("pause", () => { Game.state = "GAMEPLAY"; Game.pause(); });
      await step("pause settings: gameplay (Learning Style locked)", () => { UI._settingsReturn = "screen-pause"; UI.renderSettings(); UI.showScreen("screen-settings"); G.SettingsUI.select("gameplay"); });
      await step("pause settings: language", () => G.SettingsUI.select("language"));
      await step("resume", () => { UI.showScreen("screen-pause"); Game.resume(); });
      await step("shop", () => { Game._waveBonus = 300; G.save.tutorialDone = false; G.save.tutorialSeen = {}; Game.player.money = 99999; Game.openShop(); });
      await step("shop (maxed)", () => { Game.player.perks.perk_speed = 3; UI.renderShop(); });
      // new list, round 1: the shop's clock in its last seconds, and with no limit
      await step("shop (last 10 s)", () => UI.updateShopTimer(7.2, 45));
      await step("shop (no limit)", () => UI.updateShopTimer(Infinity, 0));
      Game.leaveShop();
      // round 1: every perk owned (HUD icons, pause list), a full loadout of
      // six, the Inventory Full window, a gun on the floor
      await step("hud: all perks + 6 slots", () => {
        Game.update = function () {};
        G.PERKS.forEach((d) => { while (!G.Perks.maxed(d.id)) G.Perks.apply(d.id, Game); });
        Object.values(G.WEAPON_DEFS).filter((w) => w.id !== "pistol" && !w.boxOnly).slice(0, 5).forEach((w) => G.Loadout.offer(Game, w.id, { source: "crate" }));
        Game.targetPair = G.WORDS_LEVEL_1.slice().sort((a, b) => b[1].length - a[1].length)[0];
        UI.updateHud(Game.buildHudState());
      });
      await step("pause: perks", () => { Game.state = "GAMEPLAY"; Game.pause(); const b = document.querySelector("#pause-perks .pause-perk:last-child"); b && b.click(); });
      await step("inventory full", () => {
        Game.resume();
        const longest = Object.values(G.WEAPON_DEFS).filter((w) => !Game.player.gunSlots.includes(w.id)).sort((a, b) => b.name.length - a.name.length)[0];
        G.Loadout.offer(Game, longest.id, { source: "mystery", dropPos: Game.yawObject.position.clone() });
      });
      await step("inventory: kept -> floor gun prompt", () => {
        G.Loadout.keep();
        const fg = Game.floorGuns[Game.floorGuns.length - 1];
        Game.yawObject.position.x = fg.mesh.position.x; Game.yawObject.position.z = fg.mesh.position.z + 0.4;
        Game.updateInteractRay();
      });
      await step("shop with perks", () => { Game._interest = 250; Game._waveBonus = 500; Game.player.money = 12345; Game.openShop(); });
      Game.leaveShop();
      await step("wall gun card", () => { UI.showScreen(null); UI.setHudVisible(true); G.StatCard.showHud(longest); });
      G.StatCard.hideHud();
      await step("crate", () => UI.showCrateScreen("secret", longest));
      const hand = Object.values(G.WEAPON_DEFS).slice(0, 6).map((d, i) => Object.assign({}, d, { boxTier: i === 2 ? "elite" : "normal" }));
      await step("mystery pick", () => UI.showMysteryCards(hand, () => {}));
      await step("mystery reveal", () => UI.revealMysteryCards(hand, 2));
      G.Modal.reset(); Game.state = "GAMEPLAY";
      const stats = { score: 123456, wave: 12, correct: 88, wrong: 17, money: 45678, bosses: [{ id: longBoss.id, wave: 5 }, { id: "void", wave: 10 }, { id: "examiner", wave: 15 }, { id: "headmaster", wave: 20 }] };
      const wrong = {}; G.WORDS_LEVEL_3.slice(0, 8).forEach((p, i) => { wrong[p[0]] = { meaning: p[1], count: 9 - i }; });
      await step("game over", () => { UI.renderResultScreen("lose", stats, wrong); if (G.Checkpoint) G.Checkpoint.onGameOver(Game); UI.showScreen("screen-gameover"); });
      await step("victory", () => { UI.renderResultScreen("win", stats, {}); UI.showScreen("screen-victory"); });
      await step("touch editor", () => { Game.quitToMainMenu(); G.TouchCfg.openEditor(); });
      for (const id of G.TouchCfg.IDS) await step("touch editor: " + id, () => G.TouchCfg.select(id));
      await step("touch editor collapsed", () => document.getElementById("touchcfg-collapse").click());
      document.getElementById("touchcfg-collapse").click();
      await step("touch editor reset confirm", () => document.getElementById("touchcfg-reset").click());
      G.TouchCfg.closeEditor();
      G.save.tutorialDone = tutorial; G.save.tutorialSeen = seen;
      await step("back to menu", () => Game.quitToMainMenu());
      // round 3: the Notes Journal (none kept, some kept, every level), the
      // reader with the longest note, the third-floor and reward prompts
      await step("journal (empty)", () => { G.save.notes = { level1: [], level2: [], level3: [] }; UI.openJournal("screen-mainmenu", "level1"); });
      await step("journal (kept)", () => { G.save.notes.level1 = G.NOTES.level1.slice(0, 13).map((n) => n.id); UI.renderJournal(); });
      await step("journal (hospital)", () => { UI._journalLevel = "level2"; UI.renderJournal(); });
      const longNote = G.NOTES.level1.slice().sort((a, b) => b.text.length - a.text.length)[0];
      await step("note reader (longest)", () => { UI._journalLevel = "level1"; G.Notes.open(longNote, { fromJournal: true, back: "screen-journal" }); });
      await step("note reader (A1)", () => { G.Notes.close(); G.Notes.open(G.NOTES.level1[0], { fromJournal: false }); });
      G.Notes.close(); G.Modal.reset();
      // round 2: the Boss Codex, none met, some met, every one met, and the
      // card of the boss with the longest text
      const bossSave = JSON.parse(JSON.stringify(G.save.bosses));
      await step("codex (none met)", () => { G.save.bosses = { seen: {}, defeated: {} }; UI.openCodex("screen-mainmenu"); });
      await step("codex (some met)", () => { G.save.bosses = { seen: { gravedigger: 2, eye: 1, examiner: 1 }, defeated: { gravedigger: 1 } }; UI.renderCodex(); });
      await step("codex (all met)", () => { G.BOSS_DEFS.forEach((d) => { G.save.bosses.seen[d.id] = 3; G.save.bosses.defeated[d.id] = 2; }); UI.renderCodex(); });
      // (the card with the most to say: all three moves, newer list round 2)
      const say = (d) => UI.codexMoves(d).map((m) => m.name + m.desc + m.counter).join("").length;
      const wordy = G.BOSS_DEFS.slice().sort((a, b) => say(b) - say(a))[0];
      await step("codex card", () => UI.openCodexDetail(wordy.id));
      UI.closeCodexDetail();
      G.save.bosses = bossSave;
      await step("r3 run hud", () => { Game.update = function () {}; Game.startLevel(1); Game.state = "GAMEPLAY"; UI.setHudVisible(true); UI.showScreen(null); UI.updateHud(Game.buildHudState()); });
      const r3prompts = [T("prompt.note", { key: "E" }), Game.thirdFloorStatus(), T("prompt.safe", { key: "E" }), T("prompt.trophy", { key: "E" }), T("prompt.coffee", { key: "E" }), T("prompt.radio", { key: "E" })];
      for (const pr of r3prompts) await step("prompt " + pr.slice(0, 18), () => UI.setInteractPrompt(true, pr));
      UI.setInteractPrompt(false);
      const r3banners = [[T("notes.kept"), T("notes.keptText", { n: 13, total: 20 })], [T("banner.thirdFloor"), T("banner.thirdFloorText")], [T("banner.gate3Locked"), Game.thirdFloorStatus()],
        [T("banner.coffee"), T("banner.coffeeText", { perk: G.Perks.name("second_life"), lvl: 1 })], [T("banner.radio"), T("banner.radioText", { n: 7 })], [T("banner.trophy"), T("banner.trophyText", { n: 1500 })]];
      for (const b of r3banners) await step("banner " + b[0], () => UI.flashPurchaseBanner(b[0], b[1]));
      await step("pause (journal button)", () => { Game.pause(); });
      await step("back to menu (r3)", () => Game.quitToMainMenu());
      // ---- round 3 of the new series: abilities, the third floor, the checkpoint ----
      const AB = G.Abilities, F3 = G.Floor3, CP = G.Checkpoint;
      const wordiest = G.ABILITIES.slice().sort((a, b) => (AB.name(b.id) + AB.desc(b.id)).length - (AB.name(a.id) + AB.desc(a.id)).length).map((a) => a.id);
      const longNames = G.ABILITIES.slice().sort((a, b) => AB.name(b.id).length - AB.name(a.id).length).map((a) => a.id);
      await step("hive (hidden)", () => { Game.update = function () {}; Game.startLevel(1); Game.state = "GAMEPLAY"; UI.setHudVisible(true); AB.resetRun(); AB.bag = wordiest.slice(0, 5).concat(AB.bag.filter((id) => !wordiest.slice(0, 5).includes(id))); AB.offer(Game, () => {}); });
      await step("hive (picked, all shown)", () => { UI.hivePick(0); UI.hiveFinishReveal(); });
      await step("hive (another looked at)", () => UI.hiveShow(3));
      await step("hive (four held: swap or keep)", () => { UI.hiveClose(); AB.slots = longNames.slice(0, 4).map((id) => ({ id, cd: 0 })); AB.offer(Game, () => {}); UI.hivePick(1); UI.hiveFinishReveal(); });
      await step("hive closed", () => UI.hiveClose(null, true));
      await step("hud: four abilities, cooling and live", () => {
        UI.showScreen(null);
        const four = longNames.filter((id) => id !== "barrier").slice(0, 3);
        four.splice(2, 0, "barrier");
        AB.slots = four.map((id, i) => ({ id, cd: i === 1 ? 12.4 : 0 }));
        AB.fx.barrier = 3;                                   // (one running: it glows)
        AB.update(Game, 0); UI.updateHud(Game.buildHudState());
      });
      await step("hud: abilities with a controller", () => { G.Input.padActive = true; UI.updateAbilityBar(Game, true); });
      await step("hud: ability refused", () => { G.Input.padActive = false; UI.updateAbilityBar(Game, true); UI.flashAbilityNote(T("ability.noTarget.freeze")); });
      await step("hud: whisper", () => { Game.spawnZombieAt("normal", new THREE.Vector3(0, 0, 40)); AB.fx.whisper = 5; UI.updateHud(Game.buildHudState()); });
      await step("hud: the third floor's chip", () => { AB.fx.whisper = 0; F3.s.spawned = true; F3.s.lockLeft = 27; F3._hudSig = null; F3.hud(Game); });
      const f3prompts = [T("prompt.gate3Card", { d: 4 }), T("prompt.gate3Jammed", { s: 30 }), T("prompt.gate3Lock", { key: "E", n: 3, s: 15 })];
      for (const pr of f3prompts) await step("prompt " + pr.slice(0, 24), () => UI.setInteractPrompt(true, pr));
      UI.setInteractPrompt(false);
      const f3banners = [[T("banner.keycard"), T("banner.keycardText")], [T("banner.keycardTaken"), T("banner.keycardTakenText")], [T("banner.lockJammed"), T("banner.lockFail", { s: 30 })],
        [T("banner.lockJammed"), T("banner.lockJammedText", { s: 30 })], [T("banner.gate3Locked"), T("banner.gate3Need", { d: 4 })], [T("banner.arenaAmmo"), T("banner.arenaAmmoText")]];
      for (const b of f3banners) await step("banner " + b[1].slice(0, 20), () => UI.flashPurchaseBanner(b[0], b[1]));
      await step("lock question", () => Game.startWordChallenge(T("challenge.lock", { i: 2, n: 3 }), () => {}, () => {}, { pair: G.WORDS_LEVEL_1.slice().sort((a, b) => b[1].length - a[1].length)[0], time: 15 }));
      await step("lock question (answered)", () => Game.answerChallenge(0));
      await step("lock question (reveal closed)", () => Game.closeChallengeReveal());
      await step("checkpoint saved", () => { Game.wave = 10; CP.save(Game); Game.wave = 11; });
      await step("pause: abilities, 3rd floor, checkpoint", () => {
        Game.wave = 12; F3.s.spawned = true; F3.s.taken = false; F3.s.lockLeft = 0; Game.state = "GAMEPLAY"; Game.paused = false; G.Modal.reset(); Game.pause();
        const b = document.querySelector("#pause-abilities .pause-ab"); if (b) b.click();
      });
      await step("game over: continue / restart", () => { Game.state = "GAME_OVER"; UI.renderResultScreen("lose", { score: 12345, wave: 12, correct: 88, wrong: 9, money: 3000, bosses: [] }, {}); CP.onGameOver(Game); UI.showScreen("screen-gameover"); });
      await step("leaderboard: a continued run", () => { G.save.leaderboards.level1 = [{ score: 99999, date: "2026-09-28", meta: "continued" }, { score: 5000, date: "2026-09-27", meta: "" }]; UI.renderLeaderboard("level1"); UI.showScreen("screen-leaderboard"); });
      await step("lobby: continue a checkpoint", () => { Game.quitToMainMenu(); UI.goToMainMenu({ tab: "campaign", select: "school" }); });
      await step("dialog: continue or new run", () => CP.chooseRun(1));
      await step("dialog: delete the checkpoint?", () => { G.Dialog.close(); CP.confirmDelete(1, () => {}); });
      await step("dialog closed", () => G.Dialog.close());
      // ---- newer series, round 1: the end-of-wave quiz, HUD sizes, touch look sensitivity ----
      const longMeanings = G.WORDS_LEVEL_1.slice().sort((a, b) => b[1].length - a[1].length).slice(0, 6).map((p) => p.slice());
      // (overhaul, round 7: an answer is explained -- a wrong one waits for Continue)
      const allWrong = () => { let n = 0; while (G.Quiz.stage !== "result" && n++ < 30) { if (G.Quiz.stage === "question") { const q = G.Quiz.qs[G.Quiz.i]; G.Quiz.answer((q.answer + 1) % 4); } else if (G.Quiz.stage === "feedback") G.Quiz.next(); } };
      await step("quiz: a Thai meaning", () => { Game.update = function () {}; Game.startLevel(1); Game.state = "GAMEPLAY"; UI.setHudVisible(true); Game.waveWords = longMeanings; Game.waveMissed = new Set(); G.Quiz.open(Game, () => {}); });
      await step("quiz: answered wrong", () => { const q = G.Quiz.qs[0]; G.Quiz.answer((q.answer + 1) % 4); });
      await step("quiz: the explanation in full (More)", () => G.ExplainView.key(G.Quiz.xv, { code: "KeyM" }));
      await step("quiz: an English word, Thai choices", () => G.Quiz.next());
      await step("quiz: out of time", () => G.Quiz.update(99));
      await step("quiz: failed, the words explained", () => allWrong());
      await step("quiz: passed, no mistakes", () => { G.Quiz.close(); G.Quiz.open(Game, () => {}); let n = 0; while (G.Quiz.stage !== "result" && n++ < 30) { if (G.Quiz.stage === "question") G.Quiz.answer(G.Quiz.qs[G.Quiz.i].answer); else if (G.Quiz.stage === "feedback") G.Quiz.next(); } });
      await step("quiz closed", () => G.Quiz.close());
      await step("settings: touch look sensitivities, HUD size", () => { Game.quitToMainMenu(); UI._settingsReturn = "screen-mainmenu"; UI.renderSettings(); UI.showScreen("screen-settings"); G.SettingsUI.select("controls"); });
      await step("hud sizes editor", () => G.HudCfg.openEditor());
      await step("hud sizes at 150%", () => { G.HudCfg.PARTS.concat("all").forEach((p) => G.HudCfg.set(p, 1.5)); G.HudCfg.renderPanel(); });
      await step("hud sizes at 50%", () => { G.HudCfg.PARTS.concat("all").forEach((p) => G.HudCfg.set(p, 0.5)); G.HudCfg.renderPanel(); });
      await step("hud sizes closed", () => { G.HudCfg.reset(); G.HudCfg.closeEditor(); });
      // Custom Vocabulary: the page, an error, a warning, a long list, edit mode
      const thaiWord = G.WORDS_LEVEL_2[3][1];
      await step("custom vocab", () => {
        G.save.customWords = { level1: [], level2: [], level3: [] };
        ["Serendipity", "Ephemeral", "Wherewithal", "Quintessential", "Juxtaposition", "Idiosyncrasy"].forEach((w, i) => G.CustomVocab.save(w, G.WORDS_LEVEL_3[i][1] + " " + G.WORDS_LEVEL_3[i + 20][1], "level1"));
        G.CustomVocabUI.open("screen-mainmenu");
      });
      await step("custom vocab: duplicate error", () => { document.getElementById("cv-en").value = "Abandon"; document.getElementById("cv-th").value = thaiWord; G.CustomVocabUI.submit(); });
      await step("custom vocab: details open, word-family error", () => {
        G.CustomVocabUI.showExtra(true);
        document.getElementById("cv-def").value = "the art of persuading people through speech and writing in public";
        document.getElementById("cv-syn").value = "oratory, eloquence, persuasion";
        document.getElementById("cv-topic").value = "Urban Life & Transport";
        document.getElementById("cv-en").value = "analysis"; document.getElementById("cv-th").value = thaiWord; G.CustomVocabUI.submit();
      });
      await step("custom vocab: same-meaning warning", () => { document.getElementById("cv-en").value = "Forsake"; document.getElementById("cv-th").value = G.WORDS_LEVEL_1[0][1]; document.getElementById("cv-level").value = "level1"; G.CustomVocabUI.submit(); });
      await step("custom vocab: edit + delete armed", () => { G.CustomVocabUI.startEdit("level1", 2); document.querySelector("#cv-list button[data-act=del]").click(); });
      await step("import: into a level, summary", () => {
        UI.openImport("screen-customvocab", "level2");
        UI._pendingImport = { name: "t", words: [["Ubiquitous", thaiWord], ["abandon", thaiWord], ["bad1", thaiWord], ["Serendipity", thaiWord]] };
        UI.el("btn-import-save").disabled = false;
        UI.saveImportedSet();
      });
      // ---- vocabulary series, round 2: Daily Review, Learning Modes, the spelling bar, Spell to Reload ----
      const mode0 = G.Input.mode;
      const byId = (id) => { const e = G.WordBank.byId(id); const p = [e.headword, e.thai]; p.id = e.id; return p; };
      const longThai = G.WORDS_LEVEL_1.slice().sort((a, b) => b[1].length - a[1].length)[0];
      const longEn = G.WordBank.entries().slice().sort((a, b) => b.headword.length - a.headword.length)[0];
      const longPair = [longEn.headword, longThai[1]];
      await step("lobby: Daily Review (words due)", () => {
        G.save.learn = G.Learning.normalize({});
        G.WORDS_LEVEL_1.slice(0, 12).forEach((p) => { G.save.learn.srs[G.wordKey(p)] = { b: 2, due: G.Clock.today(), last: 0, n: 1, lapses: 0 }; });
        UI.goToMainMenu({ tab: "training", select: "review" });
      });
      await step("lobby: Learning Modes", () => UI.goToMainMenu({ tab: "training", select: "learn" }));
      await step("daily review: all reviewed", () => { G.save.learn = G.Learning.normalize({}); G.Study.openDaily(); });
      await step("learning modes window", () => { G.Dialog.close(); G.Study.openPicker(); });
      await step("spelling intro (keyboard)", () => { G.Study.closePicker(); G.Study.openIntro("keys", () => {}); });
      await step("spelling intro (touch)", () => G.Study.openIntro("touch", () => {}));
      await step("spelling intro (controller)", () => G.Study.openIntro("pad", () => {}));
      await step("spelling run: the bar", () => {
        document.getElementById("study-intro").classList.add("hidden"); G.Modal.reset();
        G.save.learnSeen = { intro_keys: true, intro_touch: true, intro_pad: true };
        G.Study.launch(G.Study.learn("spelling", 1));
        Game.update = function () {};
        Game.spawnZombieAt("normal", Game.yawObject.position.clone().add(new THREE.Vector3(0, -1.7, -8)));
        G.Spell.update(Game, 0.05); UI.updateHud(Game.buildHudState());
      });
      await step("spelling run: the longest word, the longest clue", () => G.Spell.pad.setWord(longPair, longPair[1], true));
      await step("spelling run: a misspelling marked, with its note", () => { const a = byId("accommodate"); G.Spell.pad.setWord(a, a[1]); G.Spell.pad.showFeedback("accomodate", a[0], G.Spell.tipFor("accomodate", a)); });
      await step("spelling run: no zombie carries it", () => { G.Spell.pad.clearFeedback(); G.Spell.pad.note = T("spell.noMatch", { w: "qqqqqqqqqqqqqqq" }); G.Spell.pad.render(); });
      await step("spelling run: letter tiles (touch)", () => { G.Spell.pad.note = ""; G.Input.mode = "touch"; UI.applyControlMode(); G.Spell.update(Game, 0.05); G.Spell.pad.setWord(longPair, longPair[1]); });
      await step("spelling run: tiles marked wrong", () => G.Spell.pad.showFeedback(longPair[0].slice(0, -2) + "qq", longPair[0], ""));
      await step("banner: too slow", () => UI.flashPurchaseBanner(T("study.bitten"), T("study.bittenBack", { w: longPair[0], m: longPair[1] })));
      await step("banner: a look-alike shot", () => { const y = byId("considerable"), c = G.WordBank.confusable("considerate"), x = [c.headword, c.thai]; UI.flashPurchaseBanner(T("learn.lookAlikeTitle", { x: x[0] }), T("learn.lookAlikeText", { x: x[0], xm: x[1], y: y[0], ym: y[1] })); });
      await step("study results", () => {
        G.Input.mode = mode0; UI.applyControlMode();
        const s = Game.study;
        s.cards.slice(0, 3).forEach((p, i) => { s.done[G.wordKey(p)] = i === 0 ? "right" : "wrong"; });
        s.answered = 3; s.right = 1; Game.player.score = 1234;
        G.Study.finish(Game, "done");
      });
      await step("spell to reload", () => {
        G.Study.closeResult(); Game.quitToMainMenu();
        G.save.settings.spellReload = true;
        Game.startLevel(1); Game.update = function () {}; Game.state = "GAMEPLAY";
        Game.player.ammo.pistol.mag = 1; Game.reload();
      });
      await step("spell to reload: wrong", () => G.SpellReload.submit("qqqqqqqq"));
      await step("spell to reload (touch)", () => { G.SpellReload.finish(); G.Input.mode = "touch"; Game.player.ammo.pistol.mag = 1; Game.reload(); });
      await step("word log: memory boxes, confused pairs", () => {
        G.SpellReload.finish(); G.Input.mode = mode0; G.save.settings.spellReload = false; Game.quitToMainMenu();
        const y = byId("affect");
        G.save.learn.srs[G.wordKey(y)] = { b: 6, due: G.Clock.today() + 45, last: 0, n: 9, lapses: 1 };
        G.SRS.noteConfusion(y, byId("effect")); G.SRS.noteConfusion(y, longPair);
        UI._logReturnScreen = "screen-mainmenu"; UI.renderVocabLog(1); UI.showScreen("screen-vocablog");
      });
      await step("settings: Spell to Reload", () => { UI._settingsReturn = "screen-mainmenu"; UI.renderSettings(); UI.showScreen("screen-settings"); G.SettingsUI.select("gameplay"); });
      // ---- vocabulary series, round 3: the English clues, the eight kinds of question, the card ----
      const longDef = G.WordBank.entries().slice().sort((a, b) => b.definition.length - a.definition.length)[0];
      const longEx = G.WordBank.entries().slice().sort((a, b) => b.examples[0].length - a.examples[0].length)[0];
      const seenAll = { intro_keys: true, intro_touch: true, intro_pad: true, mode_paraphrase: true, mode_listening: true, mode_dictation: true, mode_context: true, mode_adaptive: true };
      for (const preset of ["paraphrase", "listening", "dictation", "context"]) {
        await step("mode intro: " + preset, () => { G.Modal.reset(); G.save.learnSeen = {}; G.Study.openIntro("keys", () => {}, { spell: preset === "dictation", preset }); });
      }
      const modeRun = (preset, word, clue, answer) => {
        document.getElementById("study-intro").classList.add("hidden"); G.Modal.reset();
        if (Game.state !== "MENU") Game.quitToMainMenu();
        G.save.learnSeen = seenAll;
        G.Study.launch(G.Study.learn(preset, 1));
        Game.update = function () {};
        Game.zombies.forEach((z) => Game.scene.remove(z.mesh)); Game.zombies = []; Game.targetPair = null; Game.targetClue = null;
        const p = byId(word.id || word);
        const z = new G.Zombie("normal", Game.yawObject.position.clone().add(new THREE.Vector3(0, -1.7, -8)), p, Game.level.theme);
        Game.dressZombie(z, p, { clue, answer }); Game.scene.add(z.mesh); Game.zombies.push(z);
        Game.ensureTargetHasMatch(); G.Spell.update(Game, 0.05); UI.updateHud(Game.buildHudState());
      };
      await step("hud: Paraphrase, the longest definition, Thai under it", () => modeRun("paraphrase", longDef, "definition", "shoot"));
      await step("hud: Paraphrase, English only, the Thai button", () => { G.save.learn.srs[G.wordKey(byId(longDef.id))] = { b: 4, due: G.Clock.today(), last: 0, n: 1, lapses: 0 }; UI.updateHud(Game.buildHudState()); });
      await step("hud: Context, the longest sentence", () => modeRun("context", longEx, "cloze", "shoot"));
      await step("hud: Listening", () => modeRun("listening", "indicate", "audio", "shoot"));
      await step("hud: Dictation", () => modeRun("dictation", "indicate", "audio", "spell"));
      await step("hud: Definition + Spell", () => modeRun("adaptive", longDef, "definition", "spell"));
      await step("banner: you heard", () => UI.flashPurchaseBanner(T("learn.heardTitle"), T("learn.heardText", { w: longEn.headword, s: G.Clues.stressText(byId(longEn.id)), m: longThai[1] })));
      await step("banner: wrong form", () => UI.flashPurchaseBanner(T("learn.formTitle", { x: "indicative" }), T("learn.formText", { x: "indicative", y: "indicates" })));
      Game.update = function () {};
      for (const type of G.Questions.TYPES) {
        const pair = type === "paraphrase" ? byId("indicate") : type === "cloze" ? byId(longEx.id) : byId(longDef.id);
        await step("question box: " + type, () => { if (Game.challenge) { Game.challenge = null; UI.setChallengeVisible(false); G.Modal.reset(); } Game.state = "GAMEPLAY"; Game.startWordChallenge(T("challenge.boss"), () => {}, () => {}, { pair, time: 10, boss: true, type }); });
        await step("question box: " + type + " (wrong: the reveal)", () => Game.answerChallenge(type === "spell" ? "qqqqqqqq" : (Game.challenge.q.answer + 1) % 4));
      }
      await step("question box closed", () => Game.closeChallengeReveal());
      G.Questions.forceTypes(G.Questions.TYPES);
      await step("quiz: the eight kinds (1)", () => { Game.waveWords = [byId(longDef.id), byId("indicate"), byId(longEx.id), byId("analyse"), byId("benefit"), byId("assess")]; Game.waveMissed = new Set(); G.Quiz.open(Game, () => {}); });
      for (let i = 2; i <= 6; i++) await step("quiz: the eight kinds (" + i + ")", () => { G.Quiz.answerAs(false); G.Quiz.next(); });
      await step("quiz: a wrong answer's mini card", () => G.Quiz.answerAs(false));
      await step("quiz closed (r3)", () => { G.Quiz.reset(); UI.showScreen(null); G.Modal.reset(); });
      G.Questions.forceTypes(null);
      await step("vocabulary card", () => { Game.quitToMainMenu(); G.SRS.noteConfusion(byId("affect"), byId("effect")); G.VocabCard.open(byId("affect")); });
      await step("vocabulary card: the longest", () => { G.VocabCard.close(); G.VocabCard.open(byId(longEx.id)); });
      await step("vocabulary card: a player's own word", () => { G.VocabCard.close(); G.VocabCard.open(["Serendipity", longThai[1], { definition: "finding good things by chance", example: "It was pure serendipity." }]); });
      await step("story note: words marked", () => { G.VocabCard.close(); G.Notes.open(G.NOTES.level1[19], { fromJournal: true, back: "screen-mainmenu" }); });
      await step("story note: a word looked up", () => { const b = document.querySelector("#note-body .note-word"); if (b) b.click(); });
      await step("story note closed", () => { G.VocabCard.closePeek(); G.Notes.close(); });
      await step("settings: accent, speed, Play Once, Thai with clues", () => { UI._settingsReturn = "screen-mainmenu"; UI.renderSettings(); UI.showScreen("screen-settings"); G.SettingsUI.select("audio"); });
      // ---- vocabulary series, round 4: Progress, Practice, the pairings of the player's own, the campaign's Learning Style ----
      await step("progress: nothing learnt yet", () => { G.save.learn = G.Learning.normalize({}); G.save.wordStats = {}; G.Progress.open("learn"); });
      await step("progress: a month in", () => {
        const all = G.getAllBuiltinWords(), t = G.Clock.today();
        all.slice(0, 260).forEach((p, i) => { G.save.learn.srs[G.wordKey(p)] = { b: 1 + (i % 6), due: t + (i % 9) - 1, last: t - 1, n: 3, lapses: i % 3 }; });
        all.slice(0, 120).forEach((p, i) => { G.save.wordStats[G.wordKey(p)] = { correct: 3 + (i % 5), wrong: i % 7, lastCorrect: 0 }; });
        for (let d = 0; d < 30; d++) G.save.learn.activity[t - d] = (d * 37) % 90;
        G.Learning.SKILLS.forEach((k, i) => { G.save.learn.skills[k] = { r: 40 + i * 9, w: 7 + i * 3 }; });
        G.save.learn.daily.streak = 12; G.save.learn.daily.best = 21; G.save.learn.daily.last = t;
        G.Progress.open("learn");
      });
      await step("progress: the game tab", () => G.Progress.setTab("game"));
      await step("progress: a word's card", () => { G.Progress.setTab("learn"); const b = document.querySelector("#progress-body .pg-word"); if (b) b.click(); });
      await step("practice setup: your own pairing, often wrong", () => { G.VocabCard.close(); G.Practice.f = { mode: "custom", clue: "definition", answer: "spell", src: "all", topic: "Media & Communication", boxes: ["1", "3"], wrong: true }; G.Practice.open("screen-mainmenu"); });
      await step("practice: a definition to spell (the longest)", () => G.Practice.run([byId(longDef.id)], "custom:definition+spell", G.getAllBuiltinWords(), "setup"));
      await step("practice: misspelt", () => G.Practice.answerAs(false));
      await step("practice: a gap to spell", () => { G.Practice.active = false; G.Modal.reset(); G.Practice.run([byId(longEx.id)], "custom:cloze+spell", G.getAllBuiltinWords(), "setup"); });
      await step("practice: dictation", () => { G.Practice.active = false; G.Modal.reset(); G.Practice.run([byId("indicate"), byId("analyse")], "custom:audio+spell", G.getAllBuiltinWords(), "setup"); });
      await step("practice: the end", () => { G.Practice.answerAs(true); G.Practice.quit(); });
      await step("learning modes: your own, a topic", () => { G.Dialog.close(); G.Modal.reset(); UI.goToMainMenu(); G.Study._pick = { preset: "custom", clue: "cloze", answer: "spell", from: { topic: "Media & Communication" } }; G.Study.openPicker(); });
      await step("campaign: Learning Style", () => { G.Study.closePicker(); G.save.settings.campaignStyle = "adaptive"; G.CampStyle.open(3, () => {}, () => {}); });
      await step("campaign: Learning Style, your own", () => { const b = document.querySelector('#camp-style-box [data-style="custom"]'); if (b) b.click(); const a = document.querySelector('#camp-style-box [data-clue="audio"]'); if (a) a.click(); });
      await step("campaign: Audio + Shoot, the panel", () => {
        G.CampStyle.close(); G.save.settings.campaignStyle = "custom:audio+shoot";
        Game.startLevel(1); Game.update = function () {}; Game.state = "GAMEPLAY";
        Game.zombies.forEach((z) => Game.scene.remove(z.mesh)); Game.zombies = []; Game.targetPair = null;
        const p = byId("indicate"), z = new G.Zombie("normal", Game.yawObject.position.clone().add(new THREE.Vector3(0, -1.7, -8)), p, Game.level.theme);
        Game.dressZombie(z, p, { clue: "audio", answer: "shoot" }); Game.scene.add(z.mesh); Game.zombies.push(z);
        Game.ensureTargetHasMatch(); UI.updateHud(Game.buildHudState());
      });
      await step("campaign: Sentence gap + Spell, the panel", () => {
        Game.zombies.forEach((z) => Game.scene.remove(z.mesh)); Game.zombies = []; Game.targetPair = null;
        G.Spell.start(Game);
        const p = byId(longEx.id), z = new G.Zombie("normal", Game.yawObject.position.clone().add(new THREE.Vector3(0, -1.7, -8)), p, Game.level.theme);
        Game.dressZombie(z, p, { clue: "cloze", answer: "spell" }); Game.scene.add(z.mesh); Game.zombies.push(z);
        Game.ensureTargetHasMatch(); G.Spell.update(Game, 0.05); UI.updateHud(Game.buildHudState());
      });
      for (const m of ["listenword", "defspell", "clozespell"]) await step("mode intro: " + m, () => { G.Modal.reset(); G.Study.openIntro("keys", () => {}, { spell: m !== "listenword", preset: m, title: G.Learn.label(m === "listenword" ? "custom:audio+shoot" : m === "defspell" ? "custom:definition+spell" : "custom:cloze+spell") }); });
      await step("leaderboard: the learning boards", () => {
        document.getElementById("study-intro").classList.add("hidden"); G.Modal.reset(); Game.quitToMainMenu();
        G.save.leaderboards.mode_custom = [{ score: 123456, date: "2026-10-01", meta: "", words: 16, mode: "custom:definition+spell" }];
        G.save.leaderboards.level3 = [{ score: 99999, date: "2026-10-01", meta: "continued", style: "custom:cloze+spell" }];
        UI.renderLeaderboard("mode_custom"); UI.showScreen("screen-leaderboard");
      });
      await step("leaderboard: a campaign style", () => UI.renderLeaderboard("level3"));
      // ---------------- (expansion, round 9) the expansion's screens ----------------
      const realUpd = Game._update0 || realUpdate;
      const runTo = (fn) => { G.Dialog.close(); G.Modal.reset(); Game.update = realUpd; fn(); Game.update = function () {}; G.Modal.reset(); Game.paused = false; Game.state = "GAMEPLAY"; UI.showScreen(null); UI.setHudVisible(true); };
      const steps = (n) => { for (let i = 0; i < n; i++) realUpd.call(Game, 1 / 60); };
      const longGun = Object.values(G.WEAPON_DEFS).filter((w) => w.magSize).sort((a, b) => b.name.length - a.name.length)[0];
      await step("expansion: What's new", () => { Game.quitToMainMenu(); G.Modal.reset(); UI.goToMainMenu(); if (G.WhatsNew) G.WhatsNew.open(); });
      await step("expansion: How to Play, the new part", () => {
        G.Dialog.close(); G.Modal.reset(); UI.showScreen("screen-howtoplay");
        const b3 = document.querySelector('[data-i18n-html="howto.body3"]'), sc = document.getElementById("screen-howtoplay");
        if (b3 && sc) sc.scrollTop = b3.offsetTop;
      });
      await step("expansion: Settings > Data", () => { UI._settingsReturn = "screen-mainmenu"; G.SettingsUI.cat = "data"; UI.renderSettings(); UI.showScreen("screen-settings"); });
      await step("expansion: Settings > Tips", () => G.SettingsUI.select("tips"));
      await step("expansion: Settings > Help", () => G.SettingsUI.select("help"));
      await step("expansion: a bug report", () => { UI.goToMainMenu(); G.BugReport.open(); });
      await step("expansion: a word report (the longest example)", () => { G.BugReport.close(); G.WordReport.open(byId(longEx.id), { where: "log" }); });
      await step("expansion: attachments (the longest gun name)", () => { G.Dialog.close(); G.Attach.openEditor(longGun); });
      await step("expansion: the Training Yard's offer", () => {
        G.Dialog.close(); G.Modal.reset(); UI.goToMainMenu();
        G.save.training = Object.assign({}, G.save.training, { offered: false, done: false });
        const C = G.CONFIG.training, w = C.offerNewOnly; C.offerNewOnly = false; G.TrainingYard.maybeOffer(); C.offerNewOnly = w;
      });
      await step("expansion: the Training Yard's resume question", () => { G.Dialog.close(); G.save.training = Object.assign({}, G.save.training, { step: 5, done: false, offered: true }); G.TrainingYard.open(); });
      await step("expansion: the Training Yard, a step", () => { runTo(() => Game.startTraining(4)); steps(3); });
      await step("expansion: the Training Yard, the hint", () => { G.TrainingYard.run.t = 99; steps(3); });
      await step("expansion: the HUD tour", () => { G.TrainingYard.goTo(7); steps(50); });
      await step("expansion: the last cards", () => { G.Modal.reset(); Game.paused = false; G.TrainingYard.goTo(10); steps(3); });
      await step("expansion: the Word Forge's window", () => { G.Dialog.close(); Game.quitToMainMenu(); runTo(() => Game.startLevel(1)); G.Forge.open(Game, "pistol"); });
      await step("expansion: a situation tip", () => {
        G.Dialog.close(); G.Modal.reset(); Game.paused = false; Game.state = "GAMEPLAY";
        G.save.settings.tips = true; G.save.tipsSeen = {}; if (G.GameTips) { G.GameTips.reset(); G.GameTips.show("ironclad"); }
      });
      await step("expansion: the end", () => { if (G.GameTips) G.GameTips.hide(); Game.quitToMainMenu(); G.Modal.reset(); });
      }     // (the tour up to here)
      // ---------------- (story series, round 12) Story Mode's screens, Story Mode on for them ----------------
      // (every line of its dialogue, its glasses' lines, objectives and hints: tools/story-text-audit.js)
      if (G.Story && G.STORY_CHAPTERS && G.STORY_CHAPTERS.ch1) {
        const en0 = G.CONFIG.story.enabled, ch = G.STORY_CHAPTERS.ch1;
        const upd0 = Game._update0 || realUpdate;
        const runTo = (fn) => { G.Dialog.close(); G.Modal.reset(); Game.update = upd0; fn(); Game.update = function () {}; G.Modal.reset(); Game.paused = false; Game.state = "GAMEPLAY"; UI.showScreen(null); UI.setHudVisible(true); };
        G.CONFIG.story.enabled = true;
        if (G.WhatsNew && G.WhatsNew.keys) G.WhatsNew.keys().forEach((k) => { G.save.tutorialSeen[k] = true; });
        try {
          await step("story: What's new", () => { G.Modal.reset(); UI.goToMainMenu(); if (G.WhatsNew) G.WhatsNew.open(); });
          await step("story: How to Play, Story Mode's part", () => { G.Dialog.close(); G.Modal.reset(); UI.showScreen("screen-howtoplay"); UI.helpAt("story"); });
          await step("story: the lobby's tab", () => UI.goToMainMenu({ tab: "story", select: "story1" }));
          await step("story: the chapter's window (its difficulty rows)", () => {
            G.save.story = G.normalizeStory({ ch: { ch1: { started: true, prologueDone: true, scene: 3, cp: { scene: 3, beat: 0, at: Date.now() }, collected: ["flyer", "tablet", "shortcut"] } } });
            G.Story.open("ch1");
          });
          await step("story: the notebook", () => { G.Dialog.close(); G.StoryNotebook.open("ch1"); });
          await step("story: the notebook, a card read again", () => { const b = document.querySelector("#story-notebook-box [data-item]"); if (b) b.click(); });
          await step("story: Settings > Gameplay", () => { G.StoryNotebook.close(); UI._settingsReturn = "screen-mainmenu"; UI.renderSettings(); UI.showScreen("screen-settings"); G.SettingsUI.select("gameplay"); });
          await step("story: Settings > Language", () => G.SettingsUI.select("language"));
          await step("story: Settings > Controls", () => G.SettingsUI.select("controls"));
          // in a scene: the longest line in this language, the phone, a card, the summary
          const longest = () => Object.keys(G.STRINGS.en).filter((k) => /^story\.ch1\.d\./.test(k)).map((k) => [k, G.STRINGS.en[k].length + ((G.STRINGS[G.lang] || {})[k] || "").length]).sort((a, b) => b[1] - a[1])[0][0];
          await step("story: a scene, its longest line", () => {
            G.save.story = { ch: {} };
            runTo(() => G.Story.start("ch1", { scene: 1, beat: 0, skip: true }));
            G.StoryDialogue.clear(); G.StoryDialogue.say([{ who: "min", line: longest() }]);
          });
          await step("story: the phone", () => { G.StoryDialogue.clear(); G.StoryPhone.open(); });
          await step("story: a card", () => { G.StoryPhone.close(); G.Modal.reset(); G.StoryScreen.card(Game, G.Story.run, { id: "flyer", icon: "📰", title: "story.card.flyerTitle", lines: ["story.ch1.flyer"] }); });
          await step("story: the summary", () => {
            G.Dialog.close(); G.Modal.reset();
            const d = { curRight: 41, curWrong: 6, curTime: 3125, collected: ["flyer", "tablet", "shortcut", "fluent", "whistle"], curWords: {} };
            G.getAllBuiltinWords().slice(0, 14).forEach((p, i) => { d.curWords[G.wordKey(p)] = [i % 3 ? 1 : 0, 1, 0, 0]; });
            G.StorySummary.show(Game, { ch, id: "ch1", d, test: { correct: 5, n: 6 }, found: ["fluent"], awards: [] });
          });
          await step("story: the end", () => { G.StorySummary.close(); Game.quitToMainMenu(); G.Modal.reset(); });
        } finally { G.CONFIG.story.enabled = en0; }
      }
    } finally {
      window.alert = realAlert; window.confirm = realConfirm; Game.update = realUpdate;
      G.save = JSON.parse(backup); G.persist();
      freeze.remove();
    }
    const tourLang = G.lang;
    if (G.lang !== prevLang) await new Promise((res) => G.setUILang(prevLang, { done: res }));
    const dialogThai = tourLang === "th" ? [] : dialogs.filter((d) => THAI.test(d));
    const problems = [];
    this.results.forEach((r) => {
      if (r.error) problems.push({ screen: r.name, error: r.error });
      (r.thai || []).forEach((t) => problems.push(Object.assign({ screen: r.name, kind: "thai" }, t)));
      (r.overflow || []).forEach((o) => problems.push(Object.assign({ screen: r.name }, o)));
    });
    dialogThai.forEach((d) => problems.push({ screen: "dialog", kind: "thai", text: d }));
    return {
      viewport: window.innerWidth + "x" + window.innerHeight, lang: tourLang,
      screens: this.results.length, dialogs, missingKeys: Object.keys(G._missingKeys), problems,
      texts: this.results.map((r) => r.name + ":" + r.texts),
    };
  },
};

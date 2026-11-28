// ===================================================================
// The Settings page (new series, round 2, F)
// -------------------------------------------------------------------
// A round back button and the page's ribbon at the top left; the categories
// down the left (along the top on a narrow phone), the chosen one lit with
// its colour and a picture, a red dot on one that wants a look (not signed
// in, a new version out); on the right that category's settings, one a row:
// its name on the left, its control on the right -- a segmented choice for
// steps (Low / Medium / High), a slider for an amount, a switch for on/off --
// and a line of faint text under it. Every setting the game had is here
// (the report of round 2 lists where each went), plus Render Resolution and
// the screen-edge margin.
//
// From the lobby and from the pause menu. A change applies at once (a row
// that needs a restart says so); what a run cannot change mid-level (the
// Learning Style, the word languages) is greyed out there with "Change this
// from the lobby".
//
// Every category's rows are drawn at once and only the chosen one shown, so
// a control is always there by its id (#set-quality, #set-spellreload ...).
// Mouse and touch: tap. Keys: Tab, the arrows (up/down a row, left/right a
// choice), Q / E a category, Esc back. A controller: the D-pad (left/right
// changes a choice), A, B back, LB / RB a category.
// ===================================================================
window.G = window.G || {};

(function () {
  const T = (k, v) => G.T(k, v);
  const esc = (s) => G.escapeHtml(String(s == null ? "" : s));
  const $ = (id) => document.getElementById(id);

  // the categories: their icon and the picture behind the chosen one
  const CATS = [
    { id: "graphics", icon: "🖥️", art: "school-card" },
    { id: "audio", icon: "🔊", art: "hospital-card" },
    { id: "controls", icon: "🎮", art: "bunker-card" },
    { id: "gameplay", icon: "🧟", art: "endless-card" },
    { id: "language", icon: "🌐", art: "daily-card" },
    { id: "accessibility", icon: "👁️", art: "practice-card" },
    { id: "account", icon: "👤", art: "custom-card" },
    { id: "data", icon: "💾", art: "bunker-card" },       // (expansion, round 1)
    { id: "tips", icon: "💡", art: "daily-card" },        // (expansion, round 7)
    { id: "help", icon: "❓", art: "practice-card" },     // (expansion, round 2)
    { id: "about", icon: "ℹ️", art: "school-card" },
  ];
  const ACTIONS = ["forward", "back", "left", "right", "sprint", "jump", "reload", "inspect", "interact", "melee", "quickMelee", "slot2", "slot3", "slot4", "slot5", "slot6", "slot7",
    "ability1", "ability2", "ability3", "ability4", "replay", "thaiHint", "pause", "report", "phone", "flashlight", "assist"];
  // (story series, round 2) a chapter's phone and torch: listed while Story Mode is there
  const STORY_KEYS = ["phone", "flashlight", "assist"];
  const actions = () => ACTIONS.filter((a) => !STORY_KEYS.includes(a) || !!(G.Story && G.Story.on()));
  // (round 3) a language's name in itself: G.Lang.NAMES (js/wordbank.js)

  // ---------------- the pieces of a row ----------------
  const row = (o) => `<div class="set-row${o.locked ? " locked" : ""}${o.hidden ? " hidden" : ""}" data-row="${o.id}">
      <div class="set-line"><span class="set-name" id="${o.id}-name">${o.nameHtml || esc(o.name)}</span><div class="set-ctl">${o.ctl}</div></div>
      ${o.locked || o.desc != null ? `<div class="set-desc"${o.descId ? ` id="${o.descId}"` : ""}>${o.locked ? `<span class="set-lock">🔒 ${esc(T("settings.lobbyOnly"))}</span> ` : ""}${o.desc ? esc(o.desc) : ""}</div>` : ""}
    </div>`;
  const seg = (id, value, opts, off) => `<div class="seg" id="${id}" role="radiogroup" aria-labelledby="${id}-name" data-value="${esc(value)}">${opts.map(([v, label]) =>
    `<button type="button" role="radio" class="seg-o${String(v) === String(value) ? " on" : ""}" data-v="${esc(v)}" aria-checked="${String(v) === String(value)}"${off ? " disabled" : ""}>${esc(label)}</button>`).join("")}</div>`;
  // (--p: how far along it is, for the green fill)
  const fill = (v, min, max) => Math.round(((v - min) / (max - min)) * 100) + "%";
  const slider = (id, value, min, max, step, text, off) => `<div class="sld"><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" style="--p:${fill(value, min, max)}" aria-labelledby="${id}-name"${off ? " disabled" : ""}><output id="${id}-v">${esc(text)}</output></div>`;
  const toggle = (id, on, off) => `<label class="sw"><input type="checkbox" role="switch" id="${id}"${on ? " checked" : ""} aria-labelledby="${id}-name"${off ? " disabled" : ""}><span class="sw-track" aria-hidden="true"><span class="sw-knob"></span></span></label>`;
  const button = (id, label, cls, off) => `<button class="btn set-btn${cls ? " " + cls : ""}" id="${id}" type="button"${off ? " disabled" : ""}>${esc(label)}</button>`;
  const pct = (v) => Math.round(v * 100) + "%";
  // (visual series) the Brightness slider's range: js/visual-config.js
  const BR = () => (G.VISUAL ? G.VISUAL.brightness : { min: 0.6, max: 1.6, step: 0.05 });
  const times = (v) => Number(v).toFixed(2) + "×";

  G.SettingsUI = {
    cat: "graphics",

    // what each control does: its id -> (value) => applied (and saved)
    on: {},

    render() {
      const s = G.save.settings;
      const inRun = this.inRun();
      const wrap = $("settings-content");
      // a full redraw keeps the category and, if it can, the focus
      const keep = document.activeElement && document.activeElement.id && wrap.contains(document.activeElement) ? document.activeElement.id : null;
      $("set-cats").innerHTML = CATS.map((c) => `<button type="button" role="tab" class="set-cat${c.id === this.cat ? " on" : ""}" id="set-cat-${c.id}" data-cat="${c.id}" aria-selected="${c.id === this.cat}"
          aria-controls="set-sec-${c.id}" style="--art:url('assets/lobby/${c.art}.jpg')"${c.id === this.cat ? " data-pad-start" : ""}><span class="sc-icon" aria-hidden="true">${c.icon}</span><span class="sc-name">${esc(T("settings.cat." + c.id))}</span><i class="sc-dot hidden" aria-hidden="true"></i></button>`).join("");
      wrap.innerHTML = CATS.map((c) => `<section class="set-sec${c.id === this.cat ? "" : " hidden"}" id="set-sec-${c.id}" role="tabpanel" aria-labelledby="set-cat-${c.id}">
          <header class="set-head"><h3>${esc(T("settings.cat." + c.id))}</h3><p>${esc(T("settings.catDesc." + c.id))}</p></header>
          ${this[c.id](s, inRun)}
        </section>`).join("");
      this.bind(s, inRun);
      this.dots();
      this.keysHint();
      const back = keep && $(keep);
      if (back && G.Input.mode !== "touch") back.focus({ preventScroll: true });
    },
    inRun() { return G.UI._settingsReturn === "screen-pause" || (G.Game && (G.Game.state === "PAUSE" || G.Game.state === "GAMEPLAY")); },

    // ---------------- the categories ----------------
    graphics(s) {
      const q = [["vlow", T("settings.qVlow")], ["low", T("settings.qLow")], ["medium", T("settings.qMedium")], ["high", T("settings.qHigh")], ["vhigh", T("settings.qVhigh")]];
      const manual = s.safeArea === "manual";
      return row({ id: "set-quality", name: T("settings.quality"), ctl: seg("set-quality", s.graphicsQuality, q), desc: T("settings.qualityDesc") })
        + row({ id: "set-render", name: T("settings.renderScale"), ctl: slider("set-render", s.renderScale, 0.5, 1, 0.05, pct(s.renderScale)), desc: T("settings.renderScaleDesc") })
        // (visual series, round 1, E4) the night's brightness, and the screen it was first set on
        + row({ id: "set-brightness", name: T("settings.brightness"), ctl: `<span class="set-btns">${slider("set-brightness", s.brightness, BR().min, BR().max, BR().step, pct(s.brightness))}${button("btn-brightcal", T("settings.brightnessCal"))}</span>`, desc: T("settings.brightnessDesc") })
        + row({ id: "set-fpscap", name: T("settings.fpsCap"), ctl: seg("set-fpscap", s.fpsCap, [[60, "60"], [90, "90"], [120, "120"], [144, "144"], [0, T("settings.unlimited")]]), desc: T("settings.fpsCapDesc") })
        + row({ id: "set-showfps", name: T("settings.showFps"), ctl: toggle("set-showfps", s.showFpsCounter), desc: T("settings.showFpsDesc") })
        + row({ id: "set-showdraws", name: T("settings.showDraws"), ctl: toggle("set-showdraws", !!s.showDrawCalls), desc: T("settings.showDrawsDesc") })
        + row({ id: "btn-hudcfg", name: T("settings.hudSize"), ctl: button("btn-hudcfg", T("settings.hudSizeBtn")), desc: T("settings.hudSizeDesc") })
        + row({ id: "set-safearea", name: T("settings.safeArea"), ctl: seg("set-safearea", s.safeArea, [["auto", T("settings.safeAuto")], ["manual", T("settings.safeManual")]]), desc: T("settings.safeAreaDesc") })
        + row({ id: "set-safemargin", name: T("settings.safeMargin"), ctl: slider("set-safemargin", s.safeMargin, 0, 60, 2, s.safeMargin + " px"), desc: T("settings.safeMarginDesc"), hidden: !manual });
    },
    // (overhaul, round 3) a fader for each bus of the mixer, each with a test
    // sound played on its own bus (js/audio.js testBus), and the captions
    VOLS: ["masterVolume", "musicVolume", "weaponsVolume", "sfxVolume", "ambientVolume", "uiVolume", "speechVolume"],
    audio(s) {
      return this.VOLS.map((k) => {
        const v = s[k] == null ? 0.7 : s[k];
        const test = `<button class="btn set-btn set-vtest" id="btn-vtest-${k}" type="button" data-key="${k}" aria-label="${esc(T("settings.volTest"))}" title="${esc(T("settings.volTest"))}">▶</button>`;
        return row({ id: "set-" + k, name: T("settings.vol." + k), ctl: `<span class="set-btns">${slider("set-" + k, v, 0, 1, 0.05, pct(v)).replace("<input ", `<input class="set-vol" data-key="${k}" `)}${test}</span>`, desc: T("settings.volDesc." + k) });
      }).join("")
        + row({ id: "set-captions", name: T("settings.captions"), ctl: toggle("set-captions", !!s.captions), desc: T("settings.captionsDesc") })
        + row({ id: "set-speechmode", name: T("settings.speechMode"), ctl: seg("set-speechmode", s.speechMode || "after", [["after", T("settings.speechAfterShort")], ["before", T("settings.speechBeforeShort")], ["off", T("settings.speechOff")]]), desc: T("settings.speechModeDesc") })
        + row({ id: "set-accent", name: T("settings.accent"), ctl: seg("set-accent", s.accent || "british", ["mixed", "british", "american", "australian"].map((a) => [a, T("settings.accent." + a)])), desc: "", descId: "set-accent-note" })
        + row({ id: "set-speechspeed", name: T("settings.speechSpeed"), ctl: seg("set-speechspeed", s.speechSpeed || "normal", [["normal", T("settings.speedNormal")], ["slow", T("settings.speedSlow")]]), desc: T("settings.speechSpeedDesc") })
        + row({ id: "set-playonce", name: T("settings.playOnce"), ctl: toggle("set-playonce", !!s.playOnce), desc: T("settings.playOnceDesc") })
        + row({ id: "btn-speech-test", name: T("settings.speechTestName"), ctl: button("btn-speech-test", T("settings.speechTest")), desc: T("settings.speechTestDesc") });
    },
    controls(s) {
      const kb = s.keybinds;
      const pad = G.Input.pollGamepad && G.Input.pollGamepad();
      return row({ id: "set-controlmode", name: T("settings.controlMode"), ctl: seg("set-controlmode", s.controlMode, [["auto", T("settings.controlAuto")], ["desktop", T("settings.controlDesktopShort")], ["touch", T("settings.controlTouchShort")]]), desc: T("settings.controlModeDesc") })
        + row({ id: "set-sens", name: T("settings.mouseSensName"), ctl: slider("set-sens", s.mouseSensitivity, 0.2, 2.5, 0.05, times(s.mouseSensitivity)), desc: T("settings.mouseSensDesc") })
        + row({ id: "set-aimassist", name: T("settings.aimAssist"), ctl: seg("set-aimassist", s.aimAssist || "medium", ["off", "low", "medium", "high"].map((v) => [v, T("settings.aimAssist." + v)])), desc: T("settings.aimAssistNote") })
        + row({ id: "set-tlook", name: T("settings.touchLookName"), ctl: slider("set-tlook", G.TouchCfg.lookSens(), 0.3, 3, 0.05, times(G.TouchCfg.lookSens())), desc: T("settings.touchLookDesc") })
        + row({ id: "set-blook", name: T("settings.btnLookName"), ctl: slider("set-blook", G.TouchCfg.btnLookSens(), 0.3, 3, 0.05, times(G.TouchCfg.btnLookSens())), desc: T("settings.btnLookDesc") })
        + row({ id: "btn-touchcfg", name: T("settings.touchLayout"), ctl: button("btn-touchcfg", T("settings.touchLayoutBtn")), desc: T("settings.touchLayoutDesc") })
        + row({ id: "set-padsens", name: T("settings.padSens"), ctl: slider("set-padsens", s.padSensitivity, 0.3, 2.5, 0.05, times(s.padSensitivity)),
          desc: pad ? T("settings.padConnected", { name: String(pad.id || "").replace(/\s*\(.*$/, "").slice(0, 40) }) : T("settings.padNone") })
        + `<div class="set-sub">${esc(T("settings.keybinds"))}<small>${esc(T("settings.keybindsDesc"))}</small></div>
          <div class="keybind-grid">${actions().map((a) => `<div class="keybind-row"><span>${esc(T("key." + a))}</span><button class="btn keybind-btn" type="button" data-action="${a}">${esc(G.keyLabel(kb[a]))}</button></div>`).join("")}</div>
          <div class="set-actions">${button("btn-reset-keybinds", T("settings.resetKeys"))}</div>`;
    },
    gameplay(s, inRun) {
      const pr = G.Learn.preset(s.campaignStyle || "adaptive");
      const style = pr && pr.custom ? "custom" : (s.campaignStyle || "adaptive");
      const clue = pr && pr.custom ? pr.clue : "definition", answer = pr && pr.custom ? pr.answer : "shoot";
      return row({ id: "set-shoptime", name: T("settings.shopTime"), ctl: seg("set-shoptime", s.shopTime, [[30, T("settings.secondsShort", { n: 30 })], [45, T("settings.secondsShort", { n: 45 })], [60, T("settings.secondsShort", { n: 60 })], [0, T("settings.shopNoLimitShort")]]), desc: T("settings.shopTimeDesc") })
        + row({ id: "set-campstyle", name: T("settings.campStyle"), ctl: seg("set-campstyle", style, ["adaptive", "classic", "custom"].map((v) => [v, T("camp.style." + v)]), inRun), desc: T("settings.campStyleDesc"), locked: inRun })
        + row({ id: "set-campclue", name: T("learn.clueHead"), ctl: seg("set-campclue", clue, Object.keys(G.Learn.CLUES).map((c) => [c, T("learn.clue." + c)]), inRun), desc: null, locked: inRun, hidden: style !== "custom" })
        + row({ id: "set-campanswer", name: T("learn.answerHead"), ctl: seg("set-campanswer", answer, Object.keys(G.Learn.ANSWERS).map((a) => [a, T("learn.answer." + a)]), inRun), desc: null, locked: inRun, hidden: style !== "custom" })
        + row({ id: "set-autoreload", name: T("settings.autoReload"), ctl: toggle("set-autoreload", s.autoReload !== false), desc: T("settings.autoReloadDesc") })
        + row({ id: "set-spellreload", name: T("settings.spellReload"), ctl: toggle("set-spellreload", !!s.spellReload), desc: T("settings.spellReloadDesc") })
        + row({ id: "set-highlight", name: T("settings.highlightTarget"), ctl: toggle("set-highlight", !!s.highlightTarget), desc: T("settings.highlightDesc") })
        + row({ id: "set-cluethai", name: T("settings.clueThaiName"), ctl: seg("set-cluethai", s.clueThai || "auto", [["auto", T("settings.clueThaiAutoShort")], ["always", T("settings.clueThaiAlways")], ["never", T("settings.clueThaiNever")]]), desc: T("settings.clueThaiDesc") })
        // (overhaul, round 7) the answers explained (js/explain.js)
        + row({ id: "set-explaindetail", name: T("settings.explainDetail"), ctl: seg("set-explaindetail", s.explainDetail || "short", [["short", T("settings.explainShort")], ["full", T("settings.explainFull")]]), desc: T("settings.explainDetailDesc") })
        + row({ id: "set-autocontinue", name: T("settings.autoContinue"), ctl: seg("set-autocontinue", s.autoContinue == null ? 2 : s.autoContinue, [[0, T("settings.autoContinueOff")], [2, T("settings.secondsShort", { n: 2 })], [4, T("settings.secondsShort", { n: 4 })]]), desc: T("settings.autoContinueDesc") })
        + row({ id: "set-explaincards", name: T("settings.explainCards"), ctl: toggle("set-explaincards", s.explainCards !== false), desc: T("settings.explainCardsDesc") })
        + row({ id: "btn-settings-customvocab", name: T("settings.customVocab", { n: G.CustomVocab.count() }), ctl: button("btn-settings-customvocab", T("settings.customVocabBtn")), desc: T("settings.customVocabDesc") })
        // (story series, round 11) Story Mode's two difficulty axes (js/story/difficulty.js); there while Story Mode is
        + row({ id: "set-storycombat", name: T("story.diff.combatSet"), ctl: seg("set-storycombat", G.StoryDiff ? G.StoryDiff.combat() : (s.storyCombat || "normal"), ["story", "normal", "hard"].map((v) => [v, T("story.diff.combat." + v)])), desc: T("story.diff.combatSetDesc"), hidden: !(G.Story && G.Story.on()) })
        + row({ id: "set-storylang", name: T("story.diff.langSet"), ctl: seg("set-storylang", G.StoryDiff ? G.StoryDiff.lang() : (s.storyLang || "ielts55"), ["beginner", "ielts55", "ielts7"].map((v) => [v, T("story.diff.lang." + v)])), desc: T("story.diff.langSetDesc"), hidden: !(G.Story && G.Story.on()) });
    },
    // (round 3, H1) the three languages, each of the four named in its own
    // language: the menus' (any time), the words learnt and their meanings
    // (from the lobby only -- never in a level). The Word and the Meaning
    // Language are never the same: the one the other side has is greyed out
    // with a lock and why. Swap turns them round.
    language(s, inRun) {
      const wl = G.Lang.word(), ml = G.Lang.meaning();
      const langSeg = (id, value, taken, takenWhy, off) => `<div class="seg seg-lang" id="${id}" role="radiogroup" aria-labelledby="${id}-name" data-value="${value}">${G.LANGS.map((l) => {
        const lock = l === taken;
        return `<button type="button" role="radio" class="seg-o${l === value ? " on" : ""}${lock ? " lang-taken" : ""}" data-v="${l}" lang="${G.Lang.TAG[l]}" aria-checked="${l === value}"${off || lock ? " disabled" : ""}${lock ? ` title="${esc(takenWhy)}" aria-label="${esc(G.Lang.NAMES[l] + " - " + takenWhy)}"` : ""}>${lock ? '<span class="lang-lock" aria-hidden="true">🔒</span>' : ""}${esc(G.Lang.NAMES[l])}</button>`;
      }).join("")}</div>`;
      const notes = [];
      if (!G.Audio.canSpeak(wl)) notes.push(T("settings.noVoice", { lang: G.Lang.label(wl) }));
      if (wl !== "en") notes.push(T("settings.englishOnly", { lang: G.Lang.label(wl) }));
      return row({ id: "set-uilang", name: T("settings.uiLang"), ctl: langSeg("set-uilang", G.lang, null, ""), desc: T("settings.uiLangDesc") })
        + row({ id: "set-wordlang", name: T("settings.wordLang"), ctl: langSeg("set-wordlang", wl, ml, T("settings.langIsMeaning"), inRun), desc: T("settings.wordLangDesc"), locked: inRun })
        + row({ id: "set-meanlang", name: T("settings.meanLang"), ctl: langSeg("set-meanlang", ml, wl, T("settings.langIsWord"), inRun), desc: T("settings.meanLangDesc"), locked: inRun })
        + row({ id: "btn-lang-swap", name: T("settings.langSwap"), ctl: button("btn-lang-swap", "⇄ " + T("settings.langSwapBtn"), "", inRun), desc: T("settings.langSwapDesc", { a: G.Lang.label(wl), b: G.Lang.label(ml) }), locked: inRun })
        + row({ id: "set-pinyin", name: T("settings.pinyin"), ctl: toggle("set-pinyin", G.Lang.showPinyin()), desc: T("settings.pinyinDesc") })
        + row({ id: "set-strictacc", name: T("settings.strictAccents"), ctl: toggle("set-strictacc", !!s.strictAccents), desc: T("settings.strictAccentsDesc") })
        // (story series, round 2) a chapter's subtitles (js/story/dialogue.js); there while Story Mode is
        + row({ id: "set-storysubs", name: T("story.subs.title"), ctl: seg("set-storysubs", G.StoryDialogue ? G.StoryDialogue.level() : (s.storySubs || "full"), ["full", "key", "en"].map((v) => [v, T("story.subs." + v)])), desc: T("story.subs.desc"), hidden: !(G.Story && G.Story.on()) })
        + (notes.length ? `<p class="set-foot set-langnote" id="set-langnote">${notes.map(esc).join("<br>")}</p>` : "");
    },
    // (round 3) a new Word / Meaning Language: from the lobby only; the lists
    // built again; Chinese words bring their pinyin on
    setLangs(p) {
      if (this.inRun()) return;
      const s = G.save.settings;
      let word = p.word || G.Lang.word(), meaning = p.meaning || G.Lang.meaning();
      if (word === meaning || !G.Lang.ok(word) || !G.Lang.ok(meaning)) return;
      if (word === "zh" && s.wordLang !== "zh") s.pinyin = true;
      s.wordLang = word; s.meaningLang = meaning;
      G.persist();
      G.Lang.apply();
      const keep = document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-row]");
      this.render();
      const back = keep && document.querySelector(`#settings-content [data-row="${keep.dataset.row}"] .seg-o.on, #settings-content [data-row="${keep.dataset.row}"] button:not([disabled])`);
      if (back && G.Input.mode !== "touch") back.focus({ preventScroll: true });
    },
    accessibility(s) {
      const hb = s.headBob == null ? 1 : s.headBob;
      const cr = s.cameraRecoil == null ? 1 : s.cameraRecoil, cs = s.cameraShake == null ? 1 : s.cameraShake, mf = s.muzzleFlash == null ? 1 : s.muzzleFlash;
      const wb = s.weaponBob == null ? 1 : s.weaponBob, sf = s.screenEffects == null ? 1 : s.screenEffects;
      return row({ id: "set-gamespeed", name: T("settings.gameSpeedName"), ctl: slider("set-gamespeed", s.gameSpeed, 0.5, 1.5, 0.05, times(s.gameSpeed)), desc: T("settings.gameSpeedDesc") })
        + row({ id: "set-fontsize", name: T("settings.fontSize"), ctl: seg("set-fontsize", s.fontSize, [["small", T("settings.fontSmall")], ["medium", T("settings.fontMedium")], ["large", T("settings.fontLarge")]]), desc: T("settings.fontSizeDesc") })
        // (overhaul, round 8) the HUD's sizes beside the UI's (the same editor as Graphics)
        + row({ id: "btn-hudcfg-a", name: T("settings.hudSize"), ctl: button("btn-hudcfg-a", T("settings.hudSizeBtn")), desc: T("settings.hudSizeDesc") })
        + row({ id: "set-colorblind", name: T("settings.colorblind"), ctl: toggle("set-colorblind", !!s.colorblindMode), desc: T("settings.colorblindDesc") })
        // (visual series, round 1, E4) the shadows lifted further
        + row({ id: "set-visboost", name: T("settings.visBoost"), ctl: toggle("set-visboost", !!s.visibilityBoost), desc: T("settings.visBoostDesc") })
        + row({ id: "set-headbob", name: T("settings.headBobName"), ctl: slider("set-headbob", hb, 0, 1, 0.05, pct(hb), !!s.headBobOff), desc: T("settings.headBobDesc") })
        + row({ id: "set-headbob-off", name: T("settings.headBobOff"), ctl: toggle("set-headbob-off", !!s.headBobOff), desc: T("settings.headBobOffDesc") })
        // (overhaul, round 1) the view's kick from a shot, and its shake from hits and blasts
        + row({ id: "set-camrecoil", name: T("settings.camRecoil"), ctl: slider("set-camrecoil", cr, 0, 1, 0.05, pct(cr)), desc: T("settings.camRecoilDesc") })
        + row({ id: "set-camshake", name: T("settings.camShake"), ctl: slider("set-camshake", cs, 0, 1, 0.05, pct(cs)), desc: T("settings.camShakeDesc") })
        // (overhaul, round 8) how much the gun in hand bobs and sways as you move
        + row({ id: "set-weaponbob", name: T("settings.weaponBob"), ctl: slider("set-weaponbob", wb, 0, 1, 0.05, pct(wb)), desc: T("settings.weaponBobDesc") })
        // (overhaul, round 2) how bright a shot's flash is
        + row({ id: "set-muzzleflash", name: T("settings.muzzleFlash"), ctl: slider("set-muzzleflash", mf, 0, 1, 0.05, pct(mf)), desc: T("settings.muzzleFlashDesc") })
        // (overhaul, round 8) the effects over the whole screen
        + row({ id: "set-screenfx", name: T("settings.screenEffects"), ctl: slider("set-screenfx", sf, 0, 1, 0.05, pct(sf)), desc: T("settings.screenEffectsDesc") })
        // (overhaul, round 4) how much blood: Full, Reduced (no heads knocked off), Off (grey dust)
        + row({ id: "set-gore", name: T("settings.gore"), ctl: seg("set-gore", s.gore || "full", ["full", "reduced", "off"].map((v) => [v, T("settings.gore." + v)])), desc: T("settings.goreDesc") })
        // (overhaul, round 5) the Main Menu's camera held still
        + row({ id: "set-reducemotion", name: T("settings.reduceMotion"), ctl: toggle("set-reducemotion", !!s.reduceMotion), desc: T("settings.reduceMotionDesc") })
        // (story series, round 10) the principal's megaphone: the word labels' letters swapped for two seconds -- or not
        + row({ id: "set-storyscramble", name: T("settings.storyScramble"), ctl: toggle("set-storyscramble", s.storyScramble !== false), desc: T("settings.storyScrambleDesc"), hidden: !(G.Story && G.Story.on()) });
    },
    account() {
      const a = G.Account.state();
      return `<div class="set-profile"><span class="sp-avatar" aria-hidden="true">👤</span><div class="sp-who"><b>${esc(a.signedIn ? a.name : T("account.guest"))}</b>
          <small>${esc(a.signedIn ? T("start.uid", { uid: a.uid }) : T("settings.notSignedIn"))}</small></div>${a.signedIn ? "" : button("btn-set-signin", T("account.signIn"), "btn-primary")}</div>`
        + row({ id: "set-sync", name: T("settings.sync"), ctl: `<span class="set-val" id="set-sync">${esc(T(a.signedIn ? "settings.syncOn" : "settings.syncLocal"))}</span>`, desc: T("settings.syncDesc") })
        + row({ id: "btn-delete-account", name: T("settings.deleteAccount"), ctl: button("btn-delete-account", T("settings.deleteAccountBtn"), "btn-danger", !a.signedIn), desc: T("settings.deleteAccountDesc") })
        + `<div class="set-bar">${button("btn-signout", T("settings.signOut"), "", !a.signedIn)}<small>${esc(a.signedIn ? "" : T("settings.signOutGuest"))}</small></div>`;
    },
    // (expansion, round 1) the player's data: how it is kept, a file of it, the
    // backups, starting again (js/dataui.js). Import, Restore and Reset replace
    // the whole save, so not in a run.
    data(s, inRun) {
      const rescue = G.SaveManager.rescueText();
      return row({ id: "set-store", name: T("data.store"), ctl: `<span class="set-val" id="set-store-v"></span>`, desc: "", descId: "set-store-note" })
        + row({ id: "set-lastbackup", name: T("data.lastBackup"), ctl: `<span class="set-val" id="set-lastbackup-v">${esc(G.DataUI.ago(G.save.meta.lastExportAt))}</span>`, desc: T("data.lastBackupDesc") })
        + row({ id: "btn-export-save", name: T("settings.saveData"), ctl: `<span class="set-btns">${button("btn-export-save", T("settings.exportSave"))}${button("btn-import-save-settings", T("settings.importSave"), "", inRun)}</span><input type="file" id="import-save-file" class="hidden">`,
          desc: T("settings.saveDataDesc") + (inRun ? " " + T("settings.lobbyOnly") : "") })
        + (rescue ? row({ id: "btn-export-raw", name: T("data.rescue"), ctl: button("btn-export-raw", T("data.rescueBtn")), desc: T("data.rescueDesc") }) : "")
        + `<div class="set-sub">${esc(T("data.backups"))}<small>${esc(T("data.backupsDesc", { n: G.CONFIG.save.snapshots }))}</small></div><div id="set-backups"></div>`
        + row({ id: "btn-reset-progress", name: T("data.reset"), ctl: button("btn-reset-progress", T("data.resetBtn"), "btn-danger", inRun), desc: T("data.resetDesc"), locked: inRun });
    },
    // (expansion, round 7) the situation tips (js/gametips.js): on or off, all of
    // them again; and the Training Yard (js/trainingyard.js), from the menus only
    tips(s, inRun) {
      const TY = G.TrainingYard, n = Object.keys(G.save.tipsSeen || {}).length, t = G.GameTips ? G.GameTips.IDS.length : 10;
      return row({ id: "set-tips", name: T("settings.tips"), ctl: toggle("set-tips", s.tips !== false), desc: T("settings.tipsDesc") })
        + row({ id: "btn-tips-reset", name: T("settings.tipsReset"), ctl: button("btn-tips-reset", T("settings.tipsResetBtn"), "", !n), desc: T("settings.tipsResetDesc", { n, t }), descId: "set-tips-seen" })
        + (TY && TY.on() ? row({ id: "btn-train-play", name: T("settings.training"), ctl: `<span class="set-btns"><span class="set-val" id="set-train-v">${esc(TY.status())}</span>${button("btn-train-play", T("settings.trainingBtn"), "", inRun)}</span>`, desc: T("settings.trainingDesc"), locked: inRun }) : "");
    },
    // (expansion, round 2) a bug or a word to report, and the reports kept here (js/bugreport.js)
    help() {
      return row({ id: "btn-report-bug", name: T("help.report"), ctl: button("btn-report-bug", T("help.reportBtn")), desc: T("help.reportDesc") })
        + row({ id: "set-wordreports", name: T("help.words"), ctl: `<span class="set-btns"><span class="set-val" id="set-wordreports-v"></span>${button("btn-words-file", T("report.save"))}${button("btn-words-copy", T("report.copyShort"))}${button("btn-words-clear", T("help.wordsClear"))}</span>`, desc: T("help.wordsDesc") })
        + `<div class="set-sub">${esc(T("help.saved"))}<small>${esc(T("help.savedDesc", { n: G.CONFIG.diag.reports }))}</small></div><div id="set-reports"></div>`;
    },
    about() {
      return row({ id: "btn-check-update", name: T("settings.version"), nameHtml: `${esc(T("settings.version"))}`, ctl: `<span class="set-version" data-version>${esc(G.Updater ? G.Updater.label() : "")}</span>${button("btn-check-update", T("settings.checkUpdates"))}`, desc: "", descId: "set-update-note" })
        + row({ id: "btn-privacy", name: T("privacy.title"), ctl: button("btn-privacy", T("settings.privacyBtn")), desc: T("settings.privacyDesc") })
        + `<p class="set-foot">${esc(T("menu.madeWith"))}</p>`;
    },

    // ---------------- what the controls do ----------------
    bind(s, inRun) {
      const wrap = $("settings-content");
      const save = () => G.persist();
      const H = this.on = {
        "set-quality": (v) => { s.graphicsQuality = v; G.Game.applyGraphicsQuality && G.Game.applyGraphicsQuality(); },
        "set-render": (v) => { s.renderScale = v; G.Game.applyGraphicsQuality && G.Game.applyGraphicsQuality(); return pct(v); },
        "set-fpscap": (v) => { s.fpsCap = parseInt(v, 10); },
        "set-showfps": (v) => { s.showFpsCounter = v; G.UI.el("hud-fps-counter").classList.toggle("hidden", !v); },
        "set-showdraws": (v) => { s.showDrawCalls = v; },
        "set-safearea": (v) => { s.safeArea = v; G.applySafeArea(); this.show("set-safemargin", v === "manual"); },
        "set-safemargin": (v) => { s.safeMargin = Math.round(v); G.applySafeArea(); return Math.round(v) + " px"; },
        "set-speechmode": (v) => { s.speechMode = v; },
        "set-accent": (v) => { s.accent = v; this.accentNote(); G.Audio.unlock(); G.Audio.speak("vocabulary", { lang: "en" }); },
        "set-speechspeed": (v) => { s.speechSpeed = v; G.Audio.unlock(); G.Audio.speak(G.Lang.sample()); },
        "set-playonce": (v) => { s.playOnce = v; },
        "set-controlmode": (v) => { s.controlMode = v; G.Input.mode = v === "auto" ? G.Input.mode : v; G.UI.applyControlMode(); this.keysHint(); },
        "set-sens": (v) => { s.mouseSensitivity = v; return times(v); },
        "set-aimassist": (v) => { s.aimAssist = v; },
        "set-tlook": (v) => { G.TouchCfg.setLookSens(v); return times(v); },
        "set-blook": (v) => { G.TouchCfg.setBtnLookSens(v); return times(v); },
        "set-padsens": (v) => { s.padSensitivity = v; return times(v); },
        "set-shoptime": (v) => { s.shopTime = parseInt(v, 10); },                // (a shop already open keeps its clock)
        "set-campstyle": (v) => { this.setStyle({ style: v }); },
        "set-campclue": (v) => { this.setStyle({ clue: v }); },
        "set-campanswer": (v) => { this.setStyle({ answer: v }); },
        "set-spellreload": (v) => { s.spellReload = v; },                         // (from the next reload on)
        "set-autoreload": (v) => { s.autoReload = v; },
        "set-camrecoil": (v) => { s.cameraRecoil = v; return pct(v); },
        "set-camshake": (v) => { s.cameraShake = v; return pct(v); },
        "set-muzzleflash": (v) => { s.muzzleFlash = v; return pct(v); },
        "set-gore": (v) => { s.gore = v; },               // (round 4: zombies made from now on, and every death and hit)
        "set-reducemotion": (v) => { s.reduceMotion = v; G.Access.apply(); },
        "set-weaponbob": (v) => { s.weaponBob = v; return pct(v); },
        "set-screenfx": (v) => { s.screenEffects = v; G.Access.apply(); return pct(v); },
        "set-highlight": (v) => {
          s.highlightTarget = v;
          if (G.Game.zombies) G.Game.zombies.forEach((z) => { if (z.alive) { z._label = null; z.setTarget(z.isTarget); } });
        },
        "set-cluethai": (v) => { s.clueThai = v; },
        "set-explaindetail": (v) => { s.explainDetail = v; },
        "set-autocontinue": (v) => { s.autoContinue = parseInt(v, 10); },
        "set-explaincards": (v) => { s.explainCards = v; if (!v && G.ExplainCard) G.ExplainCard.hide(); },
        "set-gamespeed": (v) => { s.gameSpeed = v; return times(v); },
        "set-fontsize": (v) => { s.fontSize = v; G.UI.applyFontSizeClass(); },
        "set-colorblind": (v) => { s.colorblindMode = v; if (G.Game.state === "GAMEPLAY" && G.Game.buildWeaponViewModel) G.Game.buildWeaponViewModel(); },
        "set-headbob": (v) => { s.headBob = v; return pct(v); },
        "set-headbob-off": (v) => { s.headBobOff = v; const hb = $("set-headbob"); if (hb) hb.disabled = v; },
        // (round 3, H1) the languages
        "set-uilang": (v) => { if (G.setUILang) G.setUILang(v); },
        "set-wordlang": (v) => { this.setLangs({ word: v }); },
        "set-meanlang": (v) => { this.setLangs({ meaning: v }); },
        "set-pinyin": (v) => {
          s.pinyin = v;
          if (G.Game.zombies) G.Game.zombies.forEach((z) => { if (z.alive) { z._label = null; z.setTarget(z.isTarget); } });
        },
        "set-strictacc": (v) => { s.strictAccents = v; },
        "set-storysubs": (v) => { if (G.StoryDialogue) G.StoryDialogue.setLevel(v); else s.storySubs = v; },
        "set-storyscramble": (v) => { s.storyScramble = v; },
        "set-storycombat": (v) => { if (G.StoryDiff) G.StoryDiff.set("combat", v); else s.storyCombat = v; },     // (story series, round 11)
        "set-storylang": (v) => { if (G.StoryDiff) G.StoryDiff.set("lang", v); else s.storyLang = v; },
        // (visual series, round 1, E4) seen at once, in a run or behind the menu
        "set-brightness": (v) => { s.brightness = v; s.brightnessSet = true; if (G.Visuals && G.Visuals.ready) G.Visuals.applyGrade(G.Visuals.theme); return pct(v); },
        "set-visboost": (v) => { s.visibilityBoost = v; if (G.Visuals && G.Visuals.ready) G.Visuals.applyGrade(G.Visuals.theme); },
        // (overhaul, round 3) the captions of what is heard
        "set-captions": (v) => { s.captions = v; if (!v && G.Captions) G.Captions.clear(); },
        // (expansion, round 7) the situation tips
        "set-tips": (v) => { s.tips = v; if (!v && G.GameTips) G.GameTips.hide(); },
      };
      // the volumes: heard as they move
      this.VOLS.forEach((k) => {
        H["set-" + k] = (v) => { s[k] = v; G.Audio.applyVolumes(); return pct(v); };
      });
      // segmented choices
      wrap.querySelectorAll(".seg").forEach((g) => {
        g.querySelectorAll(".seg-o").forEach((b) => {
          b.onclick = () => { if (!b.disabled) this.pick(g, b.dataset.v); };
        });
      });
      // sliders: live, saved when let go
      wrap.querySelectorAll('input[type="range"]').forEach((inp) => {
        inp.oninput = () => {
          const h = H[inp.id], text = h ? h(parseFloat(inp.value)) : null;
          const out = $(inp.id + "-v"); if (out && text != null) out.textContent = text;
          inp.style.setProperty("--p", fill(parseFloat(inp.value), parseFloat(inp.min), parseFloat(inp.max)));
        };
        inp.onchange = () => {
          save();
          // (a test sound at the new volume)
          // (overhaul, round 3: on its own bus -- the words only from their button)
          if (inp.dataset.key && inp.dataset.key !== "speechVolume") G.Audio.testBus(inp.dataset.key.replace("Volume", ""));
        };
      });
      // switches
      wrap.querySelectorAll('input[type="checkbox"][role="switch"]').forEach((inp) => {
        inp.onchange = () => { const h = H[inp.id]; if (h) h(inp.checked); save(); this.flash(inp.closest(".sw")); };
      });
      // the buttons
      const click = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
      click("btn-hudcfg", () => G.HudCfg.openEditor());
      click("btn-hudcfg-a", () => G.HudCfg.openEditor());
      click("btn-touchcfg", () => G.TouchCfg.openEditor());
      click("btn-speech-test", () => { G.Audio.unlock(); G.Audio.speak(G.Lang.sample()); });
      // (overhaul, round 3) each fader's test sound, on its own bus
      wrap.querySelectorAll(".set-vtest").forEach((b) => { b.onclick = () => G.Audio.testBus(b.dataset.key.replace("Volume", "")); });
      click("btn-lang-swap", () => { if (!inRun) this.setLangs({ word: G.Lang.meaning(), meaning: G.Lang.word() }); });
      click("btn-reset-keybinds", () => { s.keybinds = G.defaultKeybinds(); save(); this.render(); });
      wrap.querySelectorAll(".keybind-btn").forEach((b) => { b.onclick = () => { b.textContent = "..."; G.Input.rebindingAction = b.dataset.action; }; });
      click("btn-settings-customvocab", () => G.CustomVocabUI.open("screen-settings"));
      click("btn-set-signin", () => G.Account.signIn(() => this.render()));
      click("btn-signout", () => G.Account.signOut(() => this.render()));
      click("btn-delete-account", () => G.Account.deleteAccount(() => this.render()));
      G.DataUI.bind();
      G.BugReport.bind();
      click("btn-privacy", () => this.openPrivacy());
      click("btn-brightcal", () => { if (G.BrightnessCal) G.BrightnessCal.open("settings"); });
      // (expansion, round 7) every tip unseen again; the Training Yard (not in a run)
      click("btn-tips-reset", () => { if (G.GameTips) G.GameTips.reset(); this.render(); const d = $("set-tips-seen"); if (d) this.flash(d); });
      click("btn-train-play", () => { if (!inRun && G.TrainingYard) G.TrainingYard.open(); });
      // (C1) a look for a newer version now
      click("btn-check-update", async () => {
        const note = $("set-update-note");
        note.textContent = T("settings.checking");
        const r = G.Updater ? await G.Updater.checkNow() : "dev";
        note.textContent = T("settings.update." + r, { v: G.Updater && G.Updater.pending ? "v" + G.Updater.pending.version : "" });
        this.dots();
        // (from the lobby's Settings: straight to Update; in a run, it waits for the lobby)
        if (r === "found") { if (G.Game.state === "MENU") G.Updater.showUpdate(); else G.Updater._offerLater = true; }
      });
      // the categories: a tap, or the focus arriving (keys, a controller)
      $("set-cats").querySelectorAll(".set-cat").forEach((b) => {
        b.onclick = () => this.select(b.dataset.cat);
        b.onfocus = () => this.select(b.dataset.cat);
      });
      this.accentNote();
    },
    // a segmented choice made: lit, applied, saved
    pick(g, v) {
      if (g.dataset.value === String(v)) return;
      g.dataset.value = v;
      let picked = null;
      g.querySelectorAll(".seg-o").forEach((o) => {
        const on = o.dataset.v === String(v);
        o.classList.toggle("on", on); o.setAttribute("aria-checked", on);
        if (on) picked = o;
      });
      const h = this.on[g.id];
      if (h) h(v);
      G.persist();
      this.flash(picked);
    },
    // the glow of a choice just made
    flash(el) { if (!el) return; el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); },
    show(rowId, on) { const r = document.querySelector(`#settings-content [data-row="${rowId}"]`); if (r) r.classList.toggle("hidden", !on); },
    // the campaign's Learning Style (js/campstyle.js keeps the same setting)
    setStyle(p) {
      const s = G.save.settings, pr = G.Learn.preset(s.campaignStyle || "adaptive");
      const cur = { style: pr && pr.custom ? "custom" : s.campaignStyle, clue: pr && pr.custom ? pr.clue : ($("set-campclue") || {}).dataset.value || "definition", answer: pr && pr.custom ? pr.answer : ($("set-campanswer") || {}).dataset.value || "shoot" };
      Object.assign(cur, p);
      const id = cur.style === "custom" ? G.Learn.customId(cur.clue, cur.answer) : cur.style;
      if (G.Learn.campaignStyleOk(id)) s.campaignStyle = id;
      this.show("set-campclue", cur.style === "custom");
      this.show("set-campanswer", cur.style === "custom");
    },
    accentNote() {
      const el = $("set-accent-note");
      if (!el) return;
      const s = G.save.settings, a = s.accent || "british", A = G.Audio;
      const names = A.voices().map((v) => v.name.replace(/^Microsoft |^Google /, "").split(/ [-(]/)[0] + " (" + v.lang + ")");
      // (the voices come a moment after the page: say so when they do)
      if (!names.length && "speechSynthesis" in window && speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged", () => this.accentNote(), { once: true });
      el.textContent = !names.length ? T("settings.accentNone")
        : (a !== "mixed" && !A.hasAccent(a) ? T("settings.accentMissing", { a: T("settings.accent." + a) }) + " " : "") + T("settings.accentVoices", { list: names.join(", ") });
    },
    // the red dots: not signed in; no backup file for a while; a new version out
    dots() {
      const dot = (c, on) => { const d = document.querySelector(`#set-cat-${c} .sc-dot`); if (d) d.classList.toggle("hidden", !on); };
      dot("account", !(G.Account && G.Account.state().signedIn));
      dot("data", G.SaveManager.backupOverdue());
      dot("about", !!(G.Updater && G.Updater.pending));
    },
    keysHint() {
      const el = $("set-keys");
      if (el) el.textContent = T(G.Input.padActive ? "settings.keysPad" : "settings.keysKbd");
    },

    // ---------------- moving about ----------------
    select(cat) {
      if (!CATS.some((c) => c.id === cat)) return;
      const sec = $("set-sec-" + cat);
      if (cat === this.cat && sec && !sec.classList.contains("hidden")) return;
      this.cat = cat;
      CATS.forEach((c) => {
        const b = $("set-cat-" + c.id), sec = $("set-sec-" + c.id), on = c.id === cat;
        if (b) { b.classList.toggle("on", on); b.setAttribute("aria-selected", on); if (on) b.setAttribute("data-pad-start", ""); else b.removeAttribute("data-pad-start"); }
        if (sec) sec.classList.toggle("hidden", !on);
      });
      const panel = $("settings-content"); if (panel) panel.scrollTop = 0;
    },
    cycle(d) {
      const i = CATS.findIndex((c) => c.id === this.cat);
      const next = CATS[(i + d + CATS.length) % CATS.length].id;
      this.select(next);
      const b = $("set-cat-" + next);
      if (b && G.Input.mode !== "touch") { b.focus({ preventScroll: true }); if (G.Pad.focused) G.Pad.setFocus(b); }
    },
    back() {
      if (this._privacy) { this.closePrivacy(); return; }
      if (G.UI._settingsReturn === "screen-pause") G.UI.showScreen("screen-pause");
      else G.UI.goToMainMenu();
    },
    // the rows of the shown category, top to bottom: where up and down go
    stops() {
      const sec = $("set-sec-" + this.cat);
      if (!sec) return [];
      const out = [];
      sec.querySelectorAll(".set-row:not(.hidden), .set-profile, .keybind-row, .set-actions, .set-bar").forEach((r) => {
        const on = r.querySelector(".seg-o.on:not([disabled])") || r.querySelector("button:not([disabled]), input:not([disabled]):not([type=file])");
        if (on && on.getClientRects().length) out.push(on);
      });
      return out;
    },
    // keys on this page (from G.onKeyDown, before the game's own)
    onKey(e) {
      if (G.UI._currentScreen !== "screen-settings" || G.Modal.isOpen() || G.Input.rebindingAction) return false;
      const k = e.code, a = document.activeElement;
      const prevent = () => { if (e.preventDefault) e.preventDefault(); };
      if (k === "Escape" || k === "Backspace") { prevent(); this.back(); return true; }
      if (k === "KeyQ" || k === "PageUp") { prevent(); this.cycle(-1); return true; }
      if (k === "KeyE" || k === "PageDown") { prevent(); this.cycle(1); return true; }
      const inNav = a && a.closest && a.closest("#set-cats");
      if (k === "ArrowUp" || k === "ArrowDown") {
        prevent();
        const d = k === "ArrowUp" ? -1 : 1;
        if (inNav) { this.cycle(d); return true; }
        const list = this.stops();
        const cur = a && list.findIndex((x) => x === a || (x.closest(".set-row, .keybind-row, .set-actions, .set-bar, .set-profile") && x.closest(".set-row, .keybind-row, .set-actions, .set-bar, .set-profile") === (a.closest && a.closest(".set-row, .keybind-row, .set-actions, .set-bar, .set-profile"))));
        const next = list[cur < 0 ? 0 : Math.max(0, Math.min(list.length - 1, cur + d))];
        if (next) next.focus({ preventScroll: false });
        return true;
      }
      if (k === "ArrowLeft" || k === "ArrowRight") {
        const d = k === "ArrowLeft" ? -1 : 1;
        if (inNav) { if (d > 0) { const f = this.stops()[0]; if (f) { prevent(); f.focus(); } } return true; }
        if (a && a.closest && a.closest(".seg")) { prevent(); if (!this.segStep(a, d) && d < 0) this.toNav(); return true; }
        if (a && a.type === "range") return false;          // the slider's own
        if (d < 0) { prevent(); this.toNav(); return true; }
        return false;
      }
      if ((k === "Enter" || k === "NumpadEnter") && a && a.type === "checkbox") { prevent(); a.click(); return true; }
      return false;
    },
    toNav() { const b = $("set-cat-" + this.cat); if (b) b.focus({ preventScroll: true }); },
    // left / right on a segmented choice: the next one along, chosen
    // (false at the end: nothing that way)
    segStep(el, d) {
      const g = el.closest(".seg"), opts = Array.from(g.querySelectorAll(".seg-o:not([disabled])"));
      const i = opts.indexOf(el.closest(".seg-o")), next = opts[i + d];
      if (!next) return false;
      this.pick(g, next.dataset.v);
      next.focus({ preventScroll: true });
      if (G.Pad.focused) G.Pad.setFocus(next);
      return true;
    },

    // ---------------- the privacy policy ----------------
    openPrivacy() {
      $("privacy-body").innerHTML = T("privacy.body");
      $("privacy").classList.remove("hidden");
      this._privacy = true;
      $("btn-privacy-close").onclick = () => this.closePrivacy();
      G.Modal.open("privacy", { keys: (e) => {
        if (e.code === "Escape" || e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Backspace") { if (e.preventDefault) e.preventDefault(); this.closePrivacy(); return true; }
        if (e.code === "ArrowDown" || e.code === "ArrowUp") { $("privacy-body").scrollTop += e.code === "ArrowDown" ? 60 : -60; return true; }
        return true;
      } });
      $("privacy-body").scrollTop = 0;
      setTimeout(() => { if (G.Input.mode !== "touch") $("btn-privacy-close").focus({ preventScroll: true }); }, 0);
    },
    closePrivacy() {
      if (!this._privacy) return;
      this._privacy = false;
      $("privacy").classList.add("hidden");
      G.Modal.close("privacy");
      const b = $("btn-privacy");
      if (b && G.Input.mode !== "touch") { b.focus({ preventScroll: true }); if (G.Pad.focused) G.Pad.setFocus(b); }
    },
  };

  G.SettingsUI.parts = { row, button };           // (js/dataui.js: the backups, drawn once they have been read)

  // (new series, round 2, F) the screen-edge margin: Auto takes what the
  // device reports (a notch, rounded corners); Manual, the player's own --
  // every padding that keeps clear of the edges reads --sa-l/r/t/b (css)
  // (round 3) the menus in another language, or the words in other
  // languages: the page drawn again where it is; the voice known at last
  ["vz-uilang", "vz-langs", "vz-voices"].forEach((ev) => window.addEventListener(ev, () => {
    if (G.UI && G.UI._currentScreen === "screen-settings" && G.save) G.SettingsUI.render();
  }));

  G.applySafeArea = function () {
    const s = G.save && G.save.settings, root = document.documentElement.style;
    if (!s || s.safeArea !== "manual") { ["l", "r", "t", "b"].forEach((k) => root.removeProperty("--sa-" + k)); return; }
    const m = Math.max(0, Math.min(60, Math.round(s.safeMargin))) + "px", half = Math.round(Math.max(0, Math.min(60, s.safeMargin)) / 2) + "px";
    root.setProperty("--sa-l", m); root.setProperty("--sa-r", m); root.setProperty("--sa-t", half); root.setProperty("--sa-b", half);
  };
})();

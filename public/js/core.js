// ============================================================
// CORE: utils, save system, word-stats, input manager
// ============================================================
window.G = window.G || {};

// ---------------- Seeded RNG (mulberry32) ----------------
G.makeRng = function (seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
G.rng = Math.random; // default; swapped for seeded daily-challenge runs
G.dateSeed = function (d) {
  d = d || new Date();
  const s = `${d.getFullYear()}${d.getMonth()}${d.getDate()}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h >>> 0;
};
G.pick = function (arr) { return arr[Math.floor(G.rng() * arr.length)]; };
G.randRange = function (min, max) { return min + G.rng() * (max - min); };
G.shuffle = function (arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(G.rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------------- Save system ----------------
const SAVE_KEY = "vocabZombie_save_v1";

G.defaultSave = function () {
  return {
    unlockedLevels: [1],
    levelHighScores: {},          // {levelId: score}
    dailyHighScores: {},          // {"YYYY-M-D": score}
    endlessHighScore: 0,
    endlessHighWave: 0,
    leaderboards: { level1: [], level2: [], level3: [], daily: [], endless: [] },
    wordStats: {},                // {entry id (G.wordKey): {correct, wrong, lastCorrect}}
    wordStatsVersion: 2,          // 1: keyed by the word as typed; 2: by word-bank entry id (G.migrateWordStats)
    achievements: {},             // {id: true}
    unlockedWeapons: ["pistol"],
    // (expansion, round 5) attachments and skins: what learning unlocked {id: day},
    // the choices per gun and per family, the forms of words answered, the best runs
    attach: { v: 1, unlocked: {}, loadout: {}, family: {}, forms: {}, spellBest: 0, bossesBest: 0 },
    settings: {
      controlMode: "auto",        // auto | desktop | touch
      fpsCap: 60,
      showFpsCounter: false,
      graphicsQuality: "medium",  // vlow | low | medium | high | vhigh
      gameSpeed: 1,
      fontSize: "medium",         // small | medium | large
      colorblindMode: false,
      headBob: 1,                 // camera bob strength 0..1 (Accessibility)
      headBobOff: false,          // turns the camera bob and sway off entirely
      mouseSensitivity: 1,
      keybinds: G.defaultKeybinds ? G.defaultKeybinds() : {},
      storySubs: "full",          // (story series, round 2) a chapter's subtitles: full | key (its words only) | en (none)
      storyScramble: true,        // (story series, round 10) Principal Somsak's megaphone swaps the labels' letters (Accessibility)
      // (story series, round 11) the two difficulty axes, Story Mode's own (decision D7: js/story/difficulty.js)
      storyCombat: "normal",      // story | normal | hard: the damage taken, the zombies, the rounds found
      storyLang: "ielts55",       // beginner | ielts55 | ielts7: the kinds of question, the look-alikes, the subtitles
      musicVolume: 0.6,
      sfxVolume: 0.8,
      ambientVolume: 0.6,         // category J4
      speechVolume: 0.9,
      // (overhaul, round 3) the mixer's other faders: the whole game, the
      // player's guns, the menus and answers; what is heard said in words
      masterVolume: 1,
      weaponsVolume: 0.8,
      uiVolume: 0.8,
      captions: false,
      speechMode: "after",        // off | after (read the word once answered) | before (read the new target aloud)
      shopTime: 45,               // seconds in the shop between waves: 30 | 45 | 60 | 0 (no limit, wait for Ready)
      hudScale: {},               // {all, hp, stamina, ...}: HUD sizes, 1 when absent (js/hudcfg.js)
      spellReload: false,         // (vocabulary series, round 2, D2) reloading asks for a word first
      // (vocabulary series, round 3)
      clueThai: "auto",           // F: the Thai beside an English definition: auto (boxes 1-2) | always | never
      accent: "british",          // G3: mixed | british | american | australian (from the device's voices)
      speechSpeed: "normal",      // G3: normal | slow (0.8)
      playOnce: false,            // G3: a spoken clue is heard once only, as in the IELTS test
      highlightTarget: false,     // the target's word drawn in yellow (as before round 3) -- a helper: no box moves
      // (round 4, J2) how a campaign level asks its words: adaptive | classic |
      // custom:<clue>+<answer> (js/campstyle.js)
      campaignStyle: "adaptive",
      // (new series, round 1, B3) aim assist on a touch screen or a controller
      aimAssist: "medium",        // off | low | medium | high
      // (new series, round 2, F) the new Settings page's additions
      renderScale: 1,             // Render Resolution: the 3D view's sharpness, 0.5-1 of what the quality gives
      safeArea: "auto",           // the screen-edge margin: auto (what the device reports) | manual
      safeMargin: 24,             // ...manual: px from the left and right edges (half that top and bottom), 0-60
      padSensitivity: 1,          // a controller's look speed, 0.3-2.5
      // (round 3, H1) languages: the menus' (UI), the words learnt (Word) and
      // their meanings (Meaning, never the Word Language); a save from before
      // languages is English menus, English words, Thai meanings
      uiLang: "en",               // th | en | zh | fr
      wordLang: "en",
      meaningLang: "th",
      pinyin: true,               // (H4) pinyin over Chinese -- turned on when Chinese becomes the Word Language
      strictAccents: false,       // (H5) French spelling: a missing accent is wrong (off: right, the accent shown)
      // (visual series, round 1, E4) how bright the night looks, x the film's
      // exposure (0.6-1.6); shadows lifted further for those who see badly in
      // the dark; whether the calibration screen has been shown (first launch)
      brightness: 1,
      visibilityBoost: false,
      brightnessSet: false,
      // (overhaul, round 1) the weapon: an empty magazine reloads by itself;
      // how far a shot kicks the view (Camera Recoil) and how much hits and
      // blasts shake it (Camera Shake), 0-1 -- the gun's own kick stays
      autoReload: true,
      cameraRecoil: 1,
      cameraShake: 1,
      // (overhaul, round 2) the muzzle flash, 0-1: 0 = no light, only a faint flash at the muzzle
      muzzleFlash: 1,
      gore: "full",                // (overhaul, round 4) Blood & Gore: full | reduced | off
      reduceMotion: false,         // (overhaul, round 5) no camera sway or parallax in the Main Menu
      // (overhaul, round 7) the answers explained (js/explain.js): Short (More
      // for the rest) or Full at once; a right answer going on by itself after
      // 2 or 4 seconds (0: Continue); the cards under the word box while shooting
      explainDetail: "short",
      autoContinue: 2,
      explainCards: true,
      // (overhaul, round 8) Accessibility: how much the gun in hand bobs and
      // sways as you move (0-1), and how strong the effects over the whole
      // screen are -- a hit's red edge, low health, Focus Time, a boss's
      // lightning, a mystery box (0-1)
      weaponBob: 1,
      screenEffects: 1,
      tips: true,                  // (expansion, round 7) the situation tips (Settings > Tips)
    },
    importedSets: {},             // {id: {name, words:[[en,th],...]}}
    customWords: { level1: [], level2: [], level3: [] },   // words the player added to each level ([[en,th] or [en,th,{definition,...}],...])
    notes: { level1: [], level2: [], level3: [] },          // story notes kept in the journal (ids), round 3
    bosses: { seen: {}, defeated: {} },                      // the Boss Codex: {bossId: times met / beaten}, round 2
    checkpoints: {},                                         // {level1: the run kept after wave 10}, round 3 (js/checkpoint.js)
    // (vocabulary series, round 2) boxes, confused pairs, the Daily Review
    // streak -- js/srs.js (G.Learning.normalize)
    learn: G.Learning ? G.Learning.normalize({}) : null,
    learnSeen: {},          // the spelling intros seen, per input: intro_keys, intro_touch, intro_pad (js/study.js)
    tutorialDone: false,    // the tutorial's cards (js/tutorial.js)
    tutorialSeen: {},
    // (expansion, round 7) the Training Yard: done, skipped, the step it was left
    // at (its checkpoint), whether it has been offered (js/trainingyard.js); and
    // the situation tips already shown (js/gametips.js)
    training: { done: false, skipped: false, step: 0, offered: false, finishedAt: 0 },
    tipsSeen: {},
    // (story series, round 1) Story Mode, per chapter once it is first played
    // (js/story/story.js, G.normalizeStory below): started, done, the prologue
    // done (Skip Prologue), the scene reached, the checkpoint, the choices kept for
    // later chapters, what was collected, the chapter's achievements, the answers
    // right and wrong, the time played, the best time
    story: { ch: {} },
    // (expansion, round 1) the player's public face (the accounts, later) and
    // the save's own record (js/savemanager.js): rev counts its writes
    profile: { name: "", avatar: null, publicId: null },
    meta: { createdAt: 0, updatedAt: 0, rev: 0, deviceId: "", gameVersion: "", playSec: 0, lastExportAt: 0, exportMark: 0, nudgeAt: 0 },
  };
};

G.save = null;

// (story series, round 1) Story Mode's part of the save, made valid: a chapter
// is "ch" and its number; everything in it of the right type and size, or its
// default. A chapter is kept only once it has been played (G.Story.data makes it).
G.normalizeStory = function (raw) {
  const part = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  const num = (v, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };
  const int = (v, lo, hi) => Math.floor(num(v, lo, hi));
  const ID = /^[a-zA-Z0-9_]{1,32}$/;
  // (story round 2: a checkpoint's flags name what happened -- "msg:beam1", "chose:pencil")
  const FLAG = /^[a-zA-Z0-9_:-]{1,48}$/;
  const flagList = (a, n) => (Array.isArray(a) ? Array.from(new Set(a.filter((x) => typeof x === "string" && FLAG.test(x)))).slice(0, n) : []);
  const ids = (a, n) => (Array.isArray(a) ? Array.from(new Set(a.filter((x) => typeof x === "string" && ID.test(x)))).slice(0, n) : []);
  // (story round 10) the play-through's words: a word's key (js/wordbank.js G.wordKey) -> [box when first met in it,
  // box now, wrong, right]; at most 400
  const WKEY = /^[\w@' .:-]{1,60}$/;
  const words = (o) => {
    const out = {};
    Object.keys(part(o)).slice(0, 400).forEach((k) => {
      const v = o[k];
      if (WKEY.test(k) && Array.isArray(v) && v.length === 4) out[k] = [int(v[0], 0, 6), int(v[1], 0, 6), int(v[2], 0, 1e5), int(v[3], 0, 1e5)];
    });
    return out;
  };
  const ch = part(part(raw).ch), out = { ch: {} };
  Object.keys(ch).forEach((key) => {
    if (!/^ch\d{1,2}$/.test(key)) return;
    const c = part(ch[key]), cp = c.cp && typeof c.cp === "object" && !Array.isArray(c.cp) ? c.cp : null;
    const choices = {}, ach = {};
    Object.keys(part(c.choices)).forEach((k) => { const v = c.choices[k]; if (ID.test(k) && typeof v === "string" && ID.test(v)) choices[k] = v; });
    Object.keys(part(c.achievements)).forEach((k) => { if (ID.test(k) && c.achievements[k]) ach[k] = true; });
    let point = null;
    if (cp) {
      const ammo = {};
      Object.keys(part(cp.ammo)).forEach((g) => { const a = cp.ammo[g]; if (ID.test(g) && Array.isArray(a) && a.length === 2) ammo[g] = [int(a[0], 0, 9999), int(a[1], 0, 99999)]; });
      const opt = (raw, lim) => { if (raw === null || raw === undefined || raw === "") return null; const v = Number(raw); return Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : null; };
      point = { scene: int(cp.scene, 0, 40), beat: int(cp.beat, 0, 200), at: num(cp.at, 0, 1e13), hp: num(cp.hp, 0, 1e4),
        guns: ids(cp.guns, 10), melee: typeof cp.melee === "string" && ID.test(cp.melee) ? cp.melee : "", ammo, flags: flagList(cp.flags, 120),
        x: opt(cp.x, 5000), y: opt(cp.y, 500), z: opt(cp.z, 5000), yaw: opt(cp.yaw, 7) };   // (story round 4: y, the storey)
    }
    out.ch[key] = {
      started: !!c.started, done: !!c.done, prologueDone: !!c.prologueDone, scene: int(c.scene, 0, 40), cp: point,
      choices, collected: ids(c.collected, 80), achievements: ach,
      right: int(c.right, 0, 1e7), wrong: int(c.wrong, 0, 1e7), time: num(c.time, 0, 1e7), best: num(c.best, 0, 1e7),
      finishedAt: num(c.finishedAt, 0, 1e13), runs: int(c.runs, 0, 1e6),
      // this play-through (from the start or Skip Prologue to the end, over its checkpoints): the summary's figures
      curTime: num(c.curTime, 0, 1e7), curRight: int(c.curRight, 0, 1e7), curWrong: int(c.curWrong, 0, 1e7), curWords: words(c.curWords),
      // (round 11) LEXA Assist presses in this play-through (No Shortcuts: none) and in all
      curAssist: int(c.curAssist, 0, 1e6), assists: int(c.assists, 0, 1e7),
    };
  });
  return out;
};

// One place that turns ANY stored or imported object into a valid save:
// fills in fields added since it was written, and repairs fields of the wrong
// type instead of letting them crash the level select three screens later.
// Load and import both go through here, so they can never disagree.
G.normalizeSave = function (data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("not a save object");
  const def = G.defaultSave();
  const s = Object.assign({}, def, data);
  s.settings = Object.assign({}, def.settings, data.settings || {});
  const oldKb = (data.settings || {}).keybinds || {};
  s.settings.keybinds = Object.assign({}, def.settings.keybinds, oldKb);
  // An action added since the save was written (weapon slots 6 and 7) takes
  // its default key only if the player has not already given that key to
  // something else; otherwise it starts unbound rather than doubling up.
  Object.keys(def.settings.keybinds).forEach((a) => {
    if (a in oldKb) return;
    const code = def.settings.keybinds[a];
    if (Object.keys(oldKb).some((b) => oldKb[b] === code)) s.settings.keybinds[a] = "";
  });
  if (![30, 45, 60, 0].includes(s.settings.shopTime)) s.settings.shopTime = def.settings.shopTime;
  if (!["full", "key", "en"].includes(s.settings.storySubs)) s.settings.storySubs = def.settings.storySubs;   // (story series, round 2)
  if (!["story", "normal", "hard"].includes(s.settings.storyCombat)) s.settings.storyCombat = def.settings.storyCombat;   // (story series, round 11)
  if (!["beginner", "ielts55", "ielts7"].includes(s.settings.storyLang)) s.settings.storyLang = def.settings.storyLang;
  s.leaderboards = Object.assign({}, def.leaderboards, data.leaderboards || {});
  if (!Array.isArray(s.unlockedLevels)) s.unlockedLevels = [1];
  s.unlockedLevels = s.unlockedLevels.filter((n) => Number.isInteger(n) && n >= 1 && n <= 3);
  if (!s.unlockedLevels.includes(1)) s.unlockedLevels.unshift(1);
  if (!Array.isArray(s.unlockedWeapons)) s.unlockedWeapons = ["pistol"];
  s.unlockedWeapons = s.unlockedWeapons.filter((id) => typeof id === "string");
  // (expansion, round 5) a save from before attachments gets the empty set; a broken one is mended
  s.attach = G.Attach ? G.Attach.normalize(s.attach) : (s.attach && typeof s.attach === "object" ? s.attach : JSON.parse(JSON.stringify(def.attach)));
  ["wordStats", "achievements", "levelHighScores", "dailyHighScores", "importedSets", "customWords"].forEach((k) => {
    if (!s[k] || typeof s[k] !== "object" || Array.isArray(s[k])) s[k] = def[k] || {};
  });
  // word stats: by word-bank entry id, old keys moved over (see below); a key
  // with "@zh", "@fr", "@th" is the same word learnt in that language (round 3)
  s.wordStats = G.migrateWordStats(s.wordStats);
  s.wordStatsVersion = 2;
  // (vocabulary series, round 2) the boxes: kept as they were, or -- a save
  // from before them -- started from the word stats (C5: every word already
  // met in a box by its accuracy, due today)
  if (G.Learning) s.learn = G.Learning.normalize(data.learn, s.wordStats);
  s.settings.spellReload = !!s.settings.spellReload;
  // (round 3) the listening and clue settings: a value it does not know is the default
  const oneOf = (k, list) => { if (!list.includes(s.settings[k])) s.settings[k] = def.settings[k]; };
  oneOf("clueThai", ["auto", "always", "never"]);
  oneOf("accent", ["mixed", "british", "american", "australian"]);
  oneOf("speechSpeed", ["normal", "slow"]);
  oneOf("aimAssist", ["off", "low", "medium", "high"]);
  // (new series, round 2) a save from before them gets the defaults above; a
  // number out of range is brought back into it
  oneOf("safeArea", ["auto", "manual"]);
  const num = (k, lo, hi) => { const v = Number(s.settings[k]); s.settings[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def.settings[k]; };
  num("renderScale", 0.5, 1); num("safeMargin", 0, 60); num("padSensitivity", 0.3, 2.5);
  // (visual series, round 1) a save from before it: brightness 1, no boost,
  // and the calibration screen once, the next time the game opens
  num("brightness", 0.6, 1.6);
  s.settings.visibilityBoost = !!s.settings.visibilityBoost;
  s.settings.brightnessSet = !!s.settings.brightnessSet;
  s.settings.playOnce = !!s.settings.playOnce;
  // (overhaul, round 1) a save from before: Auto Reload on, the view's recoil and shake at full
  s.settings.autoReload = s.settings.autoReload !== false;
  num("cameraRecoil", 0, 1); num("cameraShake", 0, 1); num("muzzleFlash", 0, 1);
  // (overhaul, round 4) a save from before Blood & Gore: Full, as the game always was
  oneOf("gore", ["full", "reduced", "off"]);
  s.settings.reduceMotion = !!s.settings.reduceMotion;     // (overhaul, round 5)
  // (overhaul, round 7) a save from before the explanations: Short, 2 seconds, cards on
  oneOf("explainDetail", ["short", "full"]);
  if (![0, 2, 4].includes(s.settings.autoContinue)) s.settings.autoContinue = def.settings.autoContinue;
  s.settings.explainCards = s.settings.explainCards !== false;
  // (overhaul, round 8) a save from before: the gun's bob and the screen effects at full
  num("weaponBob", 0, 1); num("screenEffects", 0, 1);
  oneOf("fontSize", ["small", "medium", "large"]);
  // (overhaul, round 3) a save from before the Master, Weapons and UI faders:
  // the guns and the menus start where the old Sound Effects fader was (they
  // were on it), the Master at full; captions off
  const was = data.settings || {};
  ["weaponsVolume", "uiVolume"].forEach((k) => { if (!(k in was)) s.settings[k] = Number.isFinite(Number(was.sfxVolume)) ? Number(was.sfxVolume) : def.settings[k]; });
  num("masterVolume", 0, 1); num("weaponsVolume", 0, 1); num("uiVolume", 0, 1);
  num("musicVolume", 0, 1); num("sfxVolume", 0, 1); num("ambientVolume", 0, 1); num("speechVolume", 0, 1);
  s.settings.captions = !!s.settings.captions;
  // (round 3, H1) the three languages: one of the four each, the Meaning Language
  // never the Word Language (if a save says so, the meaning goes back to the default)
  const LANGS = ["th", "en", "zh", "fr"];
  ["uiLang", "wordLang", "meaningLang"].forEach((k) => { if (!LANGS.includes(s.settings[k])) s.settings[k] = def.settings[k]; });
  if (s.settings.meaningLang === s.settings.wordLang) s.settings.meaningLang = s.settings.wordLang === "th" ? "en" : "th";
  s.settings.pinyin = s.settings.pinyin !== false;
  s.settings.strictAccents = !!s.settings.strictAccents;
  s.settings.highlightTarget = !!s.settings.highlightTarget;
  // (round 4) a campaign style it does not know is Adaptive
  if (G.Learn && !G.Learn.campaignStyleOk(s.settings.campaignStyle)) s.settings.campaignStyle = def.settings.campaignStyle;
  // leaderboards: lists of {score, date, ...} -- the boards of the modes
  // (review, mode_*) come and go with what was played; anything else is dropped
  const lb = {};
  Object.keys(s.leaderboards).forEach((k) => {
    if (!/^[a-z0-9_]+$/.test(k) || !Array.isArray(s.leaderboards[k])) return;
    lb[k] = s.leaderboards[k].filter((e) => e && typeof e === "object" && Number.isFinite(Number(e.score))).slice(0, 10);
  });
  s.leaderboards = Object.assign({}, def.leaderboards, lb);
  const seen = data.learnSeen;
  s.learnSeen = {};
  // (round 3: and the first look at each newer mode, mode_<id>)
  if (seen && typeof seen === "object" && !Array.isArray(seen)) Object.keys(seen).forEach((k) => { if (/^(intro_(keys|touch|pad)|mode_[a-z]+)$/.test(k) && seen[k] === true) s.learnSeen[k] = true; });
  // custom words: three lists of [word, meaning] string pairs, each with an
  // optional third item of extra fields (definition, synonyms, example,
  // collocations, topic, pos, and -- round 3 -- the languages wl and ml when
  // they are not English and Thai: G.cleanCustomExtra); nothing else
  const cw = {};
  Object.keys(def.customWords).forEach((key) => {
    const list = Array.isArray(s.customWords[key]) ? s.customWords[key] : [];
    cw[key] = list.filter((p) => Array.isArray(p) && typeof p[0] === "string" && typeof p[1] === "string" && p[0].trim() && p[1].trim())
      .map((p) => { const x = G.cleanCustomExtra(p[2]); return x ? [p[0], p[1], x] : [p[0], p[1]]; });
  });
  s.customWords = cw;
  // story notes: per level, a list of note ids (strings), no repeats
  const nt = {};
  const rawNotes = s.notes && typeof s.notes === "object" && !Array.isArray(s.notes) ? s.notes : {};
  Object.keys(def.notes).forEach((key) => {
    const list = Array.isArray(rawNotes[key]) ? rawNotes[key] : [];
    nt[key] = list.filter((id, i) => typeof id === "string" && id && list.indexOf(id) === i);
  });
  s.notes = nt;
  // bosses met and beaten: counts per boss id, nothing else
  const rawB = s.bosses && typeof s.bosses === "object" && !Array.isArray(s.bosses) ? s.bosses : {};
  const counts = (o) => {
    const out = {};
    if (o && typeof o === "object" && !Array.isArray(o)) Object.keys(o).forEach((k) => { const n = Math.floor(Number(o[k])); if (/^[a-z]+$/.test(k) && n > 0) out[k] = Math.min(n, 1e6); });
    return out;
  };
  s.bosses = { seen: counts(rawB.seen), defeated: counts(rawB.defeated) };
  // checkpoints: one per level, well-formed or dropped (js/checkpoint.js)
  s.checkpoints = G.Checkpoint ? G.Checkpoint.normalize(s.checkpoints) : (s.checkpoints && typeof s.checkpoints === "object" ? s.checkpoints : {});
  // (expansion, round 1) a save from before these: empty, filled in by js/savemanager.js
  s.tutorialDone = !!data.tutorialDone;
  const ts = data.tutorialSeen;
  s.tutorialSeen = {};
  if (ts && typeof ts === "object" && !Array.isArray(ts)) Object.keys(ts).forEach((k) => { if (ts[k]) s.tutorialSeen[k] = true; });
  // (expansion, round 7) the Training Yard and the tips: a save from before has
  // neither -- not played, not offered, no tip seen; a step out of range is 0
  const tr = data.training && typeof data.training === "object" && !Array.isArray(data.training) ? data.training : {};
  const tStep = Math.floor(Number(tr.step)), tAt = Number(tr.finishedAt);
  s.training = { done: !!tr.done, skipped: !!tr.skipped, step: Number.isFinite(tStep) ? Math.max(0, Math.min(10, tStep)) : 0, offered: !!tr.offered, finishedAt: Number.isFinite(tAt) && tAt > 0 ? tAt : 0 };
  const tps = data.tipsSeen;
  s.tipsSeen = {};
  if (tps && typeof tps === "object" && !Array.isArray(tps)) Object.keys(tps).forEach((k) => { if (/^[a-zA-Z]{1,24}$/.test(k) && tps[k]) s.tipsSeen[k] = true; });
  s.settings.tips = s.settings.tips !== false;
  s.story = G.normalizeStory(data.story);   // (story series, round 1)
  const part = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  const text = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  const count = (v) => { v = Number(v); return Number.isFinite(v) && v > 0 ? v : 0; };
  const p = part(data.profile), m = part(data.meta);
  s.profile = { name: text(p.name, 64), avatar: typeof p.avatar === "string" ? p.avatar : null, publicId: typeof p.publicId === "string" ? p.publicId : null };
  s.meta = { createdAt: count(m.createdAt), updatedAt: count(m.updatedAt), rev: Math.floor(count(m.rev)), deviceId: text(m.deviceId, 40), gameVersion: text(m.gameVersion, 40),
    playSec: count(m.playSec), lastExportAt: count(m.lastExportAt), exportMark: count(m.exportMark), nudgeAt: count(m.nudgeAt) };
  return s;
};

// Word stats used to be keyed by the word as the game showed it. Since the
// word bank they are keyed by entry id (G.wordKey). For almost every word
// the two are the same -- the ids ARE the old words, "minimize" and
// "organize" included, though the words now show as "minimise" and
// "organise". What changes: words merged into another family ("consist"
// into consistent, "incompatible" into compatible) and any key saved under
// another spelling. Their counts are added to the id's, the most recent
// lastCorrect kept, any other field of the id's own record kept; nothing is
// dropped but records that are not objects. The player's own words and
// practice-set words keep their lower-cased keys. Safe to run again.
G.migrateWordStats = function (ws) {
  const out = {};
  if (!ws || typeof ws !== "object" || Array.isArray(ws)) return out;
  // (a page without js/wordbank.js keeps the keys as they are)
  if (!G.wordKey) G.wordKey = (w) => String(Array.isArray(w) ? w[0] : w).trim().toLowerCase();
  // (round 3: old keys are English words -- G.wordKey.en -- whatever language is chosen now)
  const keyOf = G.wordKey && G.wordKey.en ? G.wordKey.en : (w) => String(Array.isArray(w) ? w[0] : w).trim().toLowerCase();
  const num = (v) => { v = Number(v); return isFinite(v) && v > 0 ? v : 0; };
  // an id's own record first, so its extra fields win over a merged word's
  const keys = Object.keys(ws).sort((a, b) => (keyOf(a) === a ? 0 : 1) - (keyOf(b) === b ? 0 : 1));
  keys.forEach((k) => {
    const v = ws[k];
    if (!v || typeof v !== "object" || Array.isArray(v)) return;
    const id = keyOf(k);
    const cur = out[id];
    if (!cur) { out[id] = Object.assign({}, v, { correct: num(v.correct), wrong: num(v.wrong), lastCorrect: num(v.lastCorrect) }); return; }
    cur.correct += num(v.correct);
    cur.wrong += num(v.wrong);
    cur.lastCorrect = Math.max(cur.lastCorrect, num(v.lastCorrect));
  });
  return out;
};

// (overhaul, round 8) The Accessibility settings as the factors the systems
// read, Reduce Motion included: it also calms the camera's shake (x0.35), the
// walking bob of the view and the gun (x0.5), the effects over the screen
// (x0.6) and holds the failing lamps steady (no flicker).
G.Access = {
  set() { return (G.save && G.save.settings) || {}; },
  reduce() { return !!this.set().reduceMotion; },
  unit(k) { const v = Number(this.set()[k]); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; },
  shake() { return this.unit("cameraShake") * (this.reduce() ? 0.35 : 1); },
  bob() { return this.reduce() ? 0.5 : 1; },
  weaponBob() { return this.unit("weaponBob") * this.bob(); },
  screen() { return this.unit("screenEffects") * (this.reduce() ? 0.6 : 1); },
  flicker() { return !this.reduce(); },
  // the screen effects' strength for the CSS (--fx-screen)
  apply() { if (document && document.documentElement) document.documentElement.style.setProperty("--fx-screen", this.screen().toFixed(2)); },
};

// the optional fields of a player's own word, cleaned; null when there are none
// (definition, synonyms, example, collocations, topic, pos)
G.cleanCustomExtra = function (x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const str = (v, n) => typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, n) : "";
  const list = (v, n, len) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(/[|,;]/) : [])
    .map((s) => str(s, len)).filter(Boolean).slice(0, n);
  const out = {};
  const d = str(x.definition, 200); if (d) out.definition = d;
  const sy = list(x.synonyms, 3, 40); if (sy.length) out.synonyms = sy;
  const ex = str(x.example, 200); if (ex) out.example = ex;
  const co = list(x.collocations, 4, 60); if (co.length) out.collocations = co;
  const tp = str(x.topic, 40); if (tp && G.WORD_TOPICS && G.WORD_TOPICS.includes(tp)) out.topic = tp;
  // (new series, round 2, G) its part of speech, as the bank writes them
  // ("n", "n/v"); a word saved before there was one has none and shows none
  // -- or Phr. when it is several words (G.WordBank.info)
  if (G.POS && G.POS.valid(x.pos)) out.pos = x.pos;
  // (round 3, H5) the languages of the word and its meaning, when not English > Thai
  const LANGS = ["th", "en", "zh", "fr"];
  if (LANGS.includes(x.wl) && LANGS.includes(x.ml) && x.wl !== x.ml && !(x.wl === "en" && x.ml === "th")) { out.wl = x.wl; out.ml = x.ml; }
  return Object.keys(out).length ? out : null;
};

// (expansion, round 1) The game itself reads the save through js/savemanager.js
// (G.SaveManager.open, before G.Game.init); this is for the dev pages without it.
G.loadSave = function () {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    G.save = raw ? G.normalizeSave(JSON.parse(raw)) : G.defaultSave();
  } catch (e) {
    console.warn("Save load failed, using default", e);
    G.save = G.defaultSave();
  }
  return G.save;
};

// (expansion, round 1) A change to the save: written within
// G.CONFIG.save.debounceMs. G.persist(true): now -- a checkpoint, a level over;
// the page going away does the same (js/savemanager.js).
G.persist = function (now) {
  const M = G.SaveManager;
  if (!M) return;
  if (now) M.flush(); else M.later();
};
G.persistSoon = function () { G.persist(); };

// ---------------- Export / import (js/savefile.js, js/dataui.js) ----------------
// (the old export's wrapper: such a file is still read)
G.SAVE_FORMAT = "vocab-zombie-save";
G.SAVE_FORMAT_VERSION = 2;

G.saveSummary = function (s) {
  const srs = (s.learn && s.learn.srs) || {}, box = G.CONFIG.save.rememberedBox;
  return {
    levels: (s.unlockedLevels || []).length,
    words: Object.keys(s.wordStats || {}).length,
    remembered: Object.keys(srs).filter((k) => srs[k].b >= box).length,
    achievements: Object.keys(s.achievements || {}).filter((k) => s.achievements[k]).length,
    weapons: (s.unlockedWeapons || []).length,
    bestScores: Object.values(s.levelHighScores || {}).filter((v) => v != null).length,
    playSec: Math.round((s.meta && s.meta.playSec) || 0),
  };
};

// ---------------- Word stats (long-term memory tracking) ----------------
// `word` everywhere below: the word as shown, or its [en, th] pair -- the
// stats are found by G.wordKey either way
G.wordStat = function (word) { return G.save.wordStats[G.wordKey(word)] || null; };

// (vocabulary series, round 2) and the word's box (js/srs.js) -- as a
// recognition answer, unless `info` says otherwise ({srs: false} when the
// caller moves the box itself through G.Learning.answerWord)
G.recordWordResult = function (word, correct, info) {
  // (expansion, round 7) the Training Yard's practice words: never counted
  if (G.TrainingYard && G.TrainingYard.practice()) return;
  const w = G.wordKey(word);
  const stats = G.save.wordStats[w] || { correct: 0, wrong: 0, lastCorrect: 0 };
  if (correct) { stats.correct++; stats.lastCorrect = Date.now(); }
  else { stats.wrong++; }
  G.save.wordStats[w] = stats;
  if (G.SRS && G.save.learn && !(info && info.srs === false)) G.SRS.answer(word, correct, info || {});
  // Category L: this never saved on its own -- a run.s word history only
  // reached storage at victory or game over, so closing the tab mid-run
  // (routine on a phone) threw all of it away.
  G.persistSoon();
};

// mastery score: higher = better known. Used to weight sampling (weak words appear more often)
G.wordWeight = function (word) {
  const s = G.wordStat(word);
  if (!s) return 3; // unseen words get medium-high priority
  const total = s.correct + s.wrong;
  if (total === 0) return 3;
  const accuracy = s.correct / total;
  // weight inversely with accuracy; floor so mastered words still occasionally appear
  return Math.max(0.5, 4 * (1 - accuracy) + 0.5);
};

G.isWordMastered = function (word) {
  const s = G.wordStat(word);
  if (!s) return false;
  const total = s.correct + s.wrong;
  return total >= 3 && s.correct / total >= 0.75;
};

G.weightedSample = function (wordPairs, n) {
  // wordPairs: [[en, th], ...]. Returns n unique pairs, weak words weighted higher.
  const pool = wordPairs.slice();
  const chosen = [];
  n = Math.min(n, pool.length);
  for (let k = 0; k < n; k++) {
    const weights = pool.map((p) => G.wordWeight(p));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = G.rng() * total;
    let idx = 0;
    for (; idx < weights.length; idx++) { r -= weights[idx]; if (r <= 0) break; }
    idx = Math.min(idx, pool.length - 1);
    chosen.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return chosen;
};

// ---------------- Default keybinds ----------------
G.defaultKeybinds = function () {
  return {
    forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD",
    sprint: "ShiftLeft", jump: "Space", reload: "KeyR", interact: "KeyE",
    inspect: "KeyG",                           // (overhaul, round 1) show the gun off (F is ability 2, V hears the word)
    melee: "Digit1", slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", slot5: "Digit5",
    slot6: "Digit6", slot7: "Digit7",          // the slots the Extra Weapon Slot perk adds
    quickMelee: "KeyZ",                        // (expansion, round 4) the melee slot's weapon, whatever is in the hands (held: charged)
    ability1: "KeyQ", ability2: "KeyF", ability3: "KeyC", ability4: "KeyX",   // round 3: the bosses' rewards
    // (vocabulary series, round 3) not letters: they work while typing words
    replay: "Digit9", thaiHint: "Digit0",
    pause: "Escape",
    report: "F8",                              // (expansion, round 2) the bug report: a key nothing types and no browser takes
    phone: "KeyT", flashlight: "KeyL",         // (story series, round 2) a chapter's phone and its torch (decision D5: Tab and F are taken)
    assist: "KeyH",                            // (story series, round 11) LEXA Assist: one wrong answer taken away (decision D6)
  };
};

// A key code as the player knows it: "KeyE" -> "E", "Digit2" -> "2".
G.keyLabel = function (code) {
  if (!code) return "—";
  const named = { Space: "Space", Escape: "Esc", ShiftLeft: "Shift", ShiftRight: "Shift", ControlLeft: "Ctrl", ControlRight: "Ctrl",
    AltLeft: "Alt", AltRight: "Alt", Enter: "Enter", Tab: "Tab", Backspace: "Backspace",
    ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };
  if (named[code]) return named[code];
  const m = /^(?:Key|Digit|Numpad)(.+)$/.exec(code);
  return m ? m[1] : code;
};
// The button that means "use" on whatever the player is holding: the key
// they bound on a keyboard, the E button on a touch screen, Y on a controller.
// (The prompts said "Press E" even after interact was bound to another key.)
G.interactKeyLabel = function () {
  if (G.Input.padActive) return "Y";
  if (G.Input.mode === "touch") return "E";
  return G.keyLabel(G.save.settings.keybinds.interact);
};

// ---------------- Input Manager (keyboard/mouse/touch/gamepad) ----------------
// ---------------- Three.js resource cleanup ----------------
// Removing a mesh from the scene does NOT free its GPU-side geometry/material/
// texture buffers. Zombies and drops are created and destroyed constantly
// (especially in Endless mode, which can run for hundreds of kills), so
// without this every kill would leak a handful of buffers -- over a long
// session that degrades performance and can eventually crash the WebGL
// context. Call this on any mesh/group right after removing it from a scene.
G.disposeObject3D = function (obj) {
  if (!obj) return;
  obj.traverse((node) => {
    if (node.isLight) return;
    // (a geometry every zombie shares -- the hitboxes' unit box -- is kept)
    if (node.geometry && !(node.geometry.userData && node.geometry.userData.shared)) node.geometry.dispose();
    const mats = Array.isArray(node.material) ? node.material : (node.material ? [node.material] : []);
    mats.forEach((m) => {
      if (m.userData && m.userData.shared) return;     // used by every zombie (G.ZOMBIE_MATS)
      if (m.map) m.map.dispose();
      m.dispose();
    });
  });
};

// Phone/tablet check used for the default graphics tier and the initial
// control scheme. A coarse pointer with no hover is the reliable signal --
// an iPad in landscape is wider than plenty of laptops.
// (new series, round 1, E) A touch button pressed: a ring of light spreads
// out from it, and the phone gives a short buzz where it can (not iOS).
// The press itself -- the button sinking, glowing -- is its .pressed style.
G.touchFeedback = function (el, strong) {
  if (!el || !el.appendChild) return;
  const s = document.createElement("span");
  s.className = "tb-ripple";
  el.appendChild(s);
  setTimeout(() => s.remove(), 600);
  try { if (navigator.vibrate) navigator.vibrate(strong ? 12 : 7); } catch (e) { /* not allowed here */ }
};
// (2026-11-30 bugfix, B1) what the device can do decides, never its name alone -- and an iPad asking for the desktop
// site (Safari's default: a Mac's user agent, but touch points) is a handheld at any width (a wide iPad on an external
// screen too). G.handheldFrom takes the facts, so the rule can be tested with any device's
G.handheldFrom = function (e) {
  const tp = e.touchPoints || 0;
  const ipadDesktop = /Macintosh/.test(e.ua || "") && tp > 1;
  return !!((e.coarse && e.noHover) || (tp > 1 && (e.width || 0) < 1400) || ipadDesktop);
};
G.isHandheld = function () {
  const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
  return G.handheldFrom({ coarse: mm("(pointer: coarse)"), noHover: mm("(hover: none)"), touchPoints: navigator.maxTouchPoints || 0, width: window.innerWidth, ua: navigator.userAgent || "" });
};

G.Input = {
  keys: {},
  mouseDelta: { x: 0, y: 0 },
  mouseDown: false,
  aimDown: false, // right mouse button held -- ADS (category H)
  pointerLocked: false,
  mode: "desktop", // desktop | touch
  touchMove: { x: 0, y: 0, active: false },
  touchLook: { x: 0, y: 0, active: false },
  touchFire: false,
  touchInteract: false,
  touchInteractHeld: false,      // (story series, round 7: the hand button held -- a bookshelf pushed, js/story/push.js)
  padUse: false,                 // (...and the controller's Y held: js/gamepad.js)
  touchReload: false,
  touchJump: false,
  touchSprint: false,
  gamepadIndex: null,
  // held controller inputs, written each frame by G.Pad.poll (js/gamepad.js)
  padFire: false, padAim: false, padJump: false, padSprint: false,
  touchMelee: false, padMelee: false,          // (expansion, round 4) the melee button held
  padActive: false,        // the controller was the last thing used
  rebindingAction: null,

  init() {
    window.addEventListener("keydown", (e) => {
      this._noteDesktopInput();
      this.keys[e.code] = true;
      if (this.rebindingAction) {
        const action = this.rebindingAction;
        const kb = G.save.settings.keybinds;
        // Swap with whatever action currently owns this key instead of letting
        // two actions silently share one key (which made both fire together).
        const conflictingAction = Object.keys(kb).find((a) => a !== action && kb[a] === e.code);
        if (conflictingAction) kb[conflictingAction] = kb[action];
        kb[action] = e.code;
        G.persist();
        this.rebindingAction = null;
        G.UI.refreshSettingsScreen && G.UI.refreshSettingsScreen();
        e.preventDefault();
        return;
      }
      G.onKeyDown && G.onKeyDown(e);
    });
    window.addEventListener("keyup", (e) => { this.keys[e.code] = false; G.onKeyUp && G.onKeyUp(e); });

    document.addEventListener("mousemove", (e) => {
      if (this.pointerLocked) {
        const sens = (G.save && G.save.settings.mouseSensitivity) || 1;
        this.mouseDelta.x += e.movementX * sens;
        this.mouseDelta.y += e.movementY * sens;
      }
    });
    document.addEventListener("mousedown", (e) => {
      // A tap on a touch screen is followed by a made-up mousedown. Taken as
      // real, a tap on an answer button switched an iPad to desktop controls
      // (touch buttons gone, "click to continue" over the view).
      if (performance.now() - (this._lastTouchT || -1e9) < 900) return;
      this._noteDesktopInput();
      // while playing on desktop, a press without pointer lock is a click on
      // a window or the click that re-locks the view -- never a held trigger
      const g = G.Game, inGame = g && (g.state === "GAMEPLAY" || g.state === "PAUSE");
      if (!inGame || this.pointerLocked) {
        if (e.button === 0) this.mouseDown = true;
        if (e.button === 2) this.aimDown = true;
      }
      G.onMouseDown && G.onMouseDown(e);
    });
    document.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.aimDown = false;
    });
    // Right-click drives ADS (category H) instead of the browser context menu.
    document.getElementById("gameCanvas").addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("pointerlockchange", () => {
      this.pointerLocked = document.pointerLockElement === document.getElementById("gameCanvas");
      // A lock asked for just before a window opened (or the game paused) can
      // arrive after it: hand it straight back rather than hide the cursor
      // over a question.
      if (this.pointerLocked && G.Game && !G.Game.playing()) { this.exitPointerLock(); return; }
      // Losing the lock (Escape, alt-tab, a popup opening) never delivers a
      // mouseup, so without this a button held at that moment would stay
      // "stuck" down (firing or aiming forever) once control returns.
      if (!this.pointerLocked) {
        this.mouseDown = false; this.aimDown = false;
        // an unlock we asked for (a window opening) is not the player leaving
        const expected = this._expectUnlock;
        this._expectUnlock = false;
        if (!expected) G.onPointerLockLost && G.onPointerLockLost();
      }
    });

    window.addEventListener("touchstart", () => { this._lastTouchT = performance.now(); this._noteTouchInput(); }, { passive: true });

    window.addEventListener("gamepadconnected", (e) => { this.gamepadIndex = e.gamepad.index; });
    window.addEventListener("gamepaddisconnected", () => { this.gamepadIndex = null; this.padActive = false; });
    // the mouse wheel steps through the weapons (only while the view is
    // locked -- in a menu the wheel scrolls)
    document.addEventListener("wheel", (e) => {
      if (!this.pointerLocked || !G.Game || !G.Game.playing()) return;
      const now = performance.now();
      if (now - (this._wheelT || 0) < 120 || Math.abs(e.deltaY) < 1) return;
      this._wheelT = now;
      G.Loadout.cycle(G.Game, e.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    this._setupTouchControls();
  },

  _noteDesktopInput() {
    this.padActive = false;
    if (G.save.settings.controlMode === "auto") this.mode = "desktop";
    else this.mode = G.save.settings.controlMode;
    G.UI && G.UI.applyControlMode && G.UI.applyControlMode();
  },
  _noteTouchInput() {
    this.padActive = false;
    if (G.save.settings.controlMode === "auto") this.mode = "touch";
    else this.mode = G.save.settings.controlMode;
    G.UI && G.UI.applyControlMode && G.UI.applyControlMode();
  },
  // A controller in use: the on-screen touch controls step aside (auto mode)
  // and key hints show controller buttons.
  notePadInput() {
    if (this.padActive) return;
    this.padActive = true;
    if (G.save.settings.controlMode === "auto" && this.mode === "touch") { this.mode = "desktop"; G.UI && G.UI.applyControlMode && G.UI.applyControlMode(); }
    // (vocabulary series, round 4) the hints of every page follow the controller too
    if (G.Lobby) G.Lobby.setDevice("pad");
  },

  isDown(action) {
    const code = G.save.settings.keybinds[action];
    return !!this.keys[code];
  },
  consumeMouseDelta() {
    const d = { x: this.mouseDelta.x, y: this.mouseDelta.y };
    this.mouseDelta.x = 0; this.mouseDelta.y = 0;
    return d;
  },

  requestPointerLock() {
    const el = document.getElementById("gameCanvas");
    if (!el.requestPointerLock) return;
    try {
      const p = el.requestPointerLock();
      if (p && p.catch) p.catch(() => {}); // some sandboxed/embedded contexts refuse pointer lock; fail silently
    } catch (e) { /* ignore */ }
  },
  exitPointerLock() {
    if (!document.exitPointerLock) return;
    if (document.pointerLockElement) this._expectUnlock = true;
    document.exitPointerLock();
  },
  // Drop every held input (used when a menu/overlay takes over mid-press, where
  // the matching touchend/mouseup never reaches us).
  clearHeldInputs() {
    this.mouseDown = false; this.aimDown = false;
    this.padFire = false; this.padAim = false; this.padJump = false; this.padSprint = false; this.padMelee = false;
    this.touchFire = false; this.touchJump = false; this.touchSprint = false; this.touchMelee = false;
    this.touchInteract = false; this.touchReload = false; this.touchInteractHeld = false; this.padUse = false;
    this.touchMove = { x: 0, y: 0, active: false };
    if (this._btnLookFingers) this._btnLookFingers.clear();
    const knob = document.getElementById("touch-joystick-knob");
    if (knob) knob.style.transform = "translate(0,0)";
    document.querySelectorAll("#touch-controls .touch-btn").forEach((b) => b.classList.remove("pressed", "active"));
  },

  _setupTouchControls() {
    const joy = document.getElementById("touch-joystick");
    const knob = document.getElementById("touch-joystick-knob");
    let joyId = null, joyCenter = { x: 0, y: 0 };
    joy.addEventListener("touchstart", (e) => {
      const t = e.changedTouches[0];
      joyId = t.identifier;
      const r = joy.getBoundingClientRect();
      joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.touchMove.active = true;
      e.preventDefault();
    }, { passive: false });
    window.addEventListener("touchmove", (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          let dx = t.clientX - joyCenter.x, dy = t.clientY - joyCenter.y;
          const max = 40;
          const len = Math.hypot(dx, dy) || 1;
          if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
          knob.style.transform = `translate(${dx}px, ${dy}px)`;
          this.touchMove.x = dx / max; this.touchMove.y = dy / max;
        }
      }
    }, { passive: true });
    window.addEventListener("touchend", (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null; this.touchMove = { x: 0, y: 0, active: false };
          knob.style.transform = `translate(0,0)`;
        }
      }
    });

    const lookzone = document.getElementById("touch-lookzone");
    let lookId = null, lastLook = { x: 0, y: 0 };
    lookzone.addEventListener("touchstart", (e) => {
      const t = e.changedTouches[0];
      lookId = t.identifier; lastLook = { x: t.clientX, y: t.clientY };
      e.preventDefault();
    }, { passive: false });
    window.addEventListener("touchmove", (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookId) {
          const dx = t.clientX - lastLook.x, dy = t.clientY - lastLook.y;
          lastLook = { x: t.clientX, y: t.clientY };
          // Touch look has its own sensitivity (category B): a figure tuned for
          // a mouse on a desk says nothing about how far a thumb travels on glass.
          const sens = ((G.TouchCfg && G.TouchCfg.lookSens()) || 1) * G.CONFIG.touch.lookDrag;
          this.mouseDelta.x += dx * sens;
          this.mouseDelta.y += dy * sens;
        }
      }
    }, { passive: true });
    window.addEventListener("touchend", (e) => {
      for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null;
    });

    // Hold-style buttons. touchcancel matters as much as touchend: iOS fires it
    // instead of touchend when the system steals the gesture (notification,
    // call, palm rejection), and without handling it the button latched "held"
    // forever -- firing or sprinting with nothing on the screen.
    const bindHold = (id, prop, onPress) => {
      const el = document.getElementById(id);
      const press = (e) => {
        e.preventDefault();
        this[prop] = true;
        el.classList.add("pressed");
        G.touchFeedback(el, id === "touch-fire");
        if (onPress) onPress();
      };
      const release = (e) => {
        e.preventDefault();
        this[prop] = false;
        el.classList.remove("pressed");
      };
      el.addEventListener("touchstart", press, { passive: false });
      el.addEventListener("touchend", release, { passive: false });
      el.addEventListener("touchcancel", release, { passive: false });
    };
    // The press hook is what makes semi-automatic weapons work on touch. Firing
    // one needs a fresh trigger-pull edge, which used to be produced ONLY by the
    // DOM mousedown handler -- and calling preventDefault() on touchstart (which
    // we must, to stop scrolling/zooming) suppresses the synthesized mouse
    // events entirely on iOS. So the pistol every player starts with silently
    // did nothing when the FIRE button was tapped, while auto weapons worked.
    bindHold("touch-fire", "touchFire", () => G.onFirePress && G.onFirePress());
    bindHold("touch-jump", "touchJump");
    bindHold("touch-sprint", "touchSprint");
    bindHold("touch-melee", "touchMelee", () => G.onMeleePress && G.onMeleePress());    // (expansion, round 4: a tap swings, a hold charges)
    // (new series, round 1, D) FIRE and AIM are look areas too: a finger that
    // presses one and drags turns the view -- firing (or aiming) as it turns --
    // for as long as it stays down, even once it has slid off the button.
    // Every finger is followed by its own identifier, so a thumb on the stick,
    // one firing and turning and one on AIM all work at once. Its own
    // sensitivity (Settings, and the touch layout editor).
    const lookFingers = this._btnLookFingers = new Map();
    ["touch-fire", "touch-ads"].forEach((id) => {
      document.getElementById(id).addEventListener("touchstart", (e) => {
        for (const t of e.changedTouches) lookFingers.set(t.identifier, { x: t.clientX, y: t.clientY });
      }, { passive: true });
    });
    window.addEventListener("touchmove", (e) => {
      if (!lookFingers.size) return;
      for (const t of e.changedTouches) {
        const f = lookFingers.get(t.identifier);
        if (!f) continue;
        const dx = t.clientX - f.x, dy = t.clientY - f.y;
        f.x = t.clientX; f.y = t.clientY;
        const sens = ((G.TouchCfg && G.TouchCfg.btnLookSens()) || 1) * G.CONFIG.touch.lookDrag;
        this.mouseDelta.x += dx * sens;
        this.mouseDelta.y += dy * sens;
      }
    }, { passive: true });
    const dropFinger = (e) => { for (const t of e.changedTouches) lookFingers.delete(t.identifier); };
    window.addEventListener("touchend", dropFinger);
    window.addEventListener("touchcancel", dropFinger);
    // ADS is a hold on desktop (right mouse); on touch it toggles, since you
    // can't comfortably hold a corner button and still aim with the same thumb.
    const adsBtn = document.getElementById("touch-ads");
    adsBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.aimDown = !this.aimDown;
      adsBtn.classList.toggle("active", this.aimDown);
      G.touchFeedback(adsBtn);
    }, { passive: false });
    // (overhaul, round 6: the weapon buttons are the HUD's slot row -- js/hud.js)
    document.getElementById("touch-interact").addEventListener("touchstart", (e) => {
      this.touchInteract = true; this.touchInteractHeld = true; e.preventDefault();
      G.touchFeedback(e.currentTarget);
      G.onInteractPress && G.onInteractPress();
      setTimeout(() => (this.touchInteract = false), 100);
    }, { passive: false });
    // (story series, round 7: held until the finger comes off -- a shelf pushed while it is)
    ["touchend", "touchcancel"].forEach((ev) => document.getElementById("touch-interact").addEventListener(ev, () => { this.touchInteractHeld = false; }));
    document.getElementById("touch-reload").addEventListener("touchstart", (e) => {
      e.preventDefault();
      G.touchFeedback(e.currentTarget);
      G.onReloadPress && G.onReloadPress();
    }, { passive: false });
    // Touch had no way to pause at all -- ESC was the only route, which a
    // tablet doesn't have.
    document.getElementById("touch-pause").addEventListener("touchstart", (e) => {
      e.preventDefault();
      G.touchFeedback(e.currentTarget);
      G.onPausePress && G.onPausePress();
    }, { passive: false });
  },

  pollGamepad() {
    if (this.gamepadIndex === null) return null;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    return pads[this.gamepadIndex] || null;
  },
};

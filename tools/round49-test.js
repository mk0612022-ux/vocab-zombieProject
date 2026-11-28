// Dev-only (not shipped). The story series' round 11: the chapter's collectibles (all fourteen now: the LEXA flyer, the
// invigilator's tablet, the four golden words), its notebook, its six achievements, its rewards (the Exam Day skin, the
// LexiLens charm), the two difficulty axes and LEXA Assist -- played by their own inputs where there are any (the
// interaction ray, the assist's key and button, the windows' buttons and keys) and what they are made of:
// js/story/difficulty.js, assist.js, awards.js, notebook.js; js/attachments.js (kind "story", the charm slot, `only`).
//   A  the difficulty axes: the settings (defaults, mended), the chapter window's two rows (a click, Enter on one), Settings'
//      rows; combat in play -- a bite, a scene's group, rounds given and picked up; language -- the clue by box, the
//      look-alikes, the subtitles, the run's rules changed at once, the final test's kinds
//   B  LEXA Assist on the field: the button, the key; one wrong word crossed out, never the last; the answer moves no box;
//      counted (No Shortcuts); the cross gone when the word asked changes
//   C  LEXA Assist in a window: the final test, a word question in the lines, the PA, a cabinet, the principal's plates,
//      the answers in the air
//   D  the finds: each new one in its scene (prop, use point, sparkle for a golden word), found by the interaction ray: the
//      flag, the card, the save; a golden word into the player's words (the bank's) or later (a draft); a checkpoint keeps it
//   E  the notebook: from the chapter's window and the summary; the kinds and counts; one found read again; one not, its
//      scene; the rewards, the achievements; the keys
//   F  the achievements: each rule won and not won; into the game's achievements (the toast) and the chapter's save; the
//      Achievements page lists them only with Story Mode
//   G  the rewards: the chapter done -- the Exam Day skin, a pistol's only; the fourteen -- the LexiLens charm (its slot, its
//      model, nothing it does)
//   H  around it: the save (curAssist, the settings, the key H for an old save), the strings, the campaign after
// Load it into the game (in the lobby), then:
//   const r = await G.Round49Test.run();   r.fail -> [] when everything passes
window.G = window.G || {};
G.Round49Test = (function () {
  const yield0 = () => new Promise((r) => setTimeout(r, 0));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function run() {
    const results = [], errs = [], numbers = {}, trace = [];
    const ok = (name, pass, info) => { results.push({ name, pass: !!pass, info: info === undefined ? "" : info }); window._t49 = results.length + " " + name; };
    const onErr = (e) => errs.push(String(e.message || (e.reason && e.reason.message) || e.reason || e));
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);
    const g = G.Game, S = G.Story, USE = G.StoryUse, CAST = G.StoryCast, D = G.StoryDialogue, P = G.StoryPrincipal, Q = G.StoryQuiz, SUM = G.StorySummary;
    const DIFF = G.StoryDiff, AS = G.StoryAssist, AW = G.StoryAwards, NB = G.StoryNotebook;
    const backup = JSON.stringify(G.save), lock0 = G.Input.requestPointerLock, enabled0 = G.CONFIG.story.enabled, speak0 = G.Audio.speak, answer0 = G.Learning.answerWord;
    const real = g._update0 || g.update;
    const kb = G.save.settings.keybinds;
    G.Input.requestPointerLock = () => {};
    const mode0 = G.Input.mode;
    G.Audio.speak = function () {};
    let frames = 0, god = true;
    const step = (n, dt) => { for (let i = 0; i < n; i++) { real.call(g, dt || 1 / 60); frames++; if (god && g.player && g.player.hp < g.player.maxHp * 0.35) g.player.hp = g.player.maxHp; } };
    const settle = () => { g.update = () => {}; G.Modal.reset(); g.paused = false; g.state = "GAMEPLAY"; G.Input.clearHeldInputs(); step(2); };
    const play = (fn) => { g.update = real; fn(); settle(); };
    const has = (f) => !!(S.run && S.run.flags.has(f));
    const at = (x, y, z) => { g.teleportPlayer(new THREE.Vector3(x, y || 0, z)); step(2); };
    const me = () => g.yawObject.position;
    const look = (x, y, z) => { const e = me(), dx = x - e.x, dz = z - e.z, dy = y - e.y; g.yawObject.rotation.y = Math.atan2(-dx, -dz); g.pitchObject.rotation.x = Math.max(-1.2, Math.min(1.2, Math.atan2(dy, Math.hypot(dx, dz)))); g.yawObject.updateMatrixWorld(true); };
    const until = async (fn, n, dt) => { for (let i = 0; i < (n || 600); i++) { if (fn()) return true; step(1, dt); if (i % 40 === 39) await yield0(); } return !!fn(); };
    const note = (tag) => trace.push(tag + "@" + (S.run ? S.run.scene.id + ":" + S.run.beatI : "-") + "/" + frames);
    const promptText = () => ((document.getElementById("hud-interact-prompt") || {}).innerText || "").trim();
    const useAt = (x, y, z) => { look(x, y, z); step(1); g.updateInteractRay(); const p = promptText(); g.doInteract(); step(1); return p; };
    const alive = () => g.zombies.filter((z) => z.alive);
    const kill = (keep) => { alive().forEach((z) => { if (z.principal || (keep && keep(z))) return; g.damageZombie(z, 9999, z.mesh.position.clone(), { dir: null, head: false }); }); step(3); };
    const el = (id) => document.getElementById(id);
    const hid = (id) => !el(id) || el(id).classList.contains("hidden");
    const key = (code) => G.onKeyDown({ code, key: code, repeat: false, preventDefault() {}, stopPropagation() {} });
    const d1 = () => S.data("ch1");
    const answers = [];
    const spy = () => { G.Learning.answerWord = function (pair, right, o) { answers.push({ w: pair && pair[0], right, assisted: !!(o && o.assisted) }); return answer0.apply(this, arguments); }; };
    const fresh = () => { G.save = JSON.parse(backup); G.save.story = { ch: {} }; G.save.achievements = {}; if (G.save.attach) { G.save.attach.unlocked = {}; G.save.attach.loadout = {}; G.save.attach.family = {}; } G.save.settings.storyCombat = "normal"; G.save.settings.storyLang = "ielts55"; G.save.settings.storySubs = "full"; };
    const startAt = (scene, beat, extra) => play(() => S.start("ch1", Object.assign({ scene, beat: beat || 0, skip: !beat }, extra || {})));

    try {
      G.CONFIG.story.enabled = true;
      G.Input.mode = "desktop";
      fresh();
      // ================= A: the difficulty axes =================
      {
        ok("A the settings: combat Normal, language IELTS 5.5 by default", G.defaultSave().settings.storyCombat === "normal" && G.defaultSave().settings.storyLang === "ielts55" && DIFF.combat() === "normal" && DIFF.lang() === "ielts55");
        const bad = G.normalizeSave(Object.assign(JSON.parse(backup), { settings: Object.assign({}, JSON.parse(backup).settings, { storyCombat: "nightmare", storyLang: "ielts9" }) })).settings;
        ok("A a bad value mended to the default", bad.storyCombat === "normal" && bad.storyLang === "ielts55", bad.storyCombat + "/" + bad.storyLang);
        // the chapter's window: its two rows
        S.open("ch1"); await yield0();
        const box = el("dialog-body"), bs = box ? Array.from(box.querySelectorAll(".sdiff-btn")) : [];
        ok("A the chapter's window: the two rows, three each, the current ones lit", bs.length === 6 && bs.filter((b) => b.classList.contains("on")).map((b) => b.dataset.v).join() === "normal,ielts55", bs.map((b) => b.dataset.v + (b.classList.contains("on") ? "*" : "")).join());
        const btnTexts = Array.from(document.querySelectorAll("#dialog-btns button")).map((b) => b.textContent);
        ok("A ...and a Notebook button", btnTexts.some((t) => t.indexOf(G.T("story.open.notebook")) >= 0), btnTexts.join(" | "));
        bs.find((b) => b.dataset.v === "hard").click();
        const desc = box.querySelector('[data-sdiff-desc="combat"]');
        ok("A a click: Hard picked (the setting, lit, its line)", G.save.settings.storyCombat === "hard" && bs.find((b) => b.dataset.v === "hard").classList.contains("on") && desc && desc.textContent === G.T("story.diff.combatDesc.hard"));
        const sb = bs.find((b) => b.dataset.v === "story");
        sb.focus();
        sb.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter", key: "Enter", bubbles: true }));
        await yield0();
        ok("A Enter on one: that one picked, the window still open (not the chapter started)", G.save.settings.storyCombat === "story" && G.Dialog.isOpen() && !(S.run && G.Game.mode === "story" && G.Game.state === "GAMEPLAY"), G.save.settings.storyCombat + " open " + G.Dialog.isOpen());
        bs.find((b) => b.dataset.v === "beginner").click();
        ok("A Beginner: the subtitles set full with it", G.save.settings.storyLang === "beginner" && G.save.settings.storySubs === "full");
        bs.find((b) => b.dataset.v === "ielts7").click();
        ok("A IELTS 7+: English only (no subtitles)", G.save.settings.storyLang === "ielts7" && G.save.settings.storySubs === "en");
        G.Dialog.close();
        // Settings: the Gameplay page's two rows (there with Story Mode only), the key
        G.SettingsUI.cat = "gameplay"; G.UI._settingsReturn = "screen-mainmenu"; G.UI.renderSettings(); G.UI.showScreen("screen-settings"); await wait(60);
        const rc = document.querySelector('[data-row="set-storycombat"]'), rl = document.querySelector('[data-row="set-storylang"]');
        ok("A Settings > Gameplay: the two rows (three choices each)", rc && rl && !rc.classList.contains("hidden") && rc.querySelectorAll(".seg-o").length === 3 && rl.querySelectorAll(".seg-o").length === 3);
        const o = rc && Array.from(rc.querySelectorAll(".seg-o")).find((x) => x.dataset.v === "normal");
        if (o) o.click();
        await yield0();
        ok("A ...a choice there sets it", G.save.settings.storyCombat === "normal", G.save.settings.storyCombat);
        G.SettingsUI.cat = "controls"; G.UI.renderSettings(); await wait(40);
        const kbA = document.querySelector('.keybind-btn[data-action="assist"]');
        G.CONFIG.story.enabled = false; G.UI.renderSettings(); await wait(40);
        const offA = !document.querySelector('.keybind-btn[data-action="assist"]'), offRow = document.querySelector('[data-row="set-storycombat"]');
        G.CONFIG.story.enabled = true;
        ok("A the key: LEXA Assist (H) listed with Story Mode, gone without it", !!kbA && kbA.textContent.indexOf("H") >= 0 && offA && G.defaultKeybinds().assist === "KeyH", kbA && kbA.textContent);
        G.UI.menuOrigin = "lobby"; G.UI.goToMainMenu(); await yield0();
        // combat in play: a bite, a group, rounds
        G.save.settings.storyCombat = "normal"; G.save.settings.storyLang = "ielts55";
        startAt(1);
        note("A1");
        ok("A a chapter run's rules: the language axis's (shot, never spelt)", g.learn && g.learn.id === "story-ielts55" && g.learn.shoots && !g.learn.spells, g.learn && g.learn.id);
        const biteDrop = async (lv) => {
          DIFF.set("combat", lv); kill(); at(0, 8, 0); look(4, 9.4, 0);
          god = false; g.player.hp = g.player.maxHp;
          G.StoryScenes.spawn(g, S.run, { id: "bite" + lv, at: [{ x: 0.9, y: 8, z: 0 }], count: 1, kinds: ["normal"] });
          const z = alive()[alive().length - 1];
          const dmg0 = z ? z.damage : 0;
          await until(() => g.player.hp < g.player.maxHp - 0.5, 900);
          const d = g.player.maxHp - g.player.hp; god = true; g.player.hp = g.player.maxHp; kill();
          return { d, dmg0 };
        };
        const bn = await biteDrop("normal"), bh = await biteDrop("hard"), bs2 = await biteDrop("story");
        numbers.bite = [bn.d, bh.d, bs2.d].map((v) => +v.toFixed(1));
        ok("A a bite: Hard x1.35, Story x0.5 of Normal's", bn.d > 0 && Math.abs(bh.d / bn.d - 1.35) < 0.02 && Math.abs(bs2.d / bn.d - 0.5) < 0.02, numbers.bite.join(" / "));
        const groupN = (lv, s) => { DIFF.set("combat", lv); kill(); const id = "gN" + lv + (s.exact ? "x" : "") + (s.max || ""); G.StoryScenes.act(g, S.run, ["spawn", Object.assign({ id, at: [{ x: 14, y: 8, z: -0.8 }, { x: 15, y: 8, z: 0.8 }, { x: 16, y: 8, z: 0 }] }, s)]); const n = S.run.groups[id]; kill(); return n; };
        const gn = [groupN("story", { count: 4 }), groupN("normal", { count: 4 }), groupN("hard", { count: 4 }), groupN("hard", { count: 4, exact: true }), groupN("hard", { count: 4, max: 3 }), groupN("story", { count: 1 })];
        ok("A a scene's group: Story 3 / Normal 4 / Hard 5 of 4; `exact` 4; a group's `max` kept; never none", gn.join() === "3,4,5,4,3,1", gn.join());
        // (Hard's extra zombies never past the cap standing at once -- the written count always comes)
        DIFF.set("combat", "hard"); kill();
        const capN = [1, 2, 3, 4].map((i) => { G.StoryScenes.act(g, S.run, ["spawn", { id: "cap" + i, at: [{ x: 14 + i, y: 8, z: -0.8 }, { x: 15 + i, y: 8, z: 0.8 }], count: 4, kinds: ["normal"] }]); return S.run.groups["cap" + i]; });
        alive().forEach((z) => { z._hold = 1e9; });
        ok("A Hard's extra zombies: never past " + DIFF.cap() + " standing (5, 5, then 4, 4 -- each group still its written 4)", capN.join() === "5,5,4,4" && alive().length === 18, capN.join() + " = " + alive().length);
        kill(); DIFF.set("combat", "normal");
        const pl = g.player, a0 = () => pl.ammo.pistol.reserve;
        const giveN = (lv) => { DIFF.set("combat", lv); const r0 = a0(); G.StoryScenes.act(g, S.run, ["give", { ammo: { pistol: 24 } }]); return a0() - r0; };
        const gv = [giveN("story"), giveN("normal"), giveN("hard")];
        ok("A rounds given: 36 / 24 / 17 of 24", gv.join() === "36,24,17", gv.join());
        // (picked up as the player stands on it: until it is gone -- the drops' loop runs only while the run is played)
        const pickWhy = [];
        const pick = async (lv) => { DIFF.set("combat", lv); G.Modal.reset(); g.paused = false; g.state = "GAMEPLAY"; const r0 = a0(); const dr = g.spawnDrop("ammo", me().clone().setY(me().y - 1.7)); await until(() => !g.drops.includes(dr), 180); pickWhy.push([g.state, g.paused, g.drops.includes(dr), g.currentWeaponId(), dr.baseY, +me().y.toFixed(2)].join(":")); return a0() - r0; };
        const pk = [await pick("story"), await pick("normal"), await pick("hard")], mag = G.WEAPON_DEFS.pistol.magSize;
        ok("A a box of rounds picked up: two magazines x1.5 / x1 / x0.7", pk.join() === [Math.round(mag * 2 * 1.5), mag * 2, Math.round(mag * 2 * 0.7)].join(), pk.join() + " (mag " + mag + ") " + pickWhy.join(" "));
        DIFF.set("combat", "normal");
        // the language axis
        const pool = S.run.pool, today = G.Clock.today();
        const wd = pool.find((p) => G.Clues.has(p, "definition") && G.Clues.has(p, "cloze")) || pool[0];
        const setBox = (p, b) => { G.save.learn.srs[G.wordKey(p)] = { b, due: today, last: today - 1, n: 3, lapses: 0 }; };
        delete G.save.learn.srs[G.wordKey(wd)];
        const clue = (lv) => { DIFF.set("lang", lv); return DIFF.rules().clueFor(wd); };
        const c0 = [clue("beginner"), clue("ielts55"), clue("ielts7")];
        setBox(wd, 4);
        const c4 = [clue("beginner"), clue("ielts55"), clue("ielts7")];
        ok("A a new word asked: its meaning / its meaning / its English definition", c0.join() === "thai,thai,definition", wd[0] + ": " + c0.join());
        ok("A in box 4: its meaning / a definition or a sentence / a sentence", c4[0] === "thai" && ["definition", "cloze"].includes(c4[1]) && c4[2] === "cloze", c4.join());
        delete G.save.learn.srs[G.wordKey(wd)];
        setBox(wd, 3);
        const look3 = (lv) => { DIFF.set("lang", lv); return G.Distract.lookAlikesWanted(wd); };
        const lk = [look3("beginner"), look3("ielts55"), look3("ielts7")];
        delete G.save.learn.srs[G.wordKey(wd)];
        DIFF.set("lang", "ielts7"); const lkNew = G.Distract.lookAlikesWanted(wd);
        DIFF.set("lang", "ielts55"); const lkNew55 = G.Distract.lookAlikesWanted(wd);
        ok("A look-alikes: Beginner never, IELTS 5.5 from box 2, IELTS 7+ from the start", lk.join() === "false,true,true" && lkNew === true && lkNew55 === false, lk.join() + " new: " + lkNew + "/" + lkNew55);
        DIFF.set("lang", "beginner");
        ok("A picked in a run: its next words asked the new way (the run's rules changed)", g.learn.id === "story-beginner");
        // the final test's kinds
        const kinds = (lv) => { DIFF.set("lang", lv); return SUM.questions(S.run).map((q) => q.type); };
        const kb1 = kinds("beginner"), kb7 = kinds("ielts7");
        ok("A the final test: Beginner its meanings both ways; IELTS 7+ definitions, gaps, phrases", kb1.length === 6 && kb1.every((t) => t === "th2en" || t === "en2th") && kb7.filter((t) => ["def2word", "cloze", "colloc", "paraphrase"].includes(t)).length >= 4, kb1.join() + " | " + kb7.join());
        DIFF.set("lang", "ielts55");
        // outside a chapter: as before
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        ok("A outside a chapter: look-alikes from box 2 as always (the campaign's rule)", DIFF.lookFrom() === null);
      }
      // ================= B: LEXA Assist on the field =================
      {
        fresh(); startAt(1);
        note("B");
        kill(); at(0, 8, 0); look(8, 9, 0);
        ok("B nothing asked: no button", !AS.can() && hid("story-assist"));
        G.StoryScenes.spawn(g, S.run, { id: "as1", at: [{ x: 6, y: 8, z: -0.8 }, { x: 6, y: 8, z: 0.8 }, { x: 7, y: 8, z: 0 }, { x: 7.5, y: 8, z: 1.5 }], count: 4, kinds: ["normal"] });
        alive().forEach((z) => { z._hold = 1e9; });
        step(6);
        const tp = g.targetPair, tw = tp && tp[0];
        ok("B a word asked, three others: the button (its key)", AS.can() && !hid("story-assist") && el("story-assist").textContent.indexOf("LEXA") >= 0 && el("story-assist").textContent.indexOf("H") >= 0, el("story-assist").textContent);
        const st0 = JSON.stringify(G.SRS.state(tp));
        key("KeyH"); step(2);
        const out1 = alive().filter((z) => z.ruledOut);
        ok("B H: one wrong word crossed out (grey, ✗), never the one asked", out1.length === 1 && out1[0].word !== tw && String(out1[0]._label || "").charAt(0) === "x", out1.map((z) => z.word + " " + z._label).join());
        ok("B ...counted: the play-through's (No Shortcuts lost), the glasses say what it costs", d1().curAssist === 1 && has("assist") && /LEXA ASSIST/.test((document.querySelector(".lens-sys") || {}).textContent || ""), d1().curAssist);
        el("story-assist").click(); step(2);
        const out2 = alive().filter((z) => z.ruledOut);
        ok("B the button: a second one", out2.length === 2 && d1().curAssist === 2);
        ok("B ...never the last wrong one: no more", !AS.can() && !AS.use() && alive().filter((z) => z.ruledOut).length === 2);
        spy();
        const tz = alive().find((z) => z.word === tw);
        g.damageZombie(tz, 9999, tz.mesh.position.clone(), { dir: null, head: false }); step(4);
        G.Learning.answerWord = answer0;
        ok("B the word asked shot: an answer with help -- its box as it was", answers.some((a) => a.w === tw && a.right && a.assisted) && JSON.stringify(G.SRS.state(tp)) === st0, JSON.stringify(answers.slice(-2)));
        step(4);
        ok("B the word asked changed: the crosses gone", g.targetPair && g.targetPair[0] !== tw && !alive().some((z) => z.ruledOut), alive().map((z) => z.word + (z.ruledOut ? "x" : "")).join());
        kill();
      }
      // ================= C: LEXA Assist in a window =================
      {
        // a word question in the lines
        spy(); answers.length = 0;
        const sym = G.WordBank.byId("symptom") ? "symptom" : S.run.pool[0][0];
        let chose = -1;
        D.ask({ quiz: { word: sym }, options: [{ text: sym, right: true }, { text: "system" }, { text: "sympathy" }] }, (i) => { chose = i; });
        await yield0(); step(1);
        ok("C a word question in the lines: the button", AS.can());
        AS.use();
        const outB = Array.from(document.querySelectorAll("#dialog-btns button.q-out"));
        ok("C ...one wrong answer's button taken away (disabled), never the last", outB.length === 1 && outB[0].disabled && !AS.can(), outB.map((b) => b.textContent).join());
        key("Digit" + (+outB[0].dataset.i + 1)); await yield0();
        ok("C ...its number key does nothing", G.Dialog.isOpen() && chose === -1);
        G.Dialog.choose(0); await yield0();
        ok("C ...the right one: an answer with help", chose === 0 && answers.some((a) => a.w === sym && a.right && a.assisted), JSON.stringify(answers));
        // the PA's gaps
        answers.length = 0;
        G.StoryPA.add(g, { id: "t49", title: "story.pa.title", text: "Students must {1} in the hall.", gaps: [{ right: "assemble", options: ["assemble", "assume", "resemble", "assure"] }] });
        G.StoryPA.open("t49"); await yield0();
        ok("C the PA: the button", AS.can());
        AS.use(); AS.use(); await yield0();
        const outP = Array.from(document.querySelectorAll(".spa-opt.out"));
        ok("C ...two wrong words taken away (no wrong answer marked), never the last", outP.length === 2 && outP.every((b) => b.disabled) && !AS.can() && G.StoryPA.info("t49").wrong.length === 0, outP.map((b) => b.textContent).join());
        G.StoryPA.choose(0); await yield0();
        ok("C ...the right word: an answer with help", answers.some((a) => a.w === "assemble" && a.right && a.assisted), JSON.stringify(answers));
        G.StoryPA.close(); G.Modal.reset();
        // a cabinet
        G.StoryPick.add(g, { id: "t49", at: { x: 2, y: 8, z: 0 }, items: ["bandage", "antiseptic", "gauze", "cough syrup", "eye drops", "ice pack"], want: ["bandage", "antiseptic", "gauze"] });
        G.StoryPick.open("t49"); await yield0();
        AS.use(); AS.use(); await yield0();
        const pi = G.StoryPick.info("t49"), outK = Array.from(document.querySelectorAll(".spk-box.wrong")).length;
        ok("C a cabinet: two boxes not on the list taken away (no wrong pick counted), never the last", outK === 2 && pi.n === 0 && !AS.can(), outK + " / n " + pi.n);
        G.StoryPick.close(); G.Modal.reset();
        // the answers in the air
        answers.length = 0;
        Q.start(g, { id: "t49", items: [{ word: sym, options: [sym, "system", "sympathy"], answer: 0, shuffle: false }] });
        step(30);
        ok("C the answers in the air: the button", AS.can());
        AS.use(); step(2);
        const qs = Q.state, outQ = qs.opts.filter((o) => o.out);
        ok("C ...one crossed out, never aimed at, never the last", outQ.length === 1 && outQ[0].k !== 0 && !AS.can(), outQ.map((o) => o.w).join());
        const right = qs.opts.find((o) => o.k === 0);
        look(right.s.position.x, right.s.position.y, right.s.position.z); step(2);
        Q.onKey({ code: kb.interact }); step(2);
        ok("C ...the right one shot: an answer with help", answers.some((a) => a.w === sym && a.right && a.assisted), JSON.stringify(answers));
        Q.reset(g);
        G.Learning.answerWord = answer0;
      }
      {
        // the principal's plates
        fresh(); spy(); answers.length = 0;
        startAt(7, 4, { x: 13, y: 0, z: 15, yaw: 2, flags: [], guns: ["pistol"], ammo: {} });
        note("Cplates");
        await until(() => P.active && P.info() && P.info().q && P.info().qLock <= 0, 1200);
        P.state.gapT = 99;
        const inf = P.info();
        ok("C the principal's plates: the button", AS.can(), inf && inf.st);
        AS.use(); step(1);
        const B = P.state, outI = (B.q.out || [])[0];
        ok("C ...one wrong plate taken away (grey, ✗), never the last", B.q.out && B.q.out.length === 1 && outI !== B.q.k && /✗/.test(P.plateInfo()[outI].word) && !AS.can(), JSON.stringify(B.q.out) + " " + P.plateInfo().map((p) => p.word).join());
        const eyeP = new THREE.Vector3(); g.camera.getWorldPosition(eyeP);
        const shotP = (i) => P.onShot(g, eyeP, P.plateInfo()[i].pos.clone().sub(eyeP).normalize(), 80);
        const m0 = P.info().misses, s0 = P.info().shield;
        shotP(outI); step(1);
        ok("C ...shot: it answers nothing (no miss, the shield as it was, the same question)", P.info().misses === m0 && P.info().shield === s0 && P.info().q && P.info().q.answer === inf.q.answer && P.info().q.sentence === inf.q.sentence, [m0, P.info().misses, s0, P.info().shield, inf.q.answer, P.info().q && P.info().q.answer].join());
        shotP(B.q.k); step(1);
        ok("C ...the right plate: a layer gone, an answer with help", P.info().shield === s0 - 1 && answers.some((a) => a.right && a.assisted), JSON.stringify(answers.slice(-1)));
        G.Learning.answerWord = answer0;
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
      }
      // ================= D: the finds =================
      {
        fresh();
        startAt(0);
        note("D0");
        ok("D the prologue: the LEXA flyer on the entrance hall's floor (its use point from the start)", USE.has("find:flyer") && CAST.propIds().includes("flyerPaper"), USE.ids().join());
        G.StoryCam.reset(); at(5.6, 0, 9.0);
        const pf = useAt(5.6, 0.25, 7.6);
        ok("D ...read by the interaction button: the flag, its card", pf.indexOf(G.T("story.use.flyer", { key: "E" }).slice(3)) >= 0 && has("found:flyer") && G.Dialog.isOpen() && el("dialog-body").textContent.indexOf("NO STUDY NEEDED") >= 0, pf);
        G.Dialog.close();
        ok("D ...kept in the chapter's save at once", d1().collected.includes("flyer"));
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        startAt(1);
        note("D1");
        ok("D 1-1: the tablet and the mirror's golden word -- props, use points, a sparkle for the golden word", USE.has("find:tablet") && USE.has("find:shortcut") && CAST.propIds().includes("tabletDropped") && CAST.propIds().includes("mirror") && AW.info().sparks.includes("shortcut"), USE.ids().join() + " | " + AW.info().sparks.join());
        at(-3.6, 8, -0.2);
        const pt = useAt(-3.6, 8.25, -1.6);
        ok("D ...the tablet: its card (\"Do not remove LexiLens...\")", has("found:tablet") && el("dialog-body").textContent.indexOf("Do not remove LexiLens") >= 0, pt);
        G.Dialog.close();
        at(10.7, 8, 6.6);
        const pg = useAt(9.35, 9.55, 6.6);
        const gtext = el("dialog-body").textContent;
        ok("D ...the golden word: \"Take the golden word\", the word in gold, its meaning, the sparkle gone", pg.indexOf(G.T("story.use.golden", { key: "E" }).slice(3)) >= 0 && has("found:shortcut") && !!document.querySelector("#dialog-body .sg-word") && gtext.indexOf("shortcut") >= 0 && !AW.info().sparks.includes("shortcut"), pg + " | " + gtext.slice(0, 80));
        ok("D ...a word still to join the bank (decision D1): its draft meaning, it joins the player's words later", gtext.indexOf(G.STORY_WORDS.ch1.shortcut[G.Lang.meaning()] || G.STORY_WORDS.ch1.shortcut.en) >= 0 && gtext.indexOf(G.T("story.golden.later")) >= 0);
        G.Dialog.close();
        // a checkpoint keeps what was found: picked up again, not placed again
        play(() => S.checkpoint(g, null));
        const cp = d1().cp;
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        play(() => S.start("ch1", cp));
        ok("D a checkpoint picked up: found ones not there again", !USE.has("find:tablet") && !USE.has("find:shortcut"), USE.ids().join());
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        // the bank's golden word: into the player's words
        startAt(3);
        note("D3");
        delete G.save.learn.srs.integrity;
        ok("D 1-3: the library's rules board and its golden word", USE.has("find:integrity") && CAST.propIds().includes("rulesBoard"));
        at(-25.6, 4, 8.0);
        useAt(-24.35, 5.6, 8.0);
        const ip = G.WordBank.pairOf(G.WordBank.byId("integrity"));
        ok("D ...a word the bank has: into the player's words at box 1 (asked from tomorrow), the card says so", has("found:integrity") && G.SRS.box(ip) === 1 && G.SRS.state(ip).due > G.Clock.today() && el("dialog-body").textContent.indexOf(G.T("story.golden.added")) >= 0, G.SRS.box(ip));
        ok("D ...one of the play-through's new words (the summary's)", !!(d1().curWords[G.wordKey(ip)] && d1().curWords[G.wordKey(ip)][1] === 1));
        G.Dialog.close();
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        startAt(2);
        ok("D 1-2: the language lab's poster and its golden word", USE.has("find:fluent") && CAST.propIds().includes("labPoster"));
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        startAt(6);
        ok("D 1-6: the trophy cabinet by the office and its golden word", USE.has("find:perseverance") && CAST.propIds().includes("trophyCase") && CAST.propIds().includes("trophyPlaque"));
        // (entered part way through, at a later beat: still there)
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        startAt(6, 6, { x: -10.4, y: 0, z: 6.0, flags: [], guns: ["pistol"], ammo: {} });
        ok("D ...a scene picked up at a later beat has them too", USE.has("find:perseverance"));
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        const c = G.STORY_CHAPTERS.ch1;
        ok("D the fourteen: each with its scene and its card to read again (the notebook's)", c.collectibles.filter((x) => !x.extra).length === 14 && c.collectibles.every((x) => x.where && x.read && x.read.title && x.read.lines.length));
      }
      // ================= E: the notebook =================
      {
        // (what the save says was found: the flyer, the tablet, the shortcut, integrity -- above)
        S.open("ch1"); await yield0();
        const nbB = Array.from(document.querySelectorAll("#dialog-btns button")).find((b) => b.textContent.indexOf(G.T("story.open.notebook")) >= 0);
        if (nbB) nbB.click();
        await yield0();
        ok("E from the chapter's window: the notebook (a window of its own)", NB.info().open && G.Modal.isOpen("story-notebook") && !hid("story-notebook-box"));
        const box = el("story-notebook-box"), txt = box.textContent;
        ok("E its count and kinds (evidence 2/5, memories 0/5, golden words 2/4)", txt.indexOf(G.T("story.nb.count", { n: 4, of: 14 })) >= 0 && txt.indexOf(G.T("story.nb.kind.evidence", { n: 2, of: 5 })) >= 0 && txt.indexOf(G.T("story.nb.kind.memory", { n: 0, of: 5 })) >= 0 && txt.indexOf(G.T("story.nb.kind.golden", { n: 2, of: 4 })) >= 0, txt.slice(0, 200));
        const locked = box.querySelectorAll(".snb-item.locked").length, items = box.querySelectorAll(".snb-item").length;
        ok("E 14 entries, the 10 not found a question mark and their scene", items === 14 && locked === 10 && box.querySelector(".snb-item.locked .snb-where").textContent.length > 0, items + " / " + locked);
        ok("E the rewards and the six achievements listed", box.querySelectorAll(".snb-row").length === 3 + 6);
        const tab = box.querySelector('[data-item="tablet"]');
        tab.click(); await yield0();
        ok("E one found: its card again", el("story-notebook-box").textContent.indexOf("Do not remove LexiLens") >= 0 && NB.info().reading === "tablet");
        key("Escape"); await yield0();
        ok("E Escape: back to the list", NB.info().open && !NB.info().reading);
        const gb = el("story-notebook-box").querySelector('[data-item="shortcut"]');
        gb.click(); await yield0();
        ok("E a golden word: the word, its meaning", !!el("story-notebook-box").querySelector(".sg-word") && el("story-notebook-box").textContent.indexOf("shortcut") >= 0);
        key("Escape"); await yield0(); key("Escape"); await yield0();
        ok("E Escape again: closed -- back to the chapter's window", !NB.info().open && G.Dialog.isOpen());
        G.Dialog.close(); G.Modal.reset();
      }
      // ================= F: the achievements =================
      {
        const won = (id) => !!(G.save.achievements["story_ch1_" + id] && d1().achievements[id]);
        startAt(1);
        note("F");
        S.run.flags.add("somsak:miss"); S.run.flags.add("boss:somsak"); step(2);
        ok("F Word Family: a wrong plate before he fell -- not won", !won("word_family"));
        AW.reset(); S.run.flags.delete("somsak:miss"); S.run.flags.delete("boss:somsak"); step(1);
        S.run.flags.add("boss:somsak"); step(2);
        ok("F ...none: won the moment he falls (the game's achievements, the chapter's save, the toast)", won("word_family") && !hid("hud-achievement-toast"));
        S.run.flags.add("ek:charged"); S.run.flags.add("boss:ek"); step(2);
        ok("F Personal Best: his charge landed -- not won", !won("personal_best"));
        AW.reset(); S.run.flags.delete("ek:charged"); S.run.flags.delete("boss:ek"); step(1); S.run.flags.add("boss:ek"); step(2);
        ok("F ...it never did: won", won("personal_best"));
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        startAt(6);
        S.run.flags.add("fell:min"); step(2);
        play(() => G.StoryScenes.enter(g, S.run, 7, 0)); step(2);
        ok("F Teacher's Pet: Kru Min down in 1-6 -- not won when it is left", !won("teachers_pet"));
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        startAt(6); step(2);
        play(() => G.StoryScenes.enter(g, S.run, 7, 0)); step(2);
        ok("F ...never: won as 1-6 is left", won("teachers_pet"));
        // the fourteen found: Perfect Attendance, the charm
        G.STORY_CHAPTERS.ch1.collectibles.forEach((x) => S.run.flags.add(x.flag));
        play(() => S.collect(g));
        ok("F Perfect Attendance: the fourteenth found -- won at once", won("perfect_attendance"));
        ok("G ...the LexiLens charm unlocked with it", !!(G.save.attach && G.save.attach.unlocked.lexicharm));
        // the end: No Shortcuts and Top of the Class
        d1().curAssist = 1; d1().curRight = 95; d1().curWrong = 5;
        const r1 = AW.check("finish");
        ok("F the end with LEXA Assist used: no No Shortcuts; 95% right: Top of the Class", !won("no_shortcuts") && won("top_class") && r1.includes("top_class"), r1.join());
        d1().curAssist = 0;
        const r2 = AW.check("finish");
        ok("F ...without it: No Shortcuts", won("no_shortcuts") && r2.includes("no_shortcuts"));
        ok("G the chapter done: the Exam Day skin unlocked", (d1().done = true, G.Attach.check(), !!G.save.attach.unlocked["skin:examDay"]));
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        // the Achievements page
        G.UI.renderAchievements();
        const nOn = el("achievements-content").querySelectorAll(".achievement-item").length;
        G.CONFIG.story.enabled = false; G.UI.renderAchievements();
        const nOff = el("achievements-content").querySelectorAll(".achievement-item").length;
        G.CONFIG.story.enabled = true;
        ok("F the Achievements page: Story Mode's six with it, none without", nOn - nOff === 6 && G.ACHIEVEMENTS.filter((a) => a.story).length === 6, nOn + " / " + nOff);
        const files = {};
        for (const l of ["th", "zh", "fr"]) files[l] = await (await fetch("/js/strings-" + l + ".js?r=" + Date.now())).text();
        const inAll = (k) => G.STRINGS.en[k] != null && ["th", "zh", "fr"].every((l) => files[l].includes('"' + k + '":'));
        ok("F their names and lines in the four languages", G.ACHIEVEMENTS.filter((a) => a.story).every((a) => inAll("ach." + a.id + ".name") && inAll("ach." + a.id + ".desc")));
        window._t49files = files;
      }
      // ================= G: the rewards =================
      {
        const pistol = G.WEAPON_DEFS.pistol, rifle = Object.values(G.WEAPON_DEFS).find((d) => d.id !== "melee" && G.Attach.familyOf(d) === "rifle");
        const eh = G.Attach.editorHtml(pistol), er = rifle ? G.Attach.editorHtml(rifle) : "";
        ok("G Exam Day: a pistol's skin (in a pistol's list, not a rifle's)", eh.indexOf('value="examDay"') >= 0 && er.indexOf('value="examDay"') < 0);
        G.Attach.setSkin(pistol.id, "examDay");
        ok("G ...worn by the pistol", G.Attach.loadoutOf(pistol).skin === "examDay");
        ok("G ...never a rifle's", rifle ? !G.Attach.setSkin(rifle.id, "examDay") && G.Attach.loadoutOf(rifle).skin !== "examDay" : true);
        const vm = G.buildWeaponMesh(pistol, { loadout: true });
        const pencil = vm.userData.skin === "examDay" && G.GUN_SKINS.examDay.pattern === "pencil";
        G.disposeObject3D(vm);
        ok("G ...its pencil pattern on the gun's painted parts", pencil);
        ok("G the charm's slot in every gun's window", eh.indexOf('id="att-charm"') >= 0 && (!rifle || er.indexOf('id="att-charm"') >= 0));
        const mods0 = JSON.stringify(G.Attach.effects(pistol));
        G.Attach.set(pistol.id, "charm", "lexicharm");
        const g2 = G.buildWeaponMesh(pistol, { loadout: true });
        ok("G the LexiLens charm hangs on the gun (its glasses, its chain)", G.Attach.loadoutOf(pistol).charm === "lexicharm" && !!g2.userData.charmAt);
        G.disposeObject3D(g2);
        ok("G ...and does nothing (the gun's numbers as they were)", JSON.stringify(G.Attach.effects(pistol)) === mods0, JSON.stringify(G.Attach.effects(pistol)));
        ok("G the rewards in the notebook: both won", AW.rewards("ch1").filter((r) => r.unlock && r.won).length === 2);
        // (a chapter's own pistol is built of blocks -- js/story/voxelgun.js: the skin and the charm in blocks there too)
        startAt(1);
        g.buildWeaponViewModel("pistol");
        const vg = g.weaponViewGroup && g.weaponViewGroup.userData;
        ok("G in a chapter, the blocky pistol: Exam Day's yellow and the charm under its grip", !!vg && vg.voxelGun && vg.voxelSkin === "examDay" && vg.voxelCharm, vg && [vg.voxelGun, vg.voxelSkin, vg.voxelCharm].join());
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
      }
      // ================= H: around it =================
      {
        const n = G.normalizeStory({ ch: { ch1: { curAssist: 3, assists: 7 }, ch2: { curAssist: "x", assists: -2 } } });
        ok("H the save: LEXA Assist presses kept (the play-through's, in all), made valid", n.ch.ch1.curAssist === 3 && n.ch.ch1.assists === 7 && n.ch.ch2.curAssist === 0 && n.ch.ch2.assists === 0);
        fresh(); d1().curAssist = 4;
        play(() => S.start("ch1", null));
        ok("H a new play-through: none yet", d1().curAssist === 0);
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
        const old = JSON.parse(backup); old.settings = Object.assign({}, old.settings, { keybinds: Object.assign({}, old.settings.keybinds, { reload: "KeyH" }) });
        delete old.settings.keybinds.assist;
        const nk = G.normalizeSave(old).settings.keybinds;
        ok("H an old save with H taken: LEXA Assist starts unbound (never two on one key)", nk.assist === "" && nk.reload === "KeyH");
        ok("H the strings: every new one in the four languages", ["story.assist.btn", "story.diff.lang.ielts7", "story.nb.title", "story.reward.lexicharm", "story.ch1.tablet", "story.golden.added", "att.lexicharm.name", "unlock.story.done"].every((k) => (() => { const f = window._t49files || {}; return G.STRINGS.en[k] != null && ["th", "zh", "fr"].every((l) => (f[l] || "").includes('"' + k + '":')); })()));
        // the campaign after: its rules as before
        g.update = real; g.startLevel(1); settle();
        ok("H the campaign after: its own rules (the Learning Style), look-alikes from box 2, no assist button", g.learn && !g.learn.story && DIFF.lookFrom() === null && !AS.can() && hid("story-assist"));
        // (LEXA Assist's H is Story Mode's only while a chapter is played: in the campaign H still closes a tip -- js/gametips.js)
        const tips0 = G.save.settings.tips;
        G.save.settings.tips = true; delete (G.save.tipsSeen || {}).lowAmmo;
        if (G.GameTips) { G.GameTips.show("lowAmmo"); step(2); }
        const tipUp = !!(G.GameTips && G.GameTips.current);
        key("KeyH"); step(2);
        ok("H in the campaign, LEXA Assist on H: H still closes a tip", tipUp && !G.GameTips.current, tipUp + " -> " + (G.GameTips && G.GameTips.current));
        G.save.settings.tips = tips0;
        G.UI.menuOrigin = "lobby"; g.quitToMainMenu(); await yield0();
      }
    } catch (e) {
      ok("no exception", false, String(e && e.stack || e));
    } finally {
      G.Learning.answerWord = answer0;
      G.CONFIG.story.enabled = enabled0;
      G.Input.keys[kb.jump] = false; G.Input.keys[kb.interact] = false; G.Input.mouseDown = false;
      G.Input.mode = mode0;
      G.Audio.speak = speak0;
      g.update = real;
      G.Input.requestPointerLock = lock0;
      if (G.Quiz.active) { G.Quiz.reset(); G.UI.showScreen(null); }
      if (SUM.open) SUM.close();
      if (NB.info().open) NB.close();
      if (G.Dialog.isOpen()) G.Dialog.close();
      G.Modal.reset();
      try { if (g.state !== "MENU") g.quitToMainMenu(); } catch (e) { /* (already out) */ }
      G.save = JSON.parse(backup);
      G.persist(true);
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
    }
    ok("no errors in the page", !errs.length, errs.slice(0, 3).join(" | "));
    const fail = results.filter((r) => !r.pass);
    return { total: results.length, pass: results.length - fail.length, fail, results, numbers, trace };
  }
  return { run };
})();

// Dev-only (not shipped). The 2026-11-30 bugfix (docs/bugfix/2026-11-30/): on an iPad Story Mode's prologue stayed
// on its black screen with the alarm ringing and nothing to tap -- the phone's button lay under the black (both at
// z-index 15), its notifications gone after 4.5 s each. What this suite holds in place:
//   A  the prologue on a touch screen: the black under the touch controls, only the phone and the pause chip on it
//      (both reachable: what a tap at their middle hits), the conversation's notification back and staying until it
//      is opened (BUG-001/002), a tap on it opens the phone; Story and the waves apart (no zombies, no lock asked)
//   B  the watchdog (BUG-001): a black screen waiting for a conversation or an answer -- a button at hintSec, done
//      for the player at actSec, not while paused or a window is open, a tap on its button, the question asked again
//   C  pause (BUG-003): why it paused, no pause but the player's own just after a resume, a lost pointer lock never
//      pauses a touch screen; ten pauses in the prologue: it goes on where it was
//   D  Story Mode's pause menu (BUG-005): no campaign tutorial or journal, back to the last checkpoint (asked first),
//      the Main Menu asked first; a wave run's pause menu as before
//   E  graphics (BUG-006): nothing drawn under an opaque black screen (drawn again paused or with the black off), the
//      slow-game offer (once, one level down, only at Medium and above)
//   F  the bug report (BUG-004): the controls, the middle of the screen, Story Mode's place; an older report still
//      summarised
//   G  the controls by what the device can do (BUG-007): G.handheldFrom over devices incl. an iPad asking for the
//      desktop site (with a trackpad too), the live check with such an iPad's name and touch points; ?debug=1's hook
//      absent without it
//   H  the save of 2026-11-30, before these fixes (tests/fixtures/save-2026-11-30.json): normalised as it was, its
//      Story checkpoint played on from, the file round trip with its SHA-256 (a changed byte refused)
//   I  the layout (BUG-002/008): the z-index scale in order, 100dvh after 100vh on the tall boxes (Safari's toolbar)
//   J  the graphics context lost and given back (BUG-006): said, paused, nothing drawn, drawn again after
//   L  "What's new": what the update fixed (G.CONFIG.whatsNew.fixes) -- after Story Mode's notes, once, five lines;
//      a player new to the game shown none
//   K  around it: the new strings in four languages, no raw keys, no errors
//   (later in the run: D also opens the Vocabulary and Weapon Logs from Story Mode's pause menu -- BUG-011 -- and I
//   checks How to Play's Back in reach as it opens -- BUG-010)
// Load it into the game (in the lobby), then:
//   const r = await G.Round51Test.run();   r.fail -> [] when everything passes
window.G = window.G || {};
G.Round51Test = (function () {
  const yield0 = () => new Promise((r) => setTimeout(r, 0));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = (n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });

  async function run() {
    const results = [], errs = [], numbers = {};
    const ok = (name, pass, info) => { results.push({ name, pass: !!pass, info: info === undefined ? "" : info }); window._t51 = results.length + " " + name; };
    const onErr = (e) => errs.push(String(e.message || (e.reason && e.reason.message) || e.reason || e));
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);
    const g = G.Game, S = G.Story, PH = G.StoryPhone, SCR = G.StoryScreen, SC = G.StoryScenes, I = G.Input, $ = (id) => document.getElementById(id);
    const backup = JSON.stringify(G.save), lock0 = I.requestPointerLock, enabled0 = G.CONFIG.story.enabled, speak0 = G.Audio.speak;
    const wd0 = Object.assign({}, G.CONFIG.story.watchdog), po0 = Object.assign({}, G.CONFIG.perfOffer), render0 = g.renderFrame;
    const real = g._update0 || g.update;
    let locks = 0;
    I.requestPointerLock = () => { locks++; };
    G.Audio.speak = function () {};
    G._missingKeys = {};
    const step = (n, dt) => { for (let i = 0; i < n; i++) real.call(g, dt || 1 / 60); };
    const settle = () => { g.update = () => {}; G.Modal.reset(); g.paused = false; g.state = "GAMEPLAY"; I.clearHeldInputs(); step(2); };
    const play = (fn) => { g.update = real; fn(); settle(); };
    const until = async (fn, n) => { for (let i = 0; i < (n || 600); i++) { if (fn()) return true; step(1); if (i % 40 === 39) await yield0(); } return !!fn(); };
    const secs = async (s) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { step(1); if (i % 40 === 39) await yield0(); } };
    const quit = () => { if (G.Dialog.isOpen()) G.Dialog.close(); g.update = real; if (g.state !== "MENU") g.quitToMainMenu(); g.update = () => {}; G.Modal.reset(); };
    const mode = (m) => { I.padActive = false; I.mode = m; G.UI.applyControlMode(); };
    const has = (f) => !!(S.run && S.run.flags.has(f));
    const wd = () => (S.run && S.run.wd) || {};
    const beat = () => (S.run ? S.run.beatI : -1);
    const shown = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest(".hidden");
    // what a tap at the middle of an element reaches: the element itself (or something inside it)?
    const tappable = (el) => { if (!shown(el)) return false; const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!hit && (hit === el || el.contains(hit)); };
    const z = (el) => (el ? parseInt(getComputedStyle(el).zIndex, 10) : NaN);
    const events = (type, since) => G.Bus.recent.filter((e) => e.type === type && (!since || e.t >= since));
    const dlgTitle = () => ($("dialog-title") ? $("dialog-title").textContent : "");
    const setLang = (l) => (G.lang === l ? Promise.resolve() : new Promise((r) => G.setUILang(l, { done: r })));
    const fresh = () => { G.save.story = { ch: {} }; Object.keys(G.save.tutorialSeen || {}).forEach((k) => { if (/^story_/.test(k)) delete G.save.tutorialSeen[k]; }); };
    const startPrologue = (m) => { quit(); fresh(); mode(m); play(() => S.start("ch1", null)); mode(m); };
    const WDOFF = { hintSec: 1e9, actSec: 1e9 };

    try {
      G.CONFIG.story.enabled = true;
      if (G.save.settings.graphicsQuality !== "low") { G.save.settings.graphicsQuality = "low"; g.applyGraphicsQuality(); }
      G.save.settings.controlMode = "auto";
      const t0 = performance.now();

      // ================= A: the prologue on a touch screen =================
      {
        G.CONFIG.story.watchdog = Object.assign({}, WDOFF);      // (the watchdog is B's)
        startPrologue("touch");
        locks = 0;
        await wait(220);                                   // (the menu screen fades out over 150 ms: a tap in that time reaches it)
        const black = $("story-black"), tc = $("touch-controls"), phone = $("touch-phone"), pause = $("touch-pause");
        ok("A the prologue on a touch screen: its black screen up, the alarm, the touch controls shown",
          S.run && S.run.scene.id === "prologue" && SCR.state.black && document.body.classList.contains("story-black-on") && shown(tc) && I.mode === "touch");
        ok("A the black screen under the touch controls (z " + z(black) + " < " + z(tc) + ")", z(black) < z(tc), z(black) + " / " + z(tc));
        ok("A ...the phone's button on it, reached by a tap at its middle", tappable(phone), phone ? phone.getBoundingClientRect().width + "px" : "none");
        ok("A ...the pause chip on it, reached by a tap too", tappable(pause));
        const others = Array.from(tc.children).filter((c) => c !== phone && c !== pause && c.getClientRects().length && getComputedStyle(c).visibility !== "hidden");
        ok("A ...nothing else of the touch controls over the black (no joystick or fire button over a black screen)", others.length === 0, others.map((c) => c.id || c.className).join(" "));
        await until(() => has("msg:beam2"), 600);
        ok("A the four notifications in (calendar, the ad, Beam's two messages)", ["ntf:cal", "ntf:ad", "msg:beam1", "msg:beam2"].every(has));
        ok("A ...the beat now waiting for Beam's conversation to be read", JSON.stringify(SC.waiting(S.run)) === JSON.stringify({ read: "beam" }), JSON.stringify(SC.waiting(S.run)));
        const gotSticky = await until(() => PH.state.toast && PH.state.toast.sticky, 1600);
        const toastEl = $("story-toast");
        ok("A every notification gone by, nothing opened: Beam's comes back and stays (sticky)", gotSticky && PH.state.toast.thread === "beam" && shown(toastEl), JSON.stringify(PH.state.toast && { th: PH.state.toast.thread, sticky: PH.state.toast.sticky }));
        ok("A ...and a tap reaches it", tappable(toastEl));
        await secs(12);
        ok("A ...still there 12 s later, alone (not replaced, not timed out)", PH.state.toast && PH.state.toast.sticky && PH.state.toast.thread === "beam" && !PH.state.toasts.length && !PH.isOpen());
        ok("A Story and the waves apart: no zombies, no wave, no shop, no gun in the hands, no pointer lock asked on touch",
          g.zombies.length === 0 && g.state === "GAMEPLAY" && document.body.classList.contains("story-hands-free") && locks === 0, "zombies " + g.zombies.length + " locks " + locks);
        toastEl.click();
        step(2);
        ok("A a tap on the notification opens the phone at Beam's conversation: read, the alarm stops", PH.isOpen() && has("read:beam") && !SCR.state.loops.includes("alarm"));
        ok("A ...the sticky notification gone with it", !PH.state.toast || PH.state.toast.thread !== "beam");
        PH.close(); step(2);
        await until(() => G.Dialog.isOpen(), 300);
        ok("A ...then the answer to Beam, two to choose from", G.Dialog.isOpen() && document.querySelectorAll("#dialog-btns .btn").length === 2);
        G.Dialog.choose(1); step(2);
        await until(() => !SCR.state.black, 300);
        ok("A answered: the black screen lifts, the walk to the gate", has("chose:beam") && !document.body.classList.contains("story-black-on"));
      }

      // ================= B: the watchdog =================
      {
        G.CONFIG.story.watchdog = Object.assign({}, wd0);
        const W = G.CONFIG.story.watchdog;
        ok("B its times in the config: a button at " + W.hintSec + " s, done for the player at " + W.actSec + " s", W.hintSec > 0 && W.actSec > W.hintSec && W.actSec <= 15);
        startPrologue("touch");
        await until(() => JSON.stringify(SC.waiting(S.run)) === JSON.stringify({ read: "beam" }), 600);
        step(1);
        const wdEl = () => $("story-wd");
        ok("B the beat waiting for the conversation on the black screen: the watchdog counting, no button yet", wd().kind === "read" && wd().t < 0.5 && !shown(wdEl()), JSON.stringify(wd()));
        await secs(W.hintSec - 0.6);
        ok("B ...still no button just before " + W.hintSec + " s", !shown(wdEl()) && !PH.isOpen());
        await secs(1.0);
        ok("B at " + W.hintSec + " s: a button over the black, \"" + G.T("story.wd.phone") + "\", reached by a tap", shown(wdEl()) && wdEl().textContent === G.T("story.wd.phone") && tappable(wdEl()));
        const tA = Date.now();
        await secs(W.actSec - W.hintSec + 0.4);
        const evA = events("story:watchdog", tA);
        ok("B at " + W.actSec + " s: done for the player -- the phone open at Beam's conversation, read", PH.isOpen() && has("read:beam") && !shown(wdEl()), JSON.stringify(wd()));
        ok("B ...\"story:watchdog\" on the Bus (a bug report's last events): read, by itself", evA.length === 1 && evA[0].p.kind === "read" && evA[0].p.how === "auto" && evA[0].p.scene === "prologue", JSON.stringify(evA.map((e) => e.p)));
        // the question shut without an answer: asked again
        PH.close(); step(2);
        await until(() => G.Dialog.isOpen(), 300);
        G.Dialog.close(); step(2);
        ok("B the answer's window shut without an answer: the beat waits for it, the black still up", JSON.stringify(SC.waiting(S.run)) === JSON.stringify({ chosen: "beam" }) && SCR.state.black && !G.Dialog.isOpen());
        await secs(W.hintSec + 0.4);
        ok("B ...at " + W.hintSec + " s the button says \"" + G.T("story.wd.answer") + "\"", shown(wdEl()) && wdEl().textContent === G.T("story.wd.answer"));
        await secs(W.actSec - W.hintSec + 0.4);
        ok("B ...at " + W.actSec + " s the question asked again (two answers)", G.Dialog.isOpen() && document.querySelectorAll("#dialog-btns .btn").length === 2, dlgTitle());
        G.Dialog.choose(0); step(2);
        ok("B ...answered: the chapter goes on", has("chose:beam"));

        // paused: game time stands still
        startPrologue("touch");
        await until(() => wd().kind === "read", 600);
        await secs(3);
        const t3 = wd().t;
        g.pause("user");
        await secs(W.actSec + 2);
        ok("B paused: the watchdog's clock stands still, nothing done (" + t3.toFixed(1) + " s)", g.paused && Math.abs(wd().t - t3) < 0.05 && !PH.isOpen() && !shown($("story-wd")), (wd().t || 0).toFixed(2));
        g.resume(); settle(); mode("touch");
        await secs(1);
        ok("B ...resumed: it counts on from there", wd().t > t3 + 0.5 && wd().t < t3 + 2, (wd().t || 0).toFixed(2));
        // a window open: the player has something in front of them
        G.Dialog.confirm({ title: "t51", text: "t51" }, () => {});
        const t4 = wd().t;
        await secs(W.actSec + 2);
        ok("B a window open: the clock stands still, nothing done", Math.abs(wd().t - t4) < 0.05 && !PH.isOpen() && G.Dialog.isOpen(), (wd().t || 0).toFixed(2));
        G.Dialog.close(); step(2);
        // a tap on the button
        await until(() => shown($("story-wd")), 600);
        const tB = Date.now();
        $("story-wd").click(); step(2);
        const evB = events("story:watchdog", tB);
        ok("B a tap on the button: the phone open at the conversation, the event says \"tap\"", PH.isOpen() && has("read:beam") && evB.length === 1 && evB[0].p.how === "tap", JSON.stringify(evB.map((e) => e.p)));
        PH.close(); step(2);
        // not on a screen that is not black, nor without a beat that waits for the player
        await until(() => G.Dialog.isOpen(), 300);
        G.Dialog.choose(1); step(2);
        await until(() => !SCR.state.black, 300);
        await secs(W.actSec + 1);
        ok("B the black screen gone: no watchdog (no button, no event)", !shown($("story-wd")) && events("story:watchdog", tB).length === 1);
      }

      // ================= C: pause -- why, the guard, the lock lost =================
      {
        G.CONFIG.story.watchdog = Object.assign({}, WDOFF);
        startPrologue("touch");
        await secs(1);
        const guard = (G.CONFIG.pause && G.CONFIG.pause.resumeGuardMs) || 0;
        ok("C the guard in the config: " + guard + " ms", guard >= 200 && guard <= 2000);
        const tC = Date.now();
        g.pause("user");
        ok("C the player's pause: paused, why (\"user\"), the page marked (body.vz-paused), the event says so",
          g.paused && g.pauseReason === "user" && document.body.classList.contains("vz-paused") && events("game:pause", tC).some((e) => e.p.reason === "user"));
        g.resume(); settle(); mode("touch");
        ok("C resumed: why cleared, the mark off", !g.paused && g.pauseReason == null && !document.body.classList.contains("vz-paused"));
        g.resume(); settle(); mode("touch");
        g.pause("pointerlock");
        ok("C just after a resume a pause that is not the player's own is refused (lock lost / focus gone)", !g.paused && g.state === "GAMEPLAY");
        g.pause("user");
        ok("C ...the player's own is not", g.paused && g.pauseReason === "user");
        g.resume(); settle(); mode("touch");
        await wait(guard + 120);
        G.onPointerLockLost();
        ok("C a lost pointer lock on a touch screen: no pause (it never held one)", !g.paused);
        mode("desktop");
        G.onPointerLockLost();
        ok("C ...with desktop controls: paused, why \"pointerlock\"", g.paused && g.pauseReason === "pointerlock");
        g.resume(); settle(); mode("touch");
        // ten pauses in the prologue: it goes on where it was
        await until(() => has("msg:beam2"), 600);
        const b0 = beat(), errs0 = errs.length;
        let fine = true;
        for (let i = 0; i < 10; i++) {
          const t = S.run.beatT;
          g.pause("user");
          await secs(0.5);
          if (Math.abs(S.run.beatT - t) > 0.01 || !SCR.state.black) fine = false;
          g.resume(); settle(); mode("touch");
          await secs(0.3);
          if (!(S.run.beatT > t)) fine = false;
        }
        ok("C ten pauses in the prologue: its clock stops each time and goes on after, the black kept, the same beat, no errors",
          fine && beat() === b0 && SCR.state.black && errs.length === errs0 && !g.paused, "beat " + b0 + " -> " + beat());
        await wait(220);
        ok("C ...the touch controls back each time (the phone reachable)", tappable($("touch-phone")));
      }

      // ================= D: Story Mode's pause menu =================
      {
        startPrologue("touch");
        await secs(0.5);
        g.pause("user");
        const vis = (id) => shown($(id));
        ok("D Story Mode's pause menu: no campaign tutorial, no journal (a chapter has its notebook)", vis("btn-resume") && !vis("btn-pause-tutorial") && !vis("btn-pause-journal"));
        ok("D ...no checkpoint yet: no \"back to the last checkpoint\"", !vis("btn-pause-storycp"));
        // (BUG-011, the monkey test's finding: the logs opened from Story Mode's pause menu)
        const errsD = errs.length;
        $("btn-pause-vocablog").click();
        ok("D the Vocabulary Log from Story Mode's pause menu: open, the first level's words (where Chapter 1 is), no error",
          G.UI._currentScreen === "screen-vocablog" && document.querySelectorAll("#vocablog-content .vocab-item").length > 50 && !!document.querySelector('#vocablog-tabs .tab-btn.active[data-id="1"]') && errs.length === errsD, (errs.slice(errsD)[0] || G.UI._currentScreen));
        $("btn-vocablog-back").click();
        $("btn-pause-weaponlog").click();
        ok("D ...the Weapon Log too: open, guns listed", G.UI._currentScreen === "screen-weaponlog" && document.querySelectorAll("#weaponlog-content .weaponlog-card").length > 5 && errs.length === errsD, G.UI._currentScreen);
        $("btn-weaponlog-back").click();
        ok("D ...back to the pause menu each time", G.UI._currentScreen === "screen-pause" && g.paused);
        g.resume(); settle();
        S.data("ch1").cp = { scene: 1, beat: 0, hp: 100, guns: [], ammo: {}, flags: ["read:beam", "chose:beam"] };
        g.pause("user");
        ok("D a checkpoint in the save: \"" + G.T("pause.storyCheckpoint") + "\" shown", vis("btn-pause-storycp") && $("btn-pause-storycp").textContent === G.T("pause.storyCheckpoint"));
        $("btn-pause-mainmenu").click();
        ok("D the Main Menu in Story Mode asks first", G.Dialog.isOpen() && dlgTitle() === G.T("pause.storyQuitQ"), dlgTitle());
        G.Dialog.choose(1);
        ok("D ...\"Cancel\": still paused in the chapter", g.paused && g.mode === "story" && S.run && !S.run.over);
        $("btn-pause-storycp").click();
        ok("D \"back to the last checkpoint\" asks first", G.Dialog.isOpen() && dlgTitle() === G.T("pause.storyCheckpointQ"), dlgTitle());
        play(() => G.Dialog.choose(0));
        await secs(0.5);
        ok("D ...yes: the chapter again from its checkpoint (scene 1)", g.mode === "story" && S.run && S.run.sceneI === 1 && !g.paused, S.run && S.run.sceneI);
        quit();
        // a wave run's pause menu as before
        play(() => g.startLevel(1));
        await secs(0.3);
        g.pause("user");
        ok("D a campaign run's pause menu as before: the tutorial and the journal there, no Story checkpoint", vis("btn-pause-tutorial") && vis("btn-pause-journal") && !vis("btn-pause-storycp"));
        $("btn-pause-mainmenu").click();
        ok("D ...its Main Menu leaves at once (no question)", !G.Dialog.isOpen() && g.state === "MENU");
        quit();
      }

      // ================= E: graphics -- nothing drawn under the black, the slow-game offer =================
      {
        startPrologue("touch");
        let drawn = 0;
        g.renderFrame = function () { drawn++; return render0.apply(this, arguments); };
        await wait(((G.CONFIG.story.fadeSec || 1.2) + 0.4) * 1000);
        drawn = 0;
        await frames(12);
        ok("E the black screen fully over the view: the 3D world not drawn (" + drawn + " frames)", SCR.opaque() && drawn === 0, "opaque " + SCR.opaque() + ", drawn " + drawn);
        g.pause("user");
        drawn = 0; await frames(8);
        ok("E ...paused (the black eases off over the pause menu): drawn", drawn > 0, String(drawn));
        g.resume(); settle(); mode("touch");
        SCR.setBlack({ on: false, sec: 0 });
        drawn = 0; await frames(8);
        ok("E ...the black off: drawn again", !SCR.opaque() && drawn > 0, String(drawn));
        g.renderFrame = render0;
        // the slow-game offer
        const PO = G.PerfOffer, q0 = G.save.settings.graphicsQuality;
        G.CONFIG.perfOffer = Object.assign({}, po0, { sec: 1 });
        PO.reset();
        G.save.settings.graphicsQuality = "medium";
        const slow = (n) => { for (let i = 0; i < n; i++) { g.fpsSmoothed = 20; PO.update(g, 0.25); } };
        slow(2);
        ok("E slow at Medium: no offer before its seconds", !PO.info().shown);
        const tE = Date.now();
        slow(4);
        const card = $("perf-offer");
        ok("E ...then once: a card offering Low, the game going on (not paused)", PO.info().shown && shown(card) && card.textContent.indexOf(G.T("settings.qLow")) >= 0 && !g.paused && events("perf:offer", tE).length === 1, card && card.textContent);
        card.querySelector(".po-yes").click();
        ok("E \"Lower\": Low now, the card away, perf:lowered on the Bus", G.save.settings.graphicsQuality === "low" && !PO.info().shown && events("perf:lowered", tE).length === 1);
        G.save.settings.graphicsQuality = "high";
        slow(8);
        ok("E ...never twice in a session", !PO.info().shown && events("perf:offer", tE).length === 1);
        PO.reset();
        G.save.settings.graphicsQuality = "low";
        slow(8);
        ok("E at Low (nothing lower but Very Low) no offer", !PO.info().shown);
        PO.reset();
        G.save.settings.graphicsQuality = "medium";
        g.pause("user"); slow(8);
        const pz = PO.info();
        g.resume(); settle();
        ok("E paused: no offer (the time does not count)", !pz.shown && pz.slowT === 0, JSON.stringify(pz));
        PO.reset();
        G.save.settings.graphicsQuality = q0; g.applyGraphicsQuality();
        G.CONFIG.perfOffer = Object.assign({}, po0);
        quit();
      }

      // ================= F: the bug report =================
      {
        G.CONFIG.story.watchdog = Object.assign({}, wd0);
        startPrologue("touch");
        await until(() => has("msg:beam2"), 600);
        await secs(2);
        const r = G.BugReport.collect();
        ok("F the report's controls: touch, the setting, handheld or not, the lock, the page shown and focused, why paused",
          r.input && r.input.mode === "touch" && r.input.controlMode === "auto" && typeof r.input.handheld === "boolean" && r.input.pointerLocked === false && r.input.visibility === "visible" && "focus" in r.input && r.input.pauseReason === null, JSON.stringify(r.input));
        ok("F ...what is at the middle of the screen, and what covers it (the black screen)", r.middle && typeof r.middle.top === "string" && r.middle.covers.some((c) => /story-black/.test(c)), JSON.stringify(r.middle));
        ok("F ...Story Mode's place: chapter, scene, beat, what it waits for, the black, the watchdog", r.story && r.story.ch === "ch1" && r.story.scene === "prologue" && /beam/.test(r.story.wait || "") && r.story.black === true && r.story.watchdog && r.story.watchdog.kind === "read", JSON.stringify(r.story));
        ok("F ...the screen's pixel ratio, the audio clock", r.graphics && typeof r.graphics.pixelRatio === "number" && r.audio && "time" in r.audio, JSON.stringify({ pr: r.graphics && r.graphics.pixelRatio, a: r.audio }));
        const md = G.BugReport.summary(r);
        ok("F the summary: Input, Middle of the screen, Story lines; the last events with how long before", /- Input: touch/.test(md) && /- Middle of the screen: /.test(md) && /- Story: ch1 scene prologue beat \d+/.test(md) && /black screen/.test(md) && /\(-\d+ ms\)/.test(md), md.split("\n").slice(0, 12).join(" | "));
        let old = "", oldErr = "";
        try { old = G.BugReport.summary({ at: "2026-11-30T12:18:04.935Z", version: { version: "2026.11.30-0441" }, device: { ua: "Mozilla/5.0 (Macintosh)" }, graphics: { quality: "high", fps: {} }, audio: { state: "running" }, game: { state: "GAMEPLAY", mode: "story" }, events: [{ type: "game:pause" }, { type: "game:resume" }] }); } catch (e) { oldErr = String(e); }
        ok("F an older report (before these fields) still summarised, its events as before", !oldErr && /game:pause, game:resume/.test(old) && !/- Input:/.test(old) && !/ ms\)/.test(old), oldErr || old.slice(-80));
        quit();
      }

      // ================= G: the controls by what the device can do; the debug hook =================
      {
        const H = G.handheldFrom;
        const CASES = [
          ["an iPad asking for the desktop site, with a trackpad (fine pointer, hover)", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15", touchPoints: 5, width: 1366, coarse: false, noHover: false }, true],
          ["an iPad asking for the desktop site, fingers only", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15", touchPoints: 5, width: 1180, coarse: true, noHover: true }, true],
          ["an iPad's own name (iPad)", { ua: "Mozilla/5.0 (iPad; CPU OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1", touchPoints: 5, width: 1024, coarse: true, noHover: true }, true],
          ["an iPhone", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X)", touchPoints: 5, width: 390, coarse: true, noHover: true }, true],
          ["an Android tablet", { ua: "Mozilla/5.0 (Linux; Android 15; SM-X710)", touchPoints: 10, width: 1280, coarse: true, noHover: true }, true],
          ["a Mac (no touch)", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", touchPoints: 0, width: 1440, coarse: false, noHover: false }, false],
          ["a Windows PC (no touch)", { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", touchPoints: 0, width: 1920, coarse: false, noHover: false }, false],
          ["a wide Windows laptop with a touch screen", { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", touchPoints: 10, width: 1920, coarse: false, noHover: false }, false],
        ];
        const wrong = CASES.filter(([, e, want]) => H(e) !== want).map(([name]) => name);
        ok("G handheld by what the device can do, " + CASES.length + " devices (an iPad asking for the desktop site among them)", typeof H === "function" && wrong.length === 0, wrong.join("; "));
        // the live check with an iPad's desktop name and touch points
        const ua0 = navigator.userAgent, tp0 = navigator.maxTouchPoints, live0 = G.isHandheld();
        let live = null, back = null;
        try {
          Object.defineProperty(navigator, "userAgent", { value: CASES[0][1].ua, configurable: true });
          Object.defineProperty(navigator, "maxTouchPoints", { value: 5, configurable: true });
          live = G.isHandheld();
        } finally {
          delete navigator.userAgent; delete navigator.maxTouchPoints;
          back = G.isHandheld();
        }
        ok("G ...the live check with that iPad's name and five touch points: handheld (this browser's own answer back after)", live === true && back === live0 && navigator.userAgent === ua0 && navigator.maxTouchPoints === tp0, live + " / " + back);
        ok("G ?debug=1's hook: absent from this page (no window.__vz, nothing scaled)", !/[?&]debug=1/.test(location.search) && window.__vz === undefined && G.DebugHook && G.DebugHook.on === false && G.DebugHook.scale === 1);
      }

      // ================= H: the save of 2026-11-30 (before these fixes) =================
      {
        let fx = null, txt = "", why = "";
        try { txt = await (await fetch("/tests/fixtures/save-2026-11-30.json?v=" + Date.now())).text(); fx = JSON.parse(txt); } catch (e) { why = String(e); }
        ok("H the fixture read (" + txt.length + " bytes)", fx && txt.length > 20000, why);
        let n = null;
        try { n = G.normalizeSave(JSON.parse(txt)); } catch (e) { why = String(e); }
        const cp = n && n.story && n.story.ch.ch1 && n.story.ch.ch1.cp;
        ok("H normalised as it was: its Story checkpoint (scene 3, beat 6), choices, finds, its memory boxes, its settings",
          cp && cp.scene === 3 && cp.beat === 6 && n.story.ch.ch1.choices.beam === "promise" && n.story.ch.ch1.collected.length === 3
          && Object.keys(n.learn.srs).length === Object.keys(fx.learn.srs).length && n.settings.uiLang === fx.settings.uiLang && n.customWords.length === fx.customWords.length, why || JSON.stringify(cp));
        ok("H ...and normalising it again changes nothing", n && JSON.stringify(G.normalizeSave(JSON.parse(JSON.stringify(n)))) === JSON.stringify(n));
        // the file and its checksum
        const keep = G.save;
        let made = null, back = null, bad = "";
        try {
          G.save = n;
          made = await G.SaveFile.make();
          back = await G.SaveFile.read(made.text);
          const o = JSON.parse(made.text);
          o.payload = (o.payload[0] === "A" ? "B" : "A") + o.payload.slice(1);
          try { await G.SaveFile.read(JSON.stringify(o)); bad = "accepted"; } catch (e) { bad = String(e.message || e); }
        } catch (e) { why = String(e); } finally { G.save = keep; }
        ok("H the file made from it and read back: the same checkpoint and memory boxes", back && back.save.story.ch.ch1.cp.scene === 3 && Object.keys(back.save.learn.srs).length === Object.keys(n.learn.srs).length, why);
        ok("H ...a file with one byte changed: refused, saying why", bad && bad !== "accepted", bad);
        // played on from its checkpoint
        quit();
        G.save = n;
        const errs1 = errs.length;
        mode("desktop");
        play(() => S.start("ch1", S.data("ch1").cp));
        await secs(1);
        ok("H the chapter played on from the fixture's checkpoint: scene 3, its flags and finds, no errors",
          S.run && S.run.sceneI === 3 && has("read:beam") && has("found:flyer") && g.mode === "story" && errs.length === errs1, S.run && S.run.sceneI + " " + (errs.slice(errs1)[0] || ""));
        quit();
        G.save = keep;
      }

      // ================= I: the layout =================
      {
        const cs = getComputedStyle(document.documentElement), v = (k) => parseInt(cs.getPropertyValue(k), 10);
        const scale = ["--z-hud", "--z-cutscene", "--z-touch", "--z-cutscene-controls", "--z-screen", "--z-phone", "--z-modal", "--z-story-window", "--z-toast", "--z-rotate", "--z-report", "--z-loading"].map((k) => [k, v(k)]);
        ok("I the z-index scale: every layer named, in order (HUD < black < touch < cinematic controls < screens < phone < windows < toasts < report < loading)",
          scale.every(([, n], i) => n > 0 && (i === 0 || n > scale[i - 1][1])), scale.map(([k, n]) => k.slice(4) + " " + n).join(", "));
        const want = { ".story-black": "--z-cutscene", ".touch-controls": "--z-touch", ".story-phone": "--z-phone", ".dialog-overlay": "--z-modal", ".loading-overlay": "--z-loading" };
        const rules = [];
        Array.from(document.styleSheets).forEach((sh) => { let list = []; try { list = Array.from(sh.cssRules); } catch (e) { list = []; } list.forEach((r) => { if (r.selectorText) rules.push(r); if (r.cssRules) Array.from(r.cssRules).forEach((x) => { if (x.selectorText) rules.push(x); }); }); });
        const bad = Object.keys(want).filter((sel) => !rules.some((r) => r.selectorText.split(",").map((s) => s.trim()).includes(sel) && r.style.zIndex === "var(" + want[sel] + ")"));
        ok("I ...the black screen, the touch controls, the phone, the windows, the loading screen on it", bad.length === 0, bad.join(" "));
        const TALL = [".codex-box", ".hud-challenge-box", ".learn-box", ".boot-panel", ".home-menu", ".story-pa", ".story-pick", ".story-summary", ".story-notebook"];
        const noDvh = TALL.filter((sel) => !rules.some((r) => r.selectorText.split(",").map((s) => s.trim()).includes(sel) && /dvh/.test(r.style.maxHeight)));
        ok("I the tall boxes' height within what is on screen: 100dvh after 100vh (Safari's toolbar; a browser without dvh keeps vh)", CSS.supports("height", "1dvh") ? noDvh.length === 0 : true, noDvh.join(" "));
        // (BUG-010) How to Play: longer than the screen, its Back in reach as it opens (the soft-lock check's finding)
        quit();
        G.UI.showScreen("screen-howtoplay");
        await wait(260);
        const hb = $("btn-howtoplay-back"), howto = $("screen-howtoplay");
        ok("I How to Play: longer than the screen (" + howto.scrollHeight + " > " + howto.clientHeight + "), its Back reached by a tap as it opens, and after scrolling to the end",
          howto.scrollHeight > howto.clientHeight && tappable(hb) && (() => { howto.scrollTop = howto.scrollHeight; return tappable(hb); })(), howto.scrollHeight + "/" + howto.clientHeight);
        howto.scrollTop = 0;
        G.UI.menuOrigin = "lobby"; G.UI.goToMainMenu();
      }

      // ================= J: the graphics context lost and given back =================
      {
        startPrologue("desktop");
        SCR.setBlack({ on: false, sec: 0 });
        await wait(((G.CONFIG.pause && G.CONFIG.pause.resumeGuardMs) || 500) + 100);
        const gl = g.renderer.getContext(), ext = gl && gl.getExtension("WEBGL_lose_context");
        let drawn = 0;
        g.renderFrame = function () { drawn++; return render0.apply(this, arguments); };
        const tJ = Date.now();
        const lost = new Promise((r) => g.renderer.domElement.addEventListener("webglcontextlost", () => r(true), { once: true }));
        if (ext) ext.loseContext(); else g.renderer.domElement.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
        const gotLost = await Promise.race([lost, wait(3000).then(() => false)]);
        await yield0();
        const note = $("gl-notice");
        ok("J the graphics context lost" + (ext ? "" : " (a simulated event: no WEBGL_lose_context here)") + ": said on screen with a Reload button, the game paused (\"gl\")",
          gotLost && g._glLost && shown(note) && note.textContent.indexOf(G.T("gl.lost")) >= 0 && !!note.querySelector(".gn-reload") && g.paused && g.pauseReason === "gl", JSON.stringify({ gotLost, lost: g._glLost, paused: g.paused, why: g.pauseReason }));
        ok("J ...in the error list (the bug report) and on the Bus", G.Diag.errors().some((e) => /WebGL context lost/.test(e.message)) && events("game:glLost", tJ).length >= 1);
        drawn = 0; await frames(6);
        ok("J ...nothing drawn while it is gone", drawn === 0, String(drawn));
        const restored = new Promise((r) => g.renderer.domElement.addEventListener("webglcontextrestored", () => r(true), { once: true }));
        if (ext) ext.restoreContext(); else g.renderer.domElement.dispatchEvent(new Event("webglcontextrestored"));
        const gotBack = await Promise.race([restored, wait(5000).then(() => false)]);
        await yield0();
        ok("J given back: the notice away, the event on the Bus", gotBack && !g._glLost && !shown(note) && events("game:glRestored", tJ).length >= 1);
        g.resume(); settle();
        const errs2 = errs.length;
        drawn = 0; await frames(6);
        ok("J ...resumed: drawn again, no errors", drawn > 0 && errs.length === errs2, drawn + " " + (errs.slice(errs2)[0] || ""));
        g.renderFrame = render0;
        quit();
      }

      // ================= L: "What's new" -- what the update fixed (G.CONFIG.whatsNew.fixes) =================
      {
        const WN = G.WhatsNew, F = G.CONFIG.whatsNew.fixes, S1 = G.CONFIG.whatsNew.story;
        const unread = (id) => { delete G.save.tutorialSeen["news_" + id]; };
        const isRead = (id) => !!G.save.tutorialSeen["news_" + id];
        quit(); G.UI.menuOrigin = "lobby"; G.UI.goToMainMenu(); if (G.Dialog.isOpen()) G.Dialog.close();
        G.save.tutorialDone = true;
        ok("L the fixes' notes in the config: their own id, five lines, every set's key known to the test runner", F && F.id && F.items.length === 5 && WN.keys().includes("news_" + F.id), F && F.id);
        unread(S1.id); unread(F.id);
        ok("L an old player with both unread: Story Mode's notes first", WN.due() && WN.key() === "news_" + S1.id && !WN.fixes(), WN.key());
        WN.maybeShow();
        ok("L ...shown: Story Mode's", G.Dialog.isOpen() && dlgTitle() === G.T(S1.title), dlgTitle());
        G.Dialog.choose(1);
        ok("L read: then the fixes are due", isRead(S1.id) && WN.due() && WN.key() === "news_" + F.id && WN.fixes(), WN.key());
        WN.maybeShow();
        const items = Array.from(document.querySelectorAll("#dialog-body .news-item"));
        ok("L ...shown: \"" + G.T(F.title) + "\", five lines, each with its title and text", G.Dialog.isOpen() && dlgTitle() === G.T(F.title) && items.length === 5 && items.every((li) => li.querySelector("b").textContent.length > 2 && li.querySelector("span span, .news-txt > span").textContent.length > 10), items.length);
        G.Dialog.choose(1);
        ok("L read too: nothing more due, the key back to Story Mode's (as before)", isRead(F.id) && !WN.due() && WN.key() === "news_" + S1.id, WN.key());
        // a player new to the game: none of them, both marked read
        G.save.learn.srs = {}; G.save.levelHighScores = {}; G.save.tutorialDone = false; if (G.save.meta) G.save.meta.playSec = 0; if (G.save.training) G.save.training.done = false;
        unread(S1.id); unread(F.id);
        const shownNew = WN.maybeShow();
        ok("L a player new to the game: shown none, both sets marked read at once", !shownNew && !G.Dialog.isOpen() && isRead(S1.id) && isRead(F.id));
        if (G.Dialog.isOpen()) G.Dialog.close();
      }

      // ================= K: around it =================
      {
        const KEYS = ["story.wd.phone", "story.wd.answer", "pause.storyCheckpoint", "pause.storyCheckpointQ", "pause.storyQuitQ", "pause.storyQuitText", "perf.offer", "perf.lower", "perf.keep", "gl.lost", "gl.reload",
          "news.fixTitle", "news.fixIntro", "news.fixPhone.t", "news.fixPhone.d", "news.fixIpad.t", "news.fixIpad.d", "news.fixPause.t", "news.fixPause.d", "news.fixGfx.t", "news.fixGfx.d", "news.fixMore.t", "news.fixMore.d"];
        const missing = [];
        for (const l of ["th", "zh", "fr", "en"]) {
          await setLang(l);
          KEYS.forEach((k) => { const t = G.T(k, { fps: 20, q: "Low" }); if (!t || t === k) missing.push(l + ":" + k); });
        }
        ok("K the new lines in all four languages (" + KEYS.length + " each)", missing.length === 0, missing.join(" "));
        ok("K no string key missing anywhere in the suite", !Object.keys(G._missingKeys || {}).length, Object.keys(G._missingKeys || {}).join(" "));
        numbers.seconds = Math.round((performance.now() - t0) / 1000);
        ok("K no errors in the suite (" + numbers.seconds + " s)", errs.length === 0, errs.slice(0, 3).join(" | "));
      }
    } catch (e) {
      ok("crashed", false, String(e && e.stack || e));
    } finally {
      try { quit(); } catch (e) { /* the menus may already be up */ }
      g.renderFrame = render0;
      G.CONFIG.story.watchdog = wd0; G.CONFIG.perfOffer = po0; G.CONFIG.story.enabled = enabled0;
      if (G.PerfOffer) { G.PerfOffer.reset(); G.PerfOffer.glNotice(false); }
      g.update = real;
      I.requestPointerLock = lock0; G.Audio.speak = speak0;
      G.save = G.normalizeSave(JSON.parse(backup)); G.persist(true);
      if (G.lang !== "en") await setLang("en");
      mode("desktop");
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
    }
    const fail = results.filter((r) => !r.pass).map((r) => r.name + " :: " + r.info);
    return { pass: results.length - fail.length, total: results.length, fail, results, numbers };
  }
  return { run };
})();

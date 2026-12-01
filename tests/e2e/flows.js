// Dev-only (2026-11-30 bugfix, phase D). The end-to-end flows of the prompt, run inside the game's page by
// tests/e2e/flows.ps1 for each device profile (an iPad asking for the desktop site, a 1440x900 and a 1920x1080
// desktop -- emulated in headless Edge over CDP: no Playwright or WebKit here). The game is stepped by hand
// (G.Game.update stubbed, its real update called with a fixed step): on this machine's software WebGL a page left to
// run Story Mode's real loop stops answering, and a fixed step is the time scale of ?debug=1 anyway.
//   await G.E2EFlows.one(n)   n = 1..10 -> { n, name, pass, checks: [[name, pass, info]], errors }
//   1 boot without errors        2 every Main Menu page and back       3 Story's prologue, alarm to scene 1-1
//   4 ten pauses in the prologue 5 pointer lock refused, audio blocked, the page hidden and back
//   6 WebGL context lost/back    7 save file out and in, the old saves (fixtures)   8 the four languages
//   9 a campaign run's first wave   10 a bug report with the new fields
window.G = window.G || {};
G.E2EFlows = (function () {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const yield0 = () => new Promise((r) => setTimeout(r, 0));
  const NAMES = ["", "boot without errors", "every Main Menu page and back", "Story's prologue: the alarm to scene 1-1", "ten pauses in the prologue",
    "pointer lock refused, audio blocked, the page hidden", "WebGL context lost and back", "save file out and in, the old saves", "the four languages", "a campaign run's first wave", "a bug report with the new fields"];
  const g = () => G.Game;
  const real = () => G.Game._update0;
  const step = (n, dt) => { for (let i = 0; i < n; i++) real().call(g(), dt || 1 / 30); };
  const settle = () => { const gg = g(); gg.update = () => {}; G.Modal.reset(); gg.paused = false; gg.state = "GAMEPLAY"; G.Input.clearHeldInputs(); step(2); };
  const play = (fn) => { const gg = g(); gg.update = real(); fn(); settle(); };
  const toMenu = () => { const gg = g(); if (G.Dialog.isOpen()) G.Dialog.close(); gg.update = real(); if (gg.state !== "MENU") gg.quitToMainMenu(); gg.update = () => {}; G.Modal.reset(); G.UI.menuOrigin = "home"; G.UI.goToMainMenu(); };
  const shown = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest(".hidden");
  const reach = (el) => { if (!shown(el)) return false; const r = el.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && (h === el || el.contains(h)); };
  const freshStory = () => { G.save.story = { ch: {} }; Object.keys(G.save.tutorialSeen || {}).forEach((k) => { if (/^story_/.test(k)) delete G.save.tutorialSeen[k]; }); };
  const touch = () => G.Input.mode === "touch";

  async function one(n) {
    const checks = [], errs = [];
    const ok = (name, pass, info) => checks.push([name, !!pass, info === undefined ? "" : String(info).slice(0, 300)]);
    const onErr = (e) => errs.push(String(e.message || (e.reason && (e.reason.stack || e.reason.message)) || e.reason || e).slice(0, 300));
    window.addEventListener("error", onErr); window.addEventListener("unhandledrejection", onErr);
    const diag0 = G.Diag.errors().length, backup = JSON.stringify(G.save), lock0 = G.Input.requestPointerLock;
    G.Input.requestPointerLock = () => {};
    G._missingKeys = {};
    const S = G.Story, PH = G.StoryPhone, SC = G.StoryScenes, SCR = G.StoryScreen, $ = (id) => document.getElementById(id);
    try {
      if (n === 1) {
        ok("the Main Menu up", G.MainMenu.visible() && g().state === "MENU");
        ok("no errors since the page opened", G.Diag.errors().length === 0, G.Diag.errors().map((e) => e.message).join(" | "));
        ok("the version on screen", /\d{4}\.\d\d\.\d\d/.test(document.body.innerText) || !!(G.Updater && G.Updater.label()), G.Updater && G.Updater.label());
        ok("the controls by what the device can do (handheld " + G.isHandheld() + " -> " + G.Input.mode + ")", G.save.settings.controlMode !== "auto" || (G.isHandheld() ? G.Input.mode === "touch" : true), G.Input.mode);
      } else if (n === 2) {
        toMenu(); await wait(250);
        const btns = Array.from(document.querySelectorAll("#screen-home .home-menu .hm-item")).filter((b) => shown(b) && !b.disabled);
        const visited = [], stuck = [];
        for (let i = 0; i < btns.length; i++) {
          toMenu(); await wait(250);
          const b = Array.from(document.querySelectorAll("#screen-home .home-menu .hm-item")).filter((x) => shown(x) && !x.disabled)[i];
          if (!b) continue;
          const label = (b.innerText || b.id || "?").trim().split("\n")[0].slice(0, 24);
          b.click(); await wait(400);
          if (G.Modal.isOpen && G.Modal.isOpen("brightness")) G.BrightnessCal.ok();
          const scr = G.UI._currentScreen, win = G.Modal.top() ? G.Modal.top().id : null, inRun = g().state === "GAMEPLAY";
          visited.push(label + "->" + (win || (inRun ? "run:" + g().mode : scr)));
          // a way back: a back / close button a tap reaches; in a run (Daily Review) the pause -- its chip on touch,
          // Escape with a keyboard
          const backs = () => Array.from(document.querySelectorAll("[data-pad-back], .btn-back, [id$='-back'], [id$='-close'], .dialog-btns button"));
          let back = backs().find((x) => reach(x));
          // (a long page -- How to Play -- has its Back at the end: scrolled to, as a player would)
          if (!back) { const far = backs().find((x) => shown(x)); if (far) { far.scrollIntoView({ block: "center" }); await wait(80); if (reach(far)) { back = far; visited[visited.length - 1] += " (Back after scrolling)"; } } }
          const pauseWay = inRun && (!touch() || reach($("touch-pause")));
          if (!back && !pauseWay) stuck.push(label + " (" + (win || scr) + ")");
          if (back) { back.click(); await wait(300); }
          else document.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true }));
          await wait(200);
        }
        toMenu(); await wait(250);
        ok("every Main Menu entry opened (" + visited.length + ")", visited.length >= 5, visited.join(", "));
        ok("...each with a way back a tap reaches", stuck.length === 0, stuck.join(", "));
        ok("...the Main Menu back at the end", G.MainMenu.visible());
      } else if (n === 3) {
        toMenu(); freshStory();
        const m0 = G.Input.mode;
        play(() => S.start("ch1", null)); G.Input.mode = m0; G.UI.applyControlMode();
        await wait(220);
        ok("the prologue: a black screen, the alarm", S.run && S.run.scene.id === "prologue" && SCR.state.black && SCR.state.loops.includes("alarm"));
        if (touch()) ok("...on touch the phone's button reachable on the black", reach($("touch-phone")));
        let i = 0, forced = 0;
        while (S.run && S.run.sceneI < 1 && i < 6000) {
          const w = SC.waiting(S.run) || {};
          if (w.read && !PH.isOpen()) PH.open(w.read);
          else if (PH.isOpen() && S.run.flags.has("read:" + (w.read || ""))) PH.close();
          else if (G.Dialog.isOpen()) G.Dialog.choose(0);
          else if (w.time == null && i % 90 === 89) { S.run.forceNext = true; forced++; }      // (?debug=1's skipBeat: a beat that waits for play)
          step(1);
          if (++i % 60 === 0) await yield0();
        }
        ok("scene 1-1 reached (" + i + " steps, " + forced + " beats skipped as ?debug=1 does)", S.run && S.run.sceneI >= 1, S.run && S.run.scene.id);
        ok("...the prologue marked done", S.data("ch1").prologueDone === true);
      } else if (n === 4) {
        toMenu(); freshStory();
        const m0 = G.Input.mode;
        play(() => S.start("ch1", null)); G.Input.mode = m0; G.UI.applyControlMode();
        // (from the beat that waits for Beam's conversation: it does not move on by itself, so its clock can be read
        // across a pause -- a beat that ends in the middle starts the next one's clock from 0)
        for (let i = 0; i < 600 && !(SC.waiting(S.run) || {}).read; i++) step(1);
        const b0 = S.run.beatI, bad = [];
        for (let k = 0; k < 10; k++) {
          const t = S.run.beatT;
          g().pause("user"); step(15);
          if (Math.abs(S.run.beatT - t) > 0.01) bad.push(k + " paused " + t.toFixed(2) + "->" + S.run.beatT.toFixed(2));
          g().resume(); settle(); G.Input.mode = m0; G.UI.applyControlMode(); step(8);
          if (!(S.run.beatT > t) && S.run.beatI === b0) bad.push(k + " resumed " + t.toFixed(2) + "->" + S.run.beatT.toFixed(2));
        }
        await wait(220);
        ok("ten pauses: the prologue's clock stops and goes on each time", !bad.length && S.run.beatI === b0 && !g().paused, bad.join("; ") || "beat " + b0 + " -> " + S.run.beatI);
        ok("...the black screen kept, nothing hidden that should not be", SCR.state.black && (!touch() || reach($("touch-pause"))));
      } else if (n === 5) {
        toMenu();
        // the lock refused (a touch screen, a browser that says no): requestPointerLock throwing or its promise refused
        const el = g().renderer.domElement, rpl0 = el.requestPointerLock;
        el.requestPointerLock = function () { return Promise.reject(new DOMException("refused", "NotAllowedError")); };
        let threw = "";
        try { lock0.call(G.Input); } catch (e) { threw = String(e); }
        await wait(100);
        el.requestPointerLock = function () { throw new DOMException("refused", "NotSupportedError"); };
        try { lock0.call(G.Input); } catch (e) { threw = threw || String(e); }
        el.requestPointerLock = rpl0;
        ok("the pointer lock refused (a promise refused, or thrown): no error out of the game", !threw && errs.length === 0, threw || errs[0]);
        // the audio held back: a context still suspended, unlocked on the next gesture
        const A = G.Audio;
        if (A.ctx) { try { await A.ctx.suspend(); } catch (e) { /* a context that cannot */ } }
        let aerr = "";
        try { if (A.unlock) A.unlock(); document.dispatchEvent(new Event("pointerdown")); } catch (e) { aerr = String(e); }
        await wait(300);
        ok("audio held back: no error, the game goes on (" + (A.ctx ? A.ctx.state : "no context") + ")", !aerr && errs.length === 0, aerr);
        // the page hidden and shown again (another app, the tab switched)
        play(() => g().startLevel(1));
        const vis = (h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); };
        vis(true); await wait(100); vis(false); await wait(300);
        delete document.hidden; delete document.visibilityState;
        ok("the page hidden and back during a run: no error, the run still there", errs.length === 0 && g().state !== "MENU", g().state);
        toMenu();
      } else if (n === 6) {
        toMenu(); freshStory();
        play(() => S.start("ch1", null));
        SCR.setBlack({ on: false, sec: 0 });
        await wait(700);
        const gl = g().renderer.getContext(), ext = gl && gl.getExtension("WEBGL_lose_context"), cv = g().renderer.domElement;
        const lost = new Promise((r) => cv.addEventListener("webglcontextlost", () => r(true), { once: true }));
        if (ext) ext.loseContext(); else cv.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
        const gotLost = await Promise.race([lost, wait(3000).then(() => false)]);
        await yield0();
        ok("context lost: said on screen, paused", gotLost && g()._glLost && shown($("gl-notice")) && g().paused, JSON.stringify({ gotLost, lost: g()._glLost, paused: g().paused }));
        const back = new Promise((r) => cv.addEventListener("webglcontextrestored", () => r(true), { once: true }));
        if (ext) ext.restoreContext(); else cv.dispatchEvent(new Event("webglcontextrestored"));
        const gotBack = await Promise.race([back, wait(5000).then(() => false)]);
        await yield0();
        g().resume(); settle();
        let drew = "";
        try { g().renderFrame(); } catch (e) { drew = String(e); }
        ok("given back: the notice away, a frame drawn, the game resumed", gotBack && !g()._glLost && !shown($("gl-notice")) && !drew && !g().paused, drew);
        toMenu();
      } else if (n === 7) {
        const keep = G.save;
        const made = await G.SaveFile.make();
        const back = await G.SaveFile.read(made.text);
        ok("the save out as a file and read back: the same (memory boxes, settings)", JSON.stringify(back.save.learn) === JSON.stringify(G.normalizeSave(JSON.parse(JSON.stringify(keep))).learn) && back.save.settings.uiLang === keep.settings.uiLang);
        const names = ["save-2026-11-30.json", "save-v-expansion9.json", "save-v-current.json"], res = [];
        for (const f of names) {
          try {
            const txt = await (await fetch("/tests/fixtures/" + f + "?v=" + Date.now())).text();
            const r = await G.SaveFile.read(txt);
            res.push(f + ":" + (r && r.save && r.save.settings ? "ok" : "empty"));
          } catch (e) { res.push(f + ": " + (e.message || e)); }
        }
        ok("the old saves (fixtures) read without a fault", res.every((x) => /:ok$/.test(x)), res.join(" "));
        G.save = keep;
      } else if (n === 8) {
        toMenu();
        const seen = {};
        for (const l of ["th", "zh", "fr", "en"]) {
          await new Promise((r) => G.setUILang(l, { done: r }));
          await wait(150);
          seen[l] = (document.querySelector("#screen-mainmenu") || document.body).innerText.slice(0, 40).replace(/\s+/g, " ");
        }
        ok("four languages switched, the menu's text changing with each", new Set(Object.values(seen)).size === 4, JSON.stringify(seen));
        ok("...no string key missing (no raw key on screen)", !Object.keys(G._missingKeys || {}).length, Object.keys(G._missingKeys || {}).join(" "));
      } else if (n === 9) {
        toMenu();
        play(() => g().startLevel(1));
        G.Input.mode = touch() ? "touch" : G.Input.mode; G.UI.applyControlMode();
        let i = 0;
        while (g().zombies.filter((z) => z.alive).length === 0 && i < 1200) { step(1); if (++i % 60 === 0) await yield0(); }
        ok("a campaign run: wave 1 under way, zombies coming (" + i + " steps)", g().wave >= 1 && g().zombies.some((z) => z.alive), "wave " + g().wave);
        ok("...the HUD up, no Story Mode in it", shown($("hud")) && g().mode === "campaign" && !document.body.classList.contains("story-run"));
        if (touch()) {
          await wait(250);                                  // (the menu screen fades out over 150 ms: a tap in that time reaches it)
          const tb = Array.from(document.querySelectorAll("#touch-controls .touch-btn")).filter((b) => shown(b));
          const hitAt = (b) => { const r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return (b.id || b.className.split(" ")[0]) + "->" + (h ? h.id || h.tagName.toLowerCase() + "." + String(h.className).split(" ")[0] : "none"); };
          ok("...on touch the controls reachable (" + tb.length + " shown)", tb.some((b) => reach(b)), tb.slice(0, 4).map(hitAt).join(" ") || "none shown; controls " + ($("touch-controls") || {}).className);
        }
        toMenu();
      } else if (n === 10) {
        toMenu(); freshStory();
        const m0 = G.Input.mode;
        play(() => S.start("ch1", null)); G.Input.mode = m0; G.UI.applyControlMode();
        step(60);
        const r = G.BugReport.collect(), md = G.BugReport.summary(r);
        ok("the report's controls, middle of the screen, Story Mode's place", r.input && r.input.mode === G.Input.mode && r.middle && r.story && r.story.ch === "ch1", JSON.stringify({ i: r.input, s: r.story && r.story.scene }));
        ok("...in its summary", /- Input: /.test(md) && /- Middle of the screen: /.test(md) && /- Story: ch1/.test(md));
        toMenu();
      }
    } catch (e) {
      ok("crashed", false, String(e && e.stack || e));
    } finally {
      try { toMenu(); } catch (e) { /* the menus may be up already */ }
      g().update = real();
      G.Input.requestPointerLock = lock0;
      G.save = G.normalizeSave(JSON.parse(backup)); G.persist(true);
      if (G.lang !== (G.save.settings.uiLang || "en")) await new Promise((r) => G.setUILang(G.save.settings.uiLang || "en", { done: r }));
      window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onErr);
    }
    const diag = G.Diag.errors().slice(diag0).map((e) => e.message).filter((m) => !/WebGL context lost/.test(m));
    if (diag.length) checks.push(["no errors in the game's collector", false, diag.slice(0, 3).join(" | ")]);
    if (errs.length) checks.push(["no errors in the page", false, errs.slice(0, 3).join(" | ")]);
    return { n, name: NAMES[n], pass: checks.every((c) => c[1]), checks };
  }
  return { one, NAMES };
})();

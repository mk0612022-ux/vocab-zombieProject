// Dev-only (not shipped). The story series' round 12 (the full test and the deploy): Story Mode was kept hidden at the
// round's deploy, then opened for everyone (the user, 2026-11-29: G.CONFIG.story.enabled true; with it false, ?story=1
// previews it); its "What's new" notes and its part of How to Play, both shown only while Story Mode is on; a scene's
// props in a draw call a material (G.VoxelProps.compact); every line of Story Mode's text measured in the four languages
// (tools/story-text-audit.js) and its screens through the UI audit (tools/ui-text-audit.js, its "story:" steps).
//   A  Story Mode on by default -- the Story tab, its notes due, its part of How to Play; the flag off: none of them
//   B  Story Mode's "What's new": its six lines (config, strings in four languages), by itself on the Main Menu for an
//      old player, once (its own id: the update's notes untouched), the key named as bound, How to Play at its part,
//      never for a new player, never with Story Mode off, a finger's size, the controller
//   C  How to Play's Story Mode part: shown only with Story Mode on, the same tags in every language, the keys it names
//   D  a scene's props compacted: one mesh a material, the same shape, what moves left alone, the merged geometry
//      disposed with the prop, 1-1's corridor in fewer draw calls (under 150 on Low with three zombies), the setting off
//   E  every line of Story Mode on screen in en/th/zh/fr (desktop and touch): nothing off the screen, nothing cut, no
//      subtitle missing, no string missing
//   F  Story Mode's screens through the UI audit (en, th): no Thai left over in English, nothing overflowing
//   G  around it: the strings, the campaign after, no errors
// Load it into the game (in the lobby), then:
//   const r = await G.Round50Test.run();   r.fail -> [] when everything passes
window.G = window.G || {};
G.Round50Test = (function () {
  const yield0 = () => new Promise((r) => setTimeout(r, 0));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const THAI = new RegExp("[" + String.fromCharCode(0x0E00) + "-" + String.fromCharCode(0x0E7F) + "]");
  const load = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src + "?v=" + Date.now(); s.onload = ok; s.onerror = no; document.head.appendChild(s); });

  async function run() {
    const results = [], errs = [], numbers = {};
    const ok = (name, pass, info) => { results.push({ name, pass: !!pass, info: info === undefined ? "" : info }); window._t50 = results.length + " " + name; };
    const onErr = (e) => errs.push(String(e.message || (e.reason && e.reason.message) || e.reason || e));
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);
    const g = G.Game, S = G.Story, WN = G.WhatsNew, CW = G.CONFIG.whatsNew, T = (k, v) => G.T(k, v), $ = (id) => document.getElementById(id);
    const backup = JSON.stringify(G.save), lock0 = G.Input.requestPointerLock, enabled0 = G.CONFIG.story.enabled, lang0 = G.lang, speak0 = G.Audio.speak;
    const real = g._update0 || g.update;
    const I = G.Input, P = G.Pad, mode0 = I.mode;
    G.Input.requestPointerLock = () => {};
    G.Audio.speak = function () {};
    G._missingKeys = {};
    const step = (n, dt) => { for (let i = 0; i < n; i++) real.call(g, dt || 1 / 60); };
    const settle = () => { g.update = () => {}; G.Modal.reset(); g.paused = false; g.state = "GAMEPLAY"; G.Input.clearHeldInputs(); step(2); };
    const key = (code) => G.onKeyDown({ code, key: code, repeat: false, preventDefault() {}, stopPropagation() {} });
    const mode = (m) => { I.padActive = false; I.mode = m; G.UI.applyControlMode(); };
    const setLang = (l) => (G.lang === l ? Promise.resolve() : new Promise((r) => G.setUILang(l, { done: r })));
    const toMenus = () => { if (g.state !== "MENU") g.quitToMainMenu(); G.Modal.reset(); if (G.Dialog.isOpen()) G.Dialog.close(); G.UI.menuOrigin = "lobby"; G.UI.goToMainMenu(); };
    const asOld = () => { G.save.tutorialDone = true; };
    const asNew = () => { G.save.learn.srs = {}; G.save.levelHighScores = {}; G.save.tutorialDone = false; if (G.save.meta) G.save.meta.playSec = 0; if (G.save.training) G.save.training.done = false; };
    const unread = (id) => { delete G.save.tutorialSeen["news_" + id]; };
    const read = (id) => !!G.save.tutorialSeen["news_" + id];
    const dlgTitle = () => ($("dialog-title") ? $("dialog-title").textContent : "");
    const newsItems = () => Array.from(document.querySelectorAll("#dialog-body .news-item"));
    const small = (root) => Array.from(root.querySelectorAll("button, select")).filter((b) => b.getClientRects().length && !b.disabled && !b.closest(".hidden"))
      .map((b) => ({ b, h: b.offsetHeight })).filter((x) => x.h < 44).map((x) => (x.b.id || x.b.className.split(" ")[0] || "?") + ":" + x.h);
    const padIn = (root) => {
      const sc = P.scope(), items = P.focusables(sc);
      if (!items.length) return { scope: sc && sc.id, n: 0, moved: false };
      P.setFocus(items[0]);
      const a = P.focused;
      P.step("down", items); if (P.focused === a) P.step("right", items);
      return { inside: !!sc && sc === root, n: items.length, moved: P.focused !== a };
    };
    const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; };
    const LANGS = ["en", "th", "zh", "fr"];
    const story = (on) => { G.CONFIG.story.enabled = !!on; };
    const fromUrl = /[?&]story=1/.test(location.search);

    try {
      G.save.tutorialSeen = G.save.tutorialSeen || {};
      mode("desktop");
      // ================= A: Story Mode on for everyone (the user, 2026-11-29, after the round) -- and the flag off =================
      {
        ok("A Story Mode is on in the config (opened for everyone)", enabled0 === true, String(enabled0));
        story(true);
        toMenus();
        ok("A ...the Story tab, first", G.Lobby.TABS.join() === "story,campaign,training", G.Lobby.TABS.join());
        ok("A ...Story Mode's notes are the ones due", WN.story() && WN.key() === "news_story1", WN.key());
        G.UI.showScreen("screen-howtoplay");
        ok("A ...How to Play with its Story Mode part, scrolled to by helpAt", !$("howto-story").classList.contains("hidden") && G.UI.helpAt("story"));
        story(false);
        toMenus();
        ok("A the flag off: no Story tab (unless the page was opened with ?story=1)", fromUrl || G.Lobby.TABS.indexOf("story") < 0, G.Lobby.TABS.join());
        ok("A ...the update's notes are the ones due, not Story Mode's", fromUrl || (!WN.story() && WN.key() === "news_" + CW.id), WN.key());
        G.UI.showScreen("screen-howtoplay");
        ok("A ...How to Play without its Story Mode part, nothing to scroll to", fromUrl || ($("howto-story").classList.contains("hidden") && !G.UI.helpAt("story")));
        story(true);
        G.UI.goToMainMenu();
        await yield0();
      }
      // ================= B: Story Mode's "What's new" =================
      {
        const SN = CW.story;
        ok("B the notes in the config: an id of their own, six lines with an icon each, a title and intro", SN && SN.id === "story1" && SN.id !== CW.id && SN.items.length === 6 && SN.items.every((it) => it.key && it.icon) && SN.title && SN.intro, SN && SN.items.length);
        const keysOf = ["news.storyTitle", "news.storyIntro"].concat(SN.items.reduce((a, it) => a.concat(["news." + it.key + ".t", "news." + it.key + ".d"]), []));
        const missing = [];
        for (const l of LANGS) { await setLang(l); keysOf.forEach((k) => { if (!(G.STRINGS[l] || {})[k]) missing.push(l + ":" + k); }); }
        await setLang("en");
        ok("B ...their strings in all four languages", !missing.length, missing.slice(0, 6).join(" "));
        story(true);
        ok("B Story Mode on: its notes are the ones due (their own key), both keys known", WN.story() && WN.key() === "news_story1" && WN.keys().includes("news_story1") && WN.keys().includes("news_" + CW.id), WN.keys().join());
        // by itself on the Main Menu, for an old player
        asOld(); G.save.tutorialSeen["news_" + CW.id] = true; unread("story1");
        G.CONFIG.expansion.whatsNew = true;
        toMenus();
        G.MainMenu.show();
        await wait((CW.delay || 600) + 500);
        const up = G.Dialog.isOpen() && dlgTitle() === T("news.storyTitle");
        ok("B an old player, the Main Menu up: Story Mode's notes come by themselves", up, dlgTitle());
        const its = newsItems();
        ok("B ...its six lines, each with its icon and words (no key showing)", its.length === 6 && its.every((li) => li.querySelector(".news-icon").textContent && li.querySelector("b").textContent && !/news\./.test(li.textContent)), its.length);
        ok("B ...its own intro", ($("dialog-body").querySelector(".news-intro") || {}).textContent === T("news.storyIntro"));
        ok("B ...LEXA Assist's key named as bound (H)", /\bH\b/.test((document.querySelector('#dialog-body [data-news="storyAssist"] .news-txt > span') || {}).textContent || ""));
        ok("B ...the window on the screen", onScreen($("dialog-box")));
        key("Enter");
        ok("B Enter: closed, Story Mode's notes read -- the update's left as they were", !G.Dialog.isOpen() && read("story1") && read(CW.id));
        G.MainMenu.show(); await wait((CW.delay || 600) + 400);
        ok("B ...once: the Main Menu again, no window", !G.Dialog.isOpen());
        toMenus();
        // the update's notes unread too: Story Mode's come instead (one window), the update's stay unread
        unread(CW.id); unread("story1");
        WN.maybeShow();
        ok("B both unread: one window, Story Mode's", G.Dialog.isOpen() && dlgTitle() === T("news.storyTitle"));
        key("Escape");
        ok("B ...the update's still unread (they show if Story Mode is turned off again)", read("story1") && !read(CW.id));
        story(false);
        ok("B ...Story Mode off: the update's notes due again", fromUrl || (WN.due() && WN.key() === "news_" + CW.id));
        G.save.tutorialSeen["news_" + CW.id] = true;
        story(true);
        // the key as this player has it
        const kb = G.save.settings.keybinds, as0 = kb.assist;
        kb.assist = "KeyJ"; unread("story1"); WN.maybeShow();
        ok("B LEXA Assist rebound to J: the line says J", /\bJ\b/.test((document.querySelector('#dialog-body [data-news="storyAssist"] .news-txt > span') || {}).textContent || ""));
        G.Dialog.close(); kb.assist = as0;
        // How to Play: at its Story Mode part
        unread("story1"); WN.maybeShow();
        G.Dialog.choose(0);
        await wait(60);
        const hs = $("howto-story"), sc = $("screen-howtoplay");
        const top = hs.getBoundingClientRect().top - sc.getBoundingClientRect().top;
        ok("B How to Play: the help page, its Story Mode part shown and scrolled to, read", G.UI._currentScreen === "screen-howtoplay" && !hs.classList.contains("hidden") && sc.scrollTop > 0 && top >= -2 && top < 120 && read("story1"), "scrollTop " + sc.scrollTop + " top " + Math.round(top));
        $("btn-howtoplay-back").click();
        toMenus();
        // touch, the controller
        mode("touch"); unread("story1"); WN.maybeShow();
        ok("B touch: its buttons a finger's size (44 px)", !small($("dialog-box")).length, small($("dialog-box")).join());
        G.Dialog.close(); mode("desktop");
        unread("story1"); WN.maybeShow();
        const pd = padIn($("dialog-box"));
        ok("B the controller: in the window, its two buttons, the D-pad moves", pd.inside && pd.n === 2 && pd.moved, JSON.stringify(pd));
        P.back(P.scope());
        ok("B ...B: closed and read", !G.Dialog.isOpen() && read("story1"));
        // never for a player new to the game; never with Story Mode off; never in a run
        unread("story1"); const save0 = JSON.stringify(G.save); asNew();
        ok("B a player new to the game: no window, read for them", !WN.maybeShow() && !G.Dialog.isOpen() && read("story1"));
        G.save = JSON.parse(save0); G.save.tutorialSeen = G.save.tutorialSeen || {}; asOld();
        unread("story1"); story(false);
        const offShown = WN.maybeShow();
        ok("B Story Mode off: Story Mode's notes never come (still unread)", fromUrl || (!offShown || dlgTitle() !== T("news.storyTitle")) && !read("story1"));
        if (G.Dialog.isOpen()) G.Dialog.close();
        story(true);
        // each language: the window's words there, none missing, on the screen
        const langBad = [];
        for (const l of ["th", "zh", "fr"]) {
          await setLang(l); G._missingKeys = {};
          unread("story1"); WN.maybeShow();
          const body = ($("dialog-body") || {}).textContent || "";
          if (!G.Dialog.isOpen() || dlgTitle() !== T("news.storyTitle") || /news\./.test(body) || Object.keys(G._missingKeys).length || !onScreen($("dialog-box"))) langBad.push(l + ":" + dlgTitle() + ":" + Object.keys(G._missingKeys).join(","));
          if (l !== "th" && THAI.test(body)) langBad.push(l + ": Thai left over");
          G.Dialog.close();
        }
        await setLang("en");
        ok("B ...in Thai, Chinese and French: its own words, nothing missing, on the screen", !langBad.length, langBad.join(" | "));
        G.save.tutorialSeen["news_story1"] = true;
        await yield0();
      }
      // ================= C: How to Play's Story Mode part =================
      {
        story(true);
        G.UI.showScreen("screen-howtoplay");
        const hs = $("howto-story");
        ok("C Story Mode on: its part shown, three headings", !hs.classList.contains("hidden") && hs.querySelectorAll("h3").length === 3, hs.querySelectorAll("h3").length);
        ok("C ...it names the keys: T, L, E, Space, H", ["T", "L", "E", "Space", "H"].every((k) => Array.from(hs.querySelectorAll("b")).some((b) => b.textContent === k)));
        const tags = (l) => ((G.STRINGS[l] || {})["howto.body4"] || "").match(/<\/?[a-z0-9]+/g) || [];
        const tagBad = [];
        for (const l of ["th", "zh", "fr"]) { await setLang(l); if (tags(l).join() !== tags("en").join()) tagBad.push(l + " " + tags(l).length + "/" + tags("en").length); }
        await setLang("en");
        ok("C ...the same tags in every language (check-strings)", tags("en").length > 20 && !tagBad.length, tagBad.join(" | "));
        await setLang("fr"); G.UI.showScreen("screen-howtoplay");
        ok("C ...in French: its own text, no Thai, scrolled to by helpAt", !THAI.test(hs.textContent) && /Histoire/.test(hs.textContent) && G.UI.helpAt("story"));
        await setLang("en");
        story(false); G.UI.showScreen("screen-howtoplay");
        ok("C Story Mode off: the part hidden again", fromUrl || hs.classList.contains("hidden"));
        G.UI.goToMainMenu();
        await yield0();
      }
      // ================= D: a scene's props compacted =================
      {
        story(true);
        const VP = G.VoxelProps;
        const shape = (o) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };
        const meshes = (o) => { let n = 0; o.traverse((c) => { if (c.isMesh) n++; }); return n; };
        const verts = (o) => { let n = 0; o.traverse((c) => { if (c.isMesh) n += c.geometry.attributes.position.count; }); return n; };
        const a = VP.build("papers"), b = VP.build("papers");
        const ba = shape(a), va = verts(a), na = meshes(a);
        VP.compact(b);
        const bb = shape(b);
        ok("D papers: four sheets in one mesh, the same shape and vertices", na === 4 && meshes(b) === 1 && verts(b) === va && ba.min.distanceTo(bb.min) < 1e-5 && ba.max.distanceTo(bb.max) < 1e-5, na + " -> " + meshes(b));
        const bag = VP.compact(VP.build("schoolBag"));
        ok("D a school bag: one mesh (its colours are tiles of one material)", meshes(bag) === 1, meshes(bag));
        const fan = VP.build("fan"), nf = meshes(fan);
        VP.compact(fan);
        ok("D a fan (its blades move): left as it was", meshes(fan) === nf, nf);
        const sign = VP.compact(VP.build("wallSign", { keys: ["story.sign.library"] }));
        ok("D a sign: its frame and its printed face kept apart (two materials)", meshes(sign) === 2, meshes(sign));
        // in a scene: 1-1's props
        G.save.settings.graphicsQuality = "low"; g.applyGraphicsQuality();
        g.update = real; S.start("ch1", { scene: 1, beat: 0, skip: true }); settle();
        const CAST = G.StoryCast, ids = ["pp1", "pp2", "pp3", "bag1", "bag2", "box", "lockers"].filter((id) => CAST.propOf(id));
        const per = ids.map((id) => { const p = CAST.propOf(id).g, mats = new Set(); p.traverse((c) => { if (c.isMesh) mats.add(c.material.uuid); }); return { id, m: meshes(p), mats: mats.size }; });
        ok("D 1-1's props: one mesh a material each", ids.length >= 5 && per.every((x) => x.m === x.mats), JSON.stringify(per));
        // the corridor by 305 with three zombies: draw calls compacted against as built (one build)
        const look = (x, y, z) => { const e = g.yawObject.position, dx = x - e.x, dz = z - e.z, dy = y - e.y; g.yawObject.rotation.y = Math.atan2(-dx, -dz); g.pitchObject.rotation.x = Math.atan2(dy, Math.hypot(dx, dz)); g.yawObject.updateMatrixWorld(true); };
        const rc = () => { step(3); g.renderFrame(); return g.renderer.info.render.calls; };
        G.StoryScenes.spawn(g, S.run, { id: "t50", at: [{ x: -2, y: 8, z: -1 }, { x: 0, y: 8, z: 1 }, { x: 2, y: 8, z: 0 }], count: 3, kinds: ["normal"], exact: true });
        g.zombies.forEach((q) => { if (q.alive) q._hold = 1e9; });
        g.teleportPlayer(new THREE.Vector3(-8, 8, 0)); step(2); look(-2, 9.2, -1.2);
        const on = rc();
        // (the same props as built: placed again with the setting off)
        const V = G.CONFIG.story.voxel;
        V.compactProps = false;
        const run = S.run, sc0 = run.scene;
        CAST.enter(g, run, sc0);
        step(2); look(-2, 9.2, -1.2);
        const off = rc();
        const offMeshes = CAST.propOf("pp1") ? meshes(CAST.propOf("pp1").g) : 0;
        V.compactProps = true;
        // (and back: the dispose of a compacted prop's own geometry)
        CAST.enter(g, run, sc0); step(2);
        const pp = CAST.propOf("pp1"), mg = pp && pp.g.children.find((c) => c.userData && c.userData.compacted);
        let disposed = false;
        if (mg) { const d0 = mg.geometry.dispose; mg.geometry.dispose = function () { disposed = true; return d0.apply(this, arguments); }; }
        CAST.unprop(g, "pp1");
        numbers.corridor3 = { compacted: on, asBuilt: off };
        ok("D the corridor by 305, three zombies (Low): fewer draw calls compacted, under 150", on < off && on < 150, on + " vs " + off);
        ok("D the setting off: built as before (a box a mesh)", offMeshes === 4, offMeshes);
        ok("D a compacted prop taken away: its own geometry disposed of", !!mg && disposed);
        g.update = real; g.quitToMainMenu(); toMenus();
        await yield0();
      }
      // ================= E: every line of Story Mode on screen =================
      {
        await load("/tools/story-text-audit.js");
        story(true);
        G.save.settings.graphicsQuality = "low"; g.applyGraphicsQuality();
        g.update = real; S.start("ch1", { scene: 3, beat: 0, skip: true }); settle();
        const A = G.StoryTextAudit;
        const k = A.keys("ch1");
        ok("E the chapter's text found in its data: lines, system lines, objectives, hints", k.lines.size > 70 && k.sys.size > 15 && k.obj.size > 20 && k.hints.size >= 25, k.lines.size + "/" + k.sys.size + "/" + k.obj.size + "/" + k.hints.size);
        const hard = (p) => p.why !== "tall";
        const rd = await A.run({ langs: LANGS });
        numbers.textDesktop = { viewport: rd.viewport, stats: rd.stats, tall: rd.problems.filter((p) => p.why === "tall").length };
        const badD = rd.problems.filter(hard);
        ok("E desktop, en/th/zh/fr: every line on the screen, none cut, every subtitle there, no string missing", !badD.length, badD.slice(0, 5).map((p) => p.lang + " " + p.kind + " " + p.key + " " + p.why + (p.r ? " " + p.r : "")).join(" | "));
        mode("touch");
        const rt = await A.run({ langs: LANGS });
        numbers.textTouch = { viewport: rt.viewport, stats: rt.stats, tall: rt.problems.filter((p) => p.why === "tall").length };
        const badT = rt.problems.filter(hard);
        ok("E touch, en/th/zh/fr: the same", !badT.length, badT.slice(0, 5).map((p) => p.lang + " " + p.kind + " " + p.key + " " + p.why + (p.r ? " " + p.r : "")).join(" | "));
        mode("desktop");
        ok("E ...the subtitles' longest box under 42% of the screen's height (desktop and touch)", ["th", "zh", "fr"].every((l) => rd.stats[l].dlgMax <= 0.42 && rt.stats[l].dlgMax <= 0.42), LANGS.map((l) => l + " " + rd.stats[l].dlgMax + "/" + rt.stats[l].dlgMax).join(" "));
        g.update = real; g.quitToMainMenu(); toMenus();
        await yield0();
      }
      // ================= F: Story Mode's screens through the UI audit =================
      {
        await load("/tools/ui-text-audit.js");
        const fbad = [];
        for (const l of ["en", "th"]) {
          const r = await G.UIAudit.run({ lang: l, only: "story:" });
          numbers["ui_" + l] = { screens: r.screens, problems: r.problems.length };
          if (r.screens < 12) fbad.push(l + ": " + r.screens + " screens");
          r.problems.forEach((p) => fbad.push(l + " " + p.screen + ": " + (p.kind || "") + " " + (p.error || p.text || "") + (p.where ? " @" + p.where : "")));
          if (r.missingKeys.length) fbad.push(l + " missing " + r.missingKeys.slice(0, 4).join(","));
        }
        ok("F Story Mode's screens (en, th): no Thai left over, nothing overflowing, no errors, no missing string", !fbad.length, fbad.slice(0, 6).join(" | "));
        toMenus();
        await yield0();
      }
      // ================= G: around it =================
      {
        story(enabled0);
        toMenus();
        g.update = real; g.startLevel(1); settle();
        ok("G the campaign after: no Story Mode button on screen, nothing of its HUD", (!$("story-assist") || $("story-assist").classList.contains("hidden")) && (!$("story-dlg") || $("story-dlg").classList.contains("hidden")));
        g.quitToMainMenu(); toMenus();
        ok("G no string missing", !Object.keys(G._missingKeys || {}).length, Object.keys(G._missingKeys || {}).slice(0, 5).join());
      }
    } catch (e) {
      ok("no exception", false, String(e && e.stack || e));
    } finally {
      G.CONFIG.story.enabled = enabled0;
      G.CONFIG.story.voxel.compactProps = true;
      G.Input.mode = mode0; try { G.UI.applyControlMode(); } catch (e) { /* */ }
      G.Audio.speak = speak0;
      g.update = real;
      G.Input.requestPointerLock = lock0;
      if (G.Dialog.isOpen()) G.Dialog.close();
      G.Modal.reset();
      try { if (g.state !== "MENU") g.quitToMainMenu(); } catch (e) { /* (already out) */ }
      if (G.lang !== lang0) await setLang(lang0);
      G.save = JSON.parse(backup);
      G.persist(true);
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
    }
    ok("no errors in the page", !errs.length, errs.slice(0, 3).join(" | "));
    const fail = results.filter((r) => !r.pass);
    return { total: results.length, pass: results.length - fail.length, fail, results, numbers };
  }
  return { run };
})();

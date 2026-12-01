// Dev-only (not shipped). Runs the test suites window.__suites (numbers) in
// order in the game's page (tools/dev/run-suites.ps1); results in window._all.
// (expansion, round 7: the Training Yard's first-time offer and the situation tips are kept
// from popping up in the other suites -- round 36 sets them as it needs them)
if (G.save) { G.save.training = Object.assign({}, G.save.training, { offered: true }); G.save.settings.tips = false; }
// (expansion, round 9: and the "What's new" window read -- the profile is an old player's, so the
// Main Menu would open it; closed if it is up already. Round 38 shows it as it needs.)
// (story round 12: every set of notes -- Story Mode's come up whenever a suite turns Story Mode on)
if (G.save && G.WhatsNew) { const seen = {}; (G.WhatsNew.keys ? G.WhatsNew.keys() : [G.WhatsNew.key()]).forEach((k) => { seen[k] = true; }); G.save.tutorialSeen = Object.assign({}, G.save.tutorialSeen, seen); G.persist(true); if (G.Dialog && G.Dialog.isOpen()) G.Dialog.close(); }
// (2026-11-30 bugfix: this browser draws on the CPU, a few frames a second -- the slow-game offer, js/perfoffer.js,
// is kept from popping up over the suites; tools/round51-test.js tries it as it needs)
if (G.CONFIG.perfOffer) G.CONFIG.perfOffer.sec = 1e9;
if (G.MainMenu && G.MainMenu.visible()) G.MainMenu.toLobby();
await new Promise((r) => setTimeout(r, 900));
if (G.Modal.isOpen && G.Modal.isOpen("brightness")) G.BrightnessCal.ok();
G.Input.requestPointerLock = () => {};
if (G.save) G.save.settings.spellReload = false;
// (and Auto Reload on: suite 26 turns it off, and a restore not yet written when the browser was
// closed left it off -- suite 21's empty-magazine reload then never came, 2026-11-14)
if (G.save) G.save.settings.autoReload = true;
// (a suite that died mid-way can leave the profile in another language or on touch controls)
if (G.save) G.save.settings.controlMode = "auto";
// (2026-11-30 bugfix: an end-to-end or monkey run cut off mid-way -- killed while a native dialog held the page --
// leaves any setting where a random tap put it: Story Mode's difficulty (suite 47 met two zombies for three), the
// HUD's sizes, the game's speed, the volumes, the keys. Every setting back to the game's default but the ones the
// lines around this set, and the brightness screen's "shown" flag, so it does not open again)
if (G.save) { const d = G.defaultSave().settings, keep = ["controlMode", "graphicsQuality", "uiLang", "wordLang", "meaningLang", "fontSize", "autoReload", "spellReload", "tips", "brightnessSet"]; Object.keys(d).forEach((k) => { if (!keep.includes(k)) G.save.settings[k] = JSON.parse(JSON.stringify(d[k])); }); }
// (a run cut off in a suite that tries the higher tiers leaves the profile there: too slow for this browser)
if (G.save && G.save.settings.graphicsQuality !== "low") { G.save.settings.graphicsQuality = "low"; G.Game.applyGraphicsQuality(); }
// (learning progress piled up by earlier runs turns campaign runs into spelling runs: start from none)
// (2026-11-30 bugfix: and Story Mode's progress -- a story suite that finishes chapter 1 leaves it "done" in the profile,
// and its reward, the Exam Day skin, then unlocks in suite 34's "nothing learnt: only what is free". The story suites
// set the chapter up as they need it.)
if (G.save) { const d0 = G.defaultSave(); ["learn", "learnSeen", "wordStats", "checkpoints", "customWords", "attach", "story"].forEach((k) => { G.save[k] = JSON.parse(JSON.stringify(d0[k])); }); if (G.Attach) G.Attach.apply(); G.save.settings.fontSize = "medium"; G.save = G.normalizeSave(G.save); G.persist(); }
// (and the words in English with Thai meanings: a run left Chinese words with Thai meanings in the profile, 2026-11, and suite 16 read the Loading screen's words as English)
if (G.save && (G.save.settings.wordLang !== "en" || G.save.settings.meaningLang !== "th")) { G.save.settings.wordLang = "en"; G.save.settings.meaningLang = "th"; G.persist(true); }
if (G.lang !== "en") await new Promise((r) => G.setUILang("en", { done: r }));
window._all = { running: true, res: {}, cur: null };
(async () => {
  for (const n of window.__suites || [18]) {
    window._all.cur = n;
    // (a suite that left the game's update stubbed does not break the next one)
    if (G.Game._update0) G.Game.update = G.Game._update0;
    try {
      await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/tools/round" + n + "-test.js?v=" + Date.now(); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      const r = await G["Round" + n + "Test"].run();
      const pass = Array.isArray(r.pass) ? r.pass.length : r.pass;
      const fails = Array.isArray(r.fail) ? r.fail : (r.results || []).filter((c) => c.pass === false).map((c) => c.name + " :: " + c.info);
      window._all.res[n] = { pass, total: r.total, fails };
    } catch (e) { window._all.res[n] = { err: String(e && e.stack || e) }; }
  }
  window._all.running = false;
})();
return "started";

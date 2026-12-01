// Dev-only (2026-11-30 bugfix, phases C1/C3). Checks run inside the game's page (no Node on this machine by the
// owner's rule, so no `node --check` or ESLint; the browser's own parser does the syntax part):
//   G.PageAudit.syntax(files)   every file parsed (new Function on its text -- nothing run): a syntax error in a file
//                               loaded only later (a language, a lab) would not show until then
//   G.PageAudit.config()        G.CONFIG walked: no NaN / Infinity, nothing negative where a negative means nothing
//                               (times, counts, sizes, speeds, damage, health, prices); the weapons' and zombies'
//                               tables: damage, fire rate, magazine, reload, health, speed within reason
//   G.PageAudit.leaks(opts)     listeners left behind and the 3D memory: the Main Menu -> lobby -> back, Settings
//                               and How to Play opened and shut (n times each); a level started and left (levels
//                               times) -- window/document/connected-element listeners added minus removed, and
//                               renderer.info.memory's geometries and textures after each level
// Load:  fetch("/tests/audit/page-audit.js") into a script tag, then await G.PageAudit.x(...)
window.G = window.G || {};
G.PageAudit = (function () {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function syntax(files) {
    const bad = [];
    for (const f of files) {
      let text = "";
      try { text = await (await fetch("/" + f + "?v=" + Date.now())).text(); } catch (e) { bad.push(f + ": not fetched: " + e); continue; }
      try { new Function(text); } catch (e) { bad.push(f + ": " + e.message); }      // eslint-disable-line no-new-func
    }
    return { files: files.length, bad };
  }

  // a key whose number may never be negative (by its name), and keys that may (offsets, positions, angles, levels in dB)
  const NONNEG = /(sec|secs|ms|time|delay|count|max|min|size|radius|range|dist|distance|speed|damage|dmg|hp|health|price|cost|ammo|mag|reload|rate|chance|prob|width|height|depth|budget|limit|cap|fps|volume|gain|duration|life|cooldown|cd)$/i;
  const SIGNED = /(^|[^a-z])(x|y|z|dx|dy|dz|yaw|pitch|roll|offset|off|bias|db|dbfs|tilt|lean|pan|detune|shift|angle|rot|rotation|kick|tone|tune|floor|lift|drop|sway|bob)$/i;
  function config() {
    const bad = [], seen = new Set();
    let numbers = 0;
    const walk = (o, path, depth) => {
      if (!o || typeof o !== "object" || seen.has(o) || depth > 8) return;
      seen.add(o);
      Object.keys(o).forEach((k) => {
        const v = o[k], p = path + "." + k;
        if (typeof v === "number") {
          numbers++;
          if (Number.isNaN(v)) bad.push(p + " is NaN");
          else if (!Number.isFinite(v) && !/max|limit|cap|sec$/i.test(k)) bad.push(p + " is " + v);
          else if (v < 0 && NONNEG.test(k) && !SIGNED.test(k) && !/EQ$/i.test(path)) bad.push(p + " = " + v + " (negative)");
        } else if (v && typeof v === "object" && !(v instanceof Element) && !(v.isObject3D)) walk(v, p, depth + 1);
      });
    };
    walk(G.CONFIG, "CONFIG", 0);
    // the weapons and zombies as the game reads them (fireRate: ms between shots, reloadTime: ms)
    const W = G.WEAPON_DEFS || {}, wbad = [];
    Object.keys(W).forEach((id) => {
      const d = W[id];
      if (!d || typeof d !== "object") return;
      const n = (x) => typeof x === "number" && Number.isFinite(x);
      if (d.damage != null && !(n(d.damage) && d.damage > 0 && d.damage < 5000)) wbad.push(id + " damage " + d.damage);
      if (d.fireRate != null && !(n(d.fireRate) && d.fireRate >= 30 && d.fireRate <= 3000)) wbad.push(id + " fireRate " + d.fireRate);
      if (d.magSize != null && !(n(d.magSize) && d.magSize >= 1 && d.magSize <= 500)) wbad.push(id + " magSize " + d.magSize);
      if (d.reloadTime != null && !(n(d.reloadTime) && d.reloadTime >= 200 && d.reloadTime <= 6000)) wbad.push(id + " reloadTime " + d.reloadTime);
      if (d.price != null && !(n(d.price) && d.price >= 0)) wbad.push(id + " price " + d.price);
    });
    const ZT = G.ZOMBIE_TYPES || G.ZOMBIE_DEFS || (G.CONFIG && G.CONFIG.zombieTypes) || {}, zbad = [];
    Object.keys(ZT).forEach((id) => {
      const d = ZT[id];
      if (!d || typeof d !== "object") return;
      ["hp", "health", "speed", "damage"].forEach((k) => { if (d[k] != null && !(typeof d[k] === "number" && Number.isFinite(d[k]) && d[k] >= 0)) zbad.push(id + " " + k + " " + d[k]); });
    });
    return { numbers, bad, weapons: Object.keys(W).length, wbad, zombies: Object.keys(ZT).length, zbad };
  }

  // ---------------- listeners and memory ----------------
  let hooked = null;
  function hook() {
    if (hooked) return hooked;
    const live = new Map();          // target -> Map(type -> count)
    const add0 = EventTarget.prototype.addEventListener, rem0 = EventTarget.prototype.removeEventListener;
    const keyOf = (fn, opts) => fn;   // (counting per listener function: the same one twice is one listener)
    EventTarget.prototype.addEventListener = function (type, fn, opts) {
      if (fn) { let m = live.get(this); if (!m) { m = new Map(); live.set(this, m); } const s = m.get(type) || new Set(); s.add(keyOf(fn, opts)); m.set(type, s); }
      return add0.call(this, type, fn, opts);
    };
    EventTarget.prototype.removeEventListener = function (type, fn, opts) {
      const m = live.get(this); if (m && m.get(type)) m.get(type).delete(fn);
      return rem0.call(this, type, fn, opts);
    };
    const count = () => {
      const out = { window: 0, document: 0, elements: 0, other: 0, byType: {} };
      live.forEach((m, t) => {
        let n = 0; m.forEach((s, type) => { n += s.size; if (s.size) out.byType[type] = (out.byType[type] || 0) + s.size; });
        if (t === window) out.window += n; else if (t === document) out.document += n;
        else if (t instanceof Element) { if (t.isConnected) out.elements += n; } else out.other += n;
      });
      return out;
    };
    hooked = { count, unhook() { EventTarget.prototype.addEventListener = add0; EventTarget.prototype.removeEventListener = rem0; hooked = null; } };
    return hooked;
  }
  async function leaks(opts) {
    const o = Object.assign({ n: 20, levels: 5, level: 1 }, opts || {});
    const g = G.Game, UI = G.UI, H = hook(), mem = () => { const m = g.renderer.info.memory; return { geometries: m.geometries, textures: m.textures, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }; };
    const out = { menus: [], levels: [] };
    const toMenu = () => { if (G.Dialog.isOpen()) G.Dialog.close(); if (g.state !== "MENU") g.quitToMainMenu(); G.Modal.reset(); UI.menuOrigin = "home"; UI.goToMainMenu(); };
    G.Input.requestPointerLock = () => {};
    toMenu(); await wait(400);
    out.menus.push(Object.assign({ at: "start" }, H.count()));
    for (let i = 0; i < o.n; i++) {
      G.MainMenu.toLobby(); await wait(200);
      if (G.Modal.isOpen && G.Modal.isOpen("brightness")) G.BrightnessCal.ok();
      UI.menuOrigin = "home"; UI.goToMainMenu(); await wait(200);
      UI.renderSettings(); UI.showScreen("screen-settings"); await wait(60);
      UI.goToMainMenu(); await wait(60);
      UI.showScreen("screen-howtoplay"); await wait(60);
      UI.goToMainMenu(); await wait(60);
      if (i === 1 || i === o.n - 1) out.menus.push(Object.assign({ at: "cycle " + (i + 1) }, H.count()));
    }
    for (let i = 0; i < o.levels; i++) {
      g.startLevel(o.level); await wait(300);
      for (let k = 0; k < 30; k++) g._update0.call(g, 1 / 30);
      g.renderer.render(g.scene, g.camera);
      toMenu(); await wait(400);
      out.levels.push(Object.assign({ at: "level " + (i + 1) }, mem(), H.count()));
    }
    return out;
  }
  // the same level entered n times, measured inside it after each entry (a frame drawn): the counts should not grow --
  // measured at the Main Menu they swing with its own 3D scene, built and dropped as it is shown and hidden
  // kind: "campaign" (level 1) | "story" (Chapter 1 from its start). Started with .then, the rows kept on window._inLevel.
  function inLevel(n, kind) {
    const g = G.Game;
    window._inLevel = { rows: [], done: false };
    G.Input.requestPointerLock = () => {};
    (async () => {
      for (let k = 1; k <= (n || 6); k++) {
        if (G.Dialog.isOpen()) G.Dialog.close();
        g.update = g._update0;
        if (g.state !== "MENU") g.quitToMainMenu();
        G.Modal.reset();
        const t0 = performance.now();
        if (kind === "story") { G.save.story = { ch: {} }; G.Story.start("ch1", null); } else g.startLevel(1);
        g.update = () => {};
        for (let i = 0; i < 20; i++) g._update0.call(g, 1 / 30);
        g.renderer.render(g.scene, g.camera);
        const m = g.renderer.info.memory;
        window._inLevel.rows.push([k, m.geometries, m.textures, Math.round(performance.now() - t0)]);
        await wait(50);
      }
      g.update = g._update0;
      if (g.state !== "MENU") g.quitToMainMenu();
      window._inLevel.done = true;
    })().catch((e) => { window._inLevel.err = String(e && e.stack || e); window._inLevel.done = true; });
    return "started";
  }
  return { syntax, config, leaks, hook, inLevel };
})();

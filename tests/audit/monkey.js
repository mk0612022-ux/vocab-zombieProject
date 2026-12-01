// Dev-only (2026-11-30 bugfix, phase C4). A monkey test with a soft-lock detector, run inside the game's page.
// The bug of the report was a screen with nothing to press; this looks for one anywhere: random taps on what can be
// seen and reached, random keys, from a given screen, for a given time, with a fixed seed -- and every 2 s (of the
// page's clock) a check that the player still has something to do: a control on screen that a tap at its middle
// reaches, or the game taking input (a level running, not paused, no window: the keys, the mouse, the touch controls).
// Nothing to do for 10 s = a soft-lock: what was on screen is kept (the game's state, Story Mode's place, what a tap at
// the middle hits), then Escape and, if that does not help, back to the Main Menu, and the run goes on.
//   const r = await G.Monkey.run({ start: "menu" | "settings" | "wave" | "story" | "pause" | "modals", sec: 120,
//                                  seed: 1, touch: false })
//   r -> { actions, taps, keys, errors[], softlocks[], screens{}, windows{} }
// Never pressed: what leaves the page or takes data out of it (reload, update, file pickers, downloads, copy, share,
// links), what wipes or swaps data (any .btn-danger -- delete, reset --, the Data page's reset, restoring a backup: it ends in a restart), full screen.
// (The game is stepped by hand -- G.Game.update stubbed, its real update called a few times each action -- as the suites do.)
window.G = window.G || {};
G.Monkey = (function () {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const DENY_ID = /reload|restore|restart|update|upd-|install|share|copy|download|export|import|file|rp-save|report-save|privacy-link|fullscreen|data-reset|reset-all|wipe|erase|btn-data-|cloud|account|signin|login|bcal-reset/i;
  const DENY_SEL = ".btn-danger, a[href], input[type=file], .gn-reload, [data-danger], [download], #debug-overlay, #debug-stress, #debug-error";   // (?debug=1's overlay: its "test error" button throws on purpose, its stress test loads the machine)
  const CLICKABLE = "button, [role=button], .btn, .tab-btn, .lcard, .set-cat, .quiz-choice, .shop-item, .sp-tile, .hex, input[type=checkbox], input[type=range], select, .dialog-btns button, #story-toast, #story-wd";
  const KEYS = ["Escape", "Enter", "Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Digit1", "Digit2", "Digit3", "Digit4", "KeyW", "KeyA", "KeyS", "KeyD", "KeyT", "KeyR", "KeyE", "KeyF", "KeyQ", "KeyH", "KeyN", "KeyJ", "KeyI", "KeyB", "KeyM", "ShiftLeft"];

  function shown(el) {
    if (!el || !el.getClientRects().length || el.closest(".hidden")) return false;
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.pointerEvents !== "none" && parseFloat(s.opacity) > 0.05;
  }
  function reach(el) {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
    const hit = document.elementFromPoint(x, y);
    return hit && (hit === el || el.contains(hit)) ? { x, y } : null;
  }
  function denied(el) {
    if (el.matches(DENY_SEL) || el.closest(DENY_SEL)) return true;
    if (el.disabled) return true;
    const id = (el.id || "") + " " + (typeof el.className === "string" ? el.className : "");
    return DENY_ID.test(id);
  }
  function targets() {
    return Array.from(document.querySelectorAll(CLICKABLE)).filter((el) => shown(el) && !denied(el)).map((el) => ({ el, at: reach(el) })).filter((t) => t.at);
  }
  // the game taking input with nothing on screen to press: a level running, not paused, no window, no cinematic
  function playing() {
    const g = G.Game;
    if (!g || g.state !== "GAMEPLAY" || g.paused || (G.Modal && G.Modal.isOpen())) return false;
    if (G.Input.mode === "touch") { const tc = document.getElementById("touch-controls"); return !!tc && !tc.classList.contains("hidden"); }
    return true;
  }
  function where() {
    const g = G.Game, md = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return { state: g && g.state, mode: g && g.mode, paused: !!(g && g.paused), screen: G.UI && G.UI._currentScreen, windows: G.Modal ? G.Modal.stack.map((m) => m.id) : [],
      input: G.Input.mode, cutscene: !!(G.Cutscene && G.Cutscene.active), middle: md ? (md.id || md.tagName.toLowerCase() + "." + String(md.className).split(" ")[0]) : null,
      story: G.Story && G.Story.debugState ? G.Story.debugState() : null };
  }
  function tap(el, at, touch) {
    const o = { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, view: window };
    if (touch && window.Touch && window.TouchEvent) {
      try {
        const t = new Touch({ identifier: Date.now() % 1e6, target: el, clientX: at.x, clientY: at.y });
        el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] }));
        el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t] }));
      } catch (e) { /* no Touch constructor here: the pointer events below */ }
    }
    el.dispatchEvent(new PointerEvent("pointerdown", Object.assign({ pointerType: touch ? "touch" : "mouse", isPrimary: true }, o)));
    el.dispatchEvent(new PointerEvent("pointerup", Object.assign({ pointerType: touch ? "touch" : "mouse", isPrimary: true }, o)));
    if (el.tagName === "INPUT" && el.type === "range") { el.value = String(Math.random() * 100); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); return; }
    if (el.tagName === "SELECT") { const n = el.options.length; if (n) { el.selectedIndex = Math.floor(Math.random() * n); el.dispatchEvent(new Event("change", { bubbles: true })); } return; }
    el.click();
  }
  function key(code) {
    const k = code === "Space" ? " " : /^Key/.test(code) ? code.slice(3).toLowerCase() : /^Digit/.test(code) ? code.slice(5) : code;
    const t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document;
    t.dispatchEvent(new KeyboardEvent("keydown", { code, key: k, bubbles: true, cancelable: true }));
    t.dispatchEvent(new KeyboardEvent("keyup", { code, key: k, bubbles: true, cancelable: true }));
  }

  async function begin(start) {
    const g = G.Game;
    if (G.Dialog.isOpen()) G.Dialog.close();
    if (g.state !== "MENU") g.quitToMainMenu();
    G.Modal.reset(); G.UI.menuOrigin = "home"; G.UI.goToMainMenu();
    await wait(300);
    if (start === "settings") { G.UI._settingsReturn = null; G.UI.renderSettings(); G.UI.showScreen("screen-settings"); }
    else if (start === "wave" || start === "pause") { g.startLevel(1); await wait(300); if (start === "pause") g.pause("user"); }
    else if (start === "story") {
      G.save.story = { ch: {} };
      Object.keys(G.save.tutorialSeen || {}).forEach((k) => { if (/^story_/.test(k)) delete G.save.tutorialSeen[k]; });
      G.Story.start("ch1", null); await wait(300);
    } else if (start === "modals") { G.BugReport.open(); }
    else if (start === "lobby") { G.MainMenu.toLobby(); await wait(900); }
    await wait(200);
  }

  async function run(opts) {
    const o = Object.assign({ start: "menu", sec: 120, seed: 1, touch: false, tick: 120, steps: 4 }, opts || {});
    const R = rng(o.seed), pick = (a) => a[Math.floor(R() * a.length)];
    const g = G.Game, out = { start: o.start, seed: o.seed, touch: o.touch, actions: 0, taps: 0, keys: 0, errors: [], softlocks: [], screens: {}, windows: {}, recovered: 0, pressed: {} };
    const backup = JSON.stringify(G.save), lock0 = G.Input.requestPointerLock, mode0 = G.save.settings.controlMode, reload0 = location.reload;
    const onErr = (e) => out.errors.push(String(e.message || (e.reason && (e.reason.stack || e.reason.message)) || e.reason || e).slice(0, 300));
    window.addEventListener("error", onErr); window.addEventListener("unhandledrejection", onErr);
    const diag0 = G.Diag.errors().length;
    // (a native confirm / alert / prompt stops the page until someone answers it -- the touch layout's Reset asks with one:
    // answered "no" here, and kept in the result)
    const nat0 = { confirm: window.confirm, alert: window.alert, prompt: window.prompt };
    out.nativeDialogs = [];
    window.confirm = (m) => { out.nativeDialogs.push("confirm: " + String(m).slice(0, 120)); return false; };
    window.alert = (m) => { out.nativeDialogs.push("alert: " + String(m).slice(0, 120)); };
    window.prompt = (m) => { out.nativeDialogs.push("prompt: " + String(m).slice(0, 120)); return null; };
    G.Input.requestPointerLock = () => {};
    G.save.settings.controlMode = o.touch ? "touch" : "desktop";
    G.Input.mode = o.touch ? "touch" : "desktop"; G.UI.applyControlMode();
    // (the game stepped by hand all through, as the suites do: on this machine's software WebGL a page left to run Story
    // Mode's real loop stops answering -- the animation frames only draw)
    const upd = g._update0 || g.update;
    g.update = () => {};
    let idleSince = performance.now(), lastCheck = performance.now();
    const t0 = performance.now();
    try {
      await begin(o.start);
      while (performance.now() - t0 < o.sec * 1000) {
        // the game's clock: a few steps of 1/30 s each action
        for (let k = 0; k < o.steps; k++) { try { upd.call(g, 1 / 30); } catch (e) { onErr(e); break; } }
        G.Input.mode = o.touch ? "touch" : (G.Input.padActive ? G.Input.mode : "desktop");
        const ts = targets();
        const scr = G.UI._currentScreen || (g.state === "GAMEPLAY" ? "gameplay" + (g.mode ? ":" + g.mode : "") : g.state);
        out.screens[scr] = (out.screens[scr] || 0) + 1;
        if (G.Modal && G.Modal.top()) out.windows[G.Modal.top().id] = (out.windows[G.Modal.top().id] || 0) + 1;
        // something to do?
        const now = performance.now();
        if (now - lastCheck >= 2000) {
          lastCheck = now;
          if (ts.length || playing()) idleSince = now;
          else if (G.Cutscene && G.Cutscene.active && now - idleSince < 30000) { /* a cinematic, ending by itself */ }
          else if (now - idleSince >= 10000) {
            out.softlocks.push(Object.assign({ at: Math.round((now - t0) / 1000) }, where()));
            key("Escape"); await wait(300);
            if (!targets().length && !playing()) { if (G.Dialog.isOpen()) G.Dialog.close(); if (g.state !== "MENU") g.quitToMainMenu(); G.Modal.reset(); G.UI.goToMainMenu(); }
            out.recovered++;
            idleSince = performance.now();
          }
        }
        // an action: mostly taps; keys too with a keyboard (an iPad with its keyboard as well, less often)
        if (ts.length && R() < (o.touch ? 0.92 : 0.78)) {
          const t = pick(ts), name = t.el.id || (t.el.className && String(t.el.className).split(" ")[0]) || t.el.tagName.toLowerCase();
          out.pressed[name] = (out.pressed[name] || 0) + 1;
          try { tap(t.el, t.at, o.touch); } catch (e) { onErr(e); }
          out.taps++;
        } else {
          try { key(pick(KEYS)); } catch (e) { onErr(e); }
          out.keys++;
        }
        out.actions++;
        await wait(o.tick);
      }
    } catch (e) { onErr(e); }
    finally {
      window.confirm = nat0.confirm; window.alert = nat0.alert; window.prompt = nat0.prompt;
      window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onErr);
      out.diagErrors = G.Diag.errors().slice(diag0).map((e) => e.message + (e.count > 1 ? " x" + e.count : "") + (e.where ? " at " + e.where : "")).slice(0, 12);
      try { g.update = upd; if (G.Dialog.isOpen()) G.Dialog.close(); if (g.state !== "MENU") g.quitToMainMenu(); G.Modal.reset(); } catch (e) { out.errors.push("cleanup: " + e); }
      G.save = G.normalizeSave(JSON.parse(backup)); G.save.settings.controlMode = mode0; G.persist(true);
      if (G.lang !== (G.save.settings.uiLang || "en")) await new Promise((r) => G.setUILang(G.save.settings.uiLang || "en", { done: r }));
      G.Input.requestPointerLock = lock0;
      G.UI.menuOrigin = "home"; G.UI.goToMainMenu();
      out.sec = Math.round((performance.now() - t0) / 1000);
    }
    return out;
  }
  return { run, targets, where };
})();

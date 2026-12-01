// ===================================================================
// A test hook (2026-11-30 bugfix): only with ?debug=1 in the page's address --
// without it this file does nothing at all and window.__vz does not exist.
//
//   window.__vz.state()          what the game is doing now: its state, the pause and why, the input
//                                mode, the screen and window in front, Story Mode's chapter/scene/beat and
//                                what that beat waits for, the black screen, the phone
//   window.__vz.timeScale(n)     game time n times as fast (0.1-20; in steps of at most 0.1 s)
//   window.__vz.skipBeat()       Story Mode: the beat now waiting is taken as met
//   window.__vz.forceInput(m)    "touch" | "mouse": the controls as if that was the last input
//   window.__vz.render(on)       false: the 3D view is not drawn (the game runs on) -- for flow tests
//                                on a machine whose browser has no GPU (every frame costs seconds there)
// ===================================================================
window.G = window.G || {};

G.DebugHook = (function () {
  const on = /[?&]debug=1(?:&|$)/.test(location.search || "");
  if (!on) return { on: false, scale: 1, noRender: false };
  let scale = 1, noRender = false;
  function state() {
    const g = G.Game, I = G.Input;
    const st = { state: g && g.state, mode: g && g.mode, paused: !!(g && g.paused), pauseReason: g && g.pauseReason || null,
      input: I && I.mode, padActive: !!(I && I.padActive), pointerLocked: !!(I && I.pointerLocked),
      screen: G.UI && G.UI._currentScreen, modal: G.Modal && G.Modal.top() ? G.Modal.top().id : null,
      visibility: document.visibilityState, focus: document.hasFocus(), timeScale: scale, render: !noRender };
    if (G.Story && G.Story.debugState) st.story = G.Story.debugState();
    return st;
  }
  window.__vz = {
    state,
    timeScale(n) { scale = Math.max(0.1, Math.min(20, Number(n) || 1)); return scale; },
    skipBeat() { const r = G.Story && G.Story.run; if (!r || !r.scene) return false; r.forceNext = true; return true; },
    forceInput(m) {
      if (!G.Input) return null;
      if (m === "touch") G.Input._noteTouchInput(); else if (m === "mouse" || m === "desktop") G.Input._noteDesktopInput();
      return G.Input.mode;
    },
    render(v) { noRender = !v; return !noRender; },
  };
  return { on: true, get scale() { return scale; }, get noRender() { return noRender; } };
})();

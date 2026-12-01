// ===================================================================
// (2026-11-30 bugfix, B7) two notices about the graphics, never in the way of play:
//   G.PerfOffer.update(game, dt)   a game running slowly -- under minFps for `sec` seconds of play at Medium or
//                                  above -- once a session, a small card offers the next level down (the game goes
//                                  on; nothing changes unless the player taps "Lower"). Settings > Graphics as ever.
//   G.PerfOffer.glNotice(on)       the graphics context lost (js/game.js): a line over everything, a Reload button
// (The iPad of the 2026-11-30 report ran Story Mode at High, 34 FPS on average, 0.6 at the worst.)
// ===================================================================
window.G = window.G || {};

G.PerfOffer = (function () {
  const T = (k, v) => G.T(k, v);
  const C = () => G.CONFIG.perfOffer || { minFps: 40, sec: 10, showSec: 14 };
  const ORDER = ["vlow", "low", "medium", "high", "vhigh"];
  const LABEL = { vlow: "settings.qVlow", low: "settings.qLow", medium: "settings.qMedium", high: "settings.qHigh", vhigh: "settings.qVhigh" };
  let slowT = 0, offered = false, card = null, shownT = 0, gl = null;

  function update(game, dt) {
    if (card && !card.classList.contains("hidden")) { shownT += dt; if (shownT >= C().showSec) hide(); }
    if (offered || !game || game.state !== "GAMEPLAY" || game.paused || (G.Modal && G.Modal.isOpen()) || document.hidden) { slowT = 0; return; }
    const i = ORDER.indexOf(G.save.settings.graphicsQuality);
    if (i < 2) return;                                      // (Low and Very Low: nothing lower to offer)
    slowT = (game.fpsSmoothed || 60) < C().minFps ? slowT + dt : 0;
    if (slowT >= C().sec) show(ORDER[i - 1], Math.round(game.fpsSmoothed || 0));
  }
  function show(to, fps) {
    offered = true; shownT = 0;
    if (!card) {
      card = document.createElement("div");
      card.id = "perf-offer"; card.className = "perf-offer hidden"; card.setAttribute("role", "status");
      document.body.appendChild(card);
    }
    card.innerHTML = `<span class="po-text"></span><span class="po-btns"><button type="button" class="btn btn-primary po-yes"></button><button type="button" class="btn po-no"></button></span>`;
    card.querySelector(".po-text").textContent = T("perf.offer", { fps, q: T(LABEL[to]) });
    const yes = card.querySelector(".po-yes"), no = card.querySelector(".po-no");
    yes.textContent = T("perf.lower"); no.textContent = T("perf.keep");
    yes.onclick = () => {
      G.save.settings.graphicsQuality = to;
      if (G.Game.applyGraphicsQuality) G.Game.applyGraphicsQuality();
      G.persist();
      if (G.Bus) G.Bus.emit("perf:lowered", { to, fps });
      hide();
    };
    no.onclick = () => hide();
    card.classList.remove("hidden");
    if (G.Bus) G.Bus.emit("perf:offer", { to, fps });
  }
  function hide() { if (card) card.classList.add("hidden"); }

  function glNotice(on) {
    if (!gl && !on) return;
    if (!gl) {
      gl = document.createElement("div");
      gl.id = "gl-notice"; gl.className = "gl-notice hidden"; gl.setAttribute("role", "alert");
      gl.innerHTML = `<span class="gn-text"></span><button type="button" class="btn btn-primary gn-reload"></button>`;
      gl.querySelector(".gn-reload").onclick = () => location.reload();
      document.body.appendChild(gl);
    }
    gl.querySelector(".gn-text").textContent = T("gl.lost");
    gl.querySelector(".gn-reload").textContent = T("gl.reload");
    gl.classList.toggle("hidden", !on);
  }
  // (a new run: the offer may come once more in a later session, never twice in one)
  function info() { return { slowT, offered, shown: !!(card && !card.classList.contains("hidden")), gl: !!(gl && !gl.classList.contains("hidden")) }; }
  function reset() { slowT = 0; offered = false; hide(); }
  return { update, glNotice, info, reset, hide };
})();

// Dev-only (2026-11-30 bugfix, BUG-009). Which textures stay on the GPU after a level is left, and who still holds
// them. The renderer listens for a texture's "dispose" once it has uploaded it (and stops when it is disposed): that
// listener marks the textures alive on the GPU. After each level entry and exit the live set is kept; a texture alive
// at the end that was not alive after the first exit has stayed behind -- G is then searched for it (a path such as
// G.Sky._patchTex) and the scene too. Started with .then; the result on window._texOwner.
//   G.TexOwner.run(n, kind)   kind "campaign" (level 1) | "story" (Chapter 1)
window.G = window.G || {};
G.TexOwner = (function () {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let live = null;
  function patch() {
    if (live) return live;
    live = new Set();
    const ED = THREE.EventDispatcher.prototype, add0 = ED.addEventListener, rem0 = ED.removeEventListener;
    ED.addEventListener = function (type, fn) { if (type === "dispose" && this.isTexture) live.add(this); return add0.call(this, type, fn); };
    ED.removeEventListener = function (type, fn) { if (type === "dispose" && this.isTexture) live.delete(this); return rem0.call(this, type, fn); };
    return live;
  }
  // a path from G to the texture (breadth first, a few levels deep; Maps, Sets and arrays too)
  function owner(tex) {
    const seen = new Set([window]), q = [[G, "G", 0]];
    while (q.length) {
      const [o, path, d] = q.shift();
      if (!o || typeof o !== "object" || seen.has(o)) continue;
      seen.add(o);
      if (o === tex) return path;
      if (d >= 7 || o instanceof Node || o instanceof Window || ArrayBuffer.isView(o)) continue;
      if (o.isWebGLRenderer || o === G.Game.renderer) continue;
      if (o instanceof Map) { let i = 0; o.forEach((v, k) => { if (i++ < 400) q.push([v, path + ".get(" + String(k).slice(0, 20) + ")", d + 1]); }); continue; }
      if (o instanceof Set) { let i = 0; o.forEach((v) => { if (i++ < 400) q.push([v, path + "{set}", d + 1]); }); continue; }
      let keys = [];
      try { keys = Object.keys(o); } catch (e) { keys = []; }
      if (keys.length > 3000) continue;
      for (const k of keys) {
        let v;
        try { v = o[k]; } catch (e) { continue; }
        if (v && typeof v === "object") q.push([v, path + (Array.isArray(o) ? "[" + k + "]" : "." + k), d + 1]);
      }
    }
    return null;
  }
  const desc = (t) => ({ type: t.constructor && t.constructor.name, name: t.name || "", img: t.image ? (((t.image.constructor && t.image.constructor.name) || typeof t.image) + " " + (t.image.width || "") + "x" + (t.image.height || "")) : "none", uuid: t.uuid.slice(0, 6) });
  function run(n, kind) {
    const g = G.Game, L = patch();
    window._texOwner = { done: false };
    G.Input.requestPointerLock = () => {};
    (async () => {
      const after = [];
      for (let k = 1; k <= (n || 4); k++) {
        if (G.Dialog.isOpen()) G.Dialog.close();
        g.update = g._update0;
        if (g.state !== "MENU") g.quitToMainMenu();
        G.Modal.reset();
        if (kind === "story") { G.save.story = { ch: {} }; G.Story.start("ch1", null); } else g.startLevel(1);
        g.update = () => {};
        for (let i = 0; i < 20; i++) g._update0.call(g, 1 / 30);
        g.renderer.render(g.scene, g.camera);
        g.update = g._update0;
        g.quitToMainMenu(); G.Modal.reset();
        await wait(100);
        after.push(new Set(L));
      }
      const first = after[0], last = after[after.length - 1];
      const stayed = Array.from(last).filter((t) => !first.has(t));
      window._texOwner = { done: true, alive: after.map((s) => s.size), gpu: g.renderer.info.memory.textures, stayed: stayed.length,
        list: stayed.slice(0, 30).map((t) => Object.assign(desc(t), { owner: owner(t) })) };
    })().catch((e) => { window._texOwner = { done: true, err: String(e && e.stack || e) }; });
    return "started";
  }
  return { run, owner, patch };
})();

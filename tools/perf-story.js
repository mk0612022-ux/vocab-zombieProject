// Dev-only (not shipped). (story series, round 12) Story Mode's frame times on THIS machine's GPU -- the way
// tools/perf-expansion.js measures (each frame 1/60 s of game stepped by hand, then a one-pixel read-back so the GPU
// has finished it). One run, so the scenes compare with each other and with the campaign's baseline:
//   crowd0     the campaign school's front yard, 16 zombies coming on, the starting pistol firing (as perf-expansion)
//   gate       the prologue playing from its start: the walk in from the school gate (people, the police car)
//   corridor3  1-1's 3F corridor by Room 305 with three zombies, the pistol firing
//   library    1-3's library, the third wave's eleven (Crawlers among them)
//   gym        1-5's gym, eight zombies on its floor
//   corridor1  1-6's 1F corridor, eight zombies down it
//   yard       1-7's flag yard: the stage, eight in the painted lines
// A scene's zombies stand where they were put (held); the view turns slowly across them; the scene's own beats are
// stopped (no group of its own comes) except in `gate`.
//   await G.PerfStory.run("medium", 180)  -> { gpu, quality, size, scenes: { corridor3: { p50, p95, max, fps, calls } } }
// Load it into the game (the Main Menu or the lobby) with Story Mode on (?story=1); reload the page afterwards.
window.G = window.G || {};
G.PerfStory = {
  async run(quality, frames, only) {
    const g = G.Game, out = { quality, scenes: {} };
    frames = frames || 180;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const tick = () => new Promise((r) => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0); setTimeout(r, 30); });
    const saved = JSON.stringify(G.save), enabled0 = G.CONFIG.story.enabled;
    G.CONFIG.story.enabled = true;
    if (G.WhatsNew && G.WhatsNew.keys) { G.save.tutorialSeen = G.save.tutorialSeen || {}; G.WhatsNew.keys().forEach((k) => { G.save.tutorialSeen[k] = true; }); }
    if (G.MainMenu && G.MainMenu.visible && G.MainMenu.visible()) { G.MainMenu.toLobby(); await wait(900); }
    if (G.Modal.isOpen && G.Modal.isOpen("brightness")) G.BrightnessCal.ok();
    if (G.Dialog && G.Dialog.isOpen()) G.Dialog.close();
    G.Input.requestPointerLock = () => {};
    const upd = g._update0 || g.update, scenes0 = G.StoryScenes.update, spawner0 = G.Spawner.update;
    const loop0 = g.loop;
    g.loop = function () {};
    await wait(100);
    const gl = g.renderer.getContext(), px = new Uint8Array(4);
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    out.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
    const V3 = THREE.Vector3;
    const frame = () => { const t0 = performance.now(); upd.call(g, 1 / 60); g.renderFrame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t0; };
    const timed = async (n, each) => {
      for (let i = 0; i < 30; i++) { if (each) each(-1); upd.call(g, 1 / 60); g.renderFrame(); }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const ms = []; let calls = 0, alive = 0;
      for (let f = 0; f < n; f++) {
        if (each) each(f);
        ms.push(frame());
        calls += g.renderer.info.render.calls;
        alive += g.zombies.filter((z) => z.alive && !z.dead).length;
        if (f % 20 === 19) await tick();
      }
      ms.sort((a, b) => a - b);
      return { p50: +pct(ms, 0.5).toFixed(1), p95: +pct(ms, 0.95).toFixed(1), max: +ms[ms.length - 1].toFixed(1), fps: Math.round(1000 / pct(ms, 0.5)), calls: Math.round(calls / n), zombies: Math.round(alive / n) };
    };
    const want = (k) => !only || only.indexOf(k) >= 0;
    const setQ = () => { G.save.tutorialDone = true; G.save.settings.graphicsQuality = quality; g.applyGraphicsQuality(); };
    const look = (x, y, z) => { const e = g.yawObject.position, dx = x - e.x, dz = z - e.z, dy = y - e.y; g.yawObject.rotation.y = Math.atan2(-dx, -dz); g.pitchObject.rotation.x = Math.atan2(dy, Math.hypot(dx, dz)); };
    const story = (scene, beats) => {
      setQ();
      G.save.story = { ch: {} };
      g.update = upd; G.StoryScenes.update = scenes0;
      G.Story.start("ch1", { scene, beat: 0, skip: true });
      G.Modal.reset(); g.paused = false; g.state = "GAMEPLAY";
      if (!beats) G.StoryScenes.update = () => {};
      g.player.hp = g.player.maxHp = 1e6;
      for (let i = 0; i < 4; i++) upd.call(g, 1 / 60);
    };
    const crowd = (pts, n, kinds) => {
      G.StoryScenes.spawn(g, G.Story.run, { id: "perf" + Math.random(), at: pts, count: n, kinds: kinds || ["normal"], exact: true });
      g.zombies.forEach((q) => { if (q.alive) q._hold = 1e9; });
    };
    const gun = (f, yaw0, swing) => {
      const pl = g.player, am = pl.ammo[g.currentWeaponId()];
      if (am && am.reserve < 200) am.reserve = 999;
      if (f >= 0 && f % 6 === 0) G.onFirePress();
      pl.hp = pl.maxHp;
      if (yaw0 != null) g.yawObject.rotation.y = yaw0 + Math.sin(Math.max(0, f) / 40) * (swing || 0.35);
    };
    const end = () => { g.zombies.forEach((q) => { if (q.alive) g.damageZombie(q, 1e6, q.mesh.position.clone(), { dir: null, head: false }); }); for (let i = 0; i < 20; i++) upd.call(g, 1 / 60); g.quitToMainMenu(); G.StoryScenes.update = scenes0; };
    try {
      out.size = innerWidth + "x" + innerHeight + " @" + (g.renderer.getPixelRatio ? g.renderer.getPixelRatio() : 1);
      // ---------------- the campaign's baseline ----------------
      if (want("crowd0")) {
        setQ(); g.update = upd; g.startLevel(1);
        G.Modal.reset(); g.paused = false; g.state = "GAMEPLAY"; g.requiredKills = 1e9; g.player.hp = g.player.maxHp = 1e6;
        if (G.Tutorial && G.Tutorial.current) G.Tutorial.skip();
        const pl = g.player, p00 = g.yawObject.position.clone();
        const ring0 = (n) => {
          const alive = g.zombies.filter((z) => !z.dead).length;
          for (let i = alive; i < n; i++) {
            const k = G.ZOMBIE_KINDS[i % G.ZOMBIE_KINDS.length], a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 10;
            g.spawnZombieAt(k === "abomination" ? "normal" : k, new V3(p00.x + Math.cos(a) * r, p00.y - 1.7, p00.z + Math.sin(a) * r), null);
          }
        };
        ring0(16);
        out.scenes.crowd0 = await timed(frames, (f) => {
          const am = pl.ammo[g.currentWeaponId()]; if (am && am.reserve < 200) am.reserve = 999;
          G.Input.mouseDown = true;
          if (f >= 0 && f % 4 === 0) G.onFirePress();
          if (f >= 0 && f % 30 === 0) ring0(16);
          pl.hp = pl.maxHp;
          g.yawObject.rotation.y += 0.008;
        });
        G.Input.mouseDown = false;
        g.quitToMainMenu();
      }
      // ---------------- the prologue from its start (its beats running: the walk in, its people) ----------------
      if (want("gate")) {
        story(0, true);
        out.scenes.gate = await timed(frames, () => { g.player.hp = g.player.maxHp; });
        end();
      }
      // ---------------- 1-1: the 3F corridor by 305, three zombies ----------------
      if (want("corridor3")) {
        story(1);
        g.teleportPlayer(new V3(-8, 8, 0)); look(-2, 9.2, -1.2);
        crowd([{ x: -2, y: 8, z: -1 }, { x: 0, y: 8, z: 1 }, { x: 2, y: 8, z: 0 }], 3);
        const y0 = g.yawObject.rotation.y;
        out.scenes.corridor3 = await timed(frames, (f) => gun(f, y0, 0.3));
        end();
      }
      // ---------------- 1-3: the library's third wave ----------------
      if (want("library")) {
        story(3);
        [["w3", "libWindows", 3], ["w3b", "libVents", 2], ["w3f", "libFrontIn", 2], ["w3k", "libBackIn", 2], ["w3c", "libNW", 2]].forEach(([id, at, count]) => G.StoryScenes.act(g, G.Story.run, ["spawn", { id: id + "p", at, count, kinds: ["normal", "crawler"], exact: true }]));
        g.zombies.forEach((q) => { if (q.alive) q._hold = 1e9; });
        g.teleportPlayer(new V3(-31.5, 4, 6.2)); look(-31.5, 5.3, 3.4);
        const y0 = g.yawObject.rotation.y;
        out.scenes.library = await timed(frames, (f) => gun(f, y0, 0.9));
        end();
      }
      // ---------------- 1-5: the gym's floor ----------------
      if (want("gym")) {
        story(5);
        g.teleportPlayer(new V3(-31, 0, -26.5)); look(-24, 1.2, -36);
        crowd([{ x: -26, y: 0, z: -33 }, { x: -24, y: 0, z: -34 }, { x: -22, y: 0, z: -33 }, { x: -25, y: 0, z: -36 }, { x: -23, y: 0, z: -37 }, { x: -21, y: 0, z: -35 }, { x: -27, y: 0, z: -35 }, { x: -20, y: 0, z: -32 }], 8);
        const y0 = g.yawObject.rotation.y;
        out.scenes.gym = await timed(frames, (f) => gun(f, y0, 0.5));
        end();
      }
      // ---------------- 1-6: the 1F corridor ----------------
      if (want("corridor1")) {
        story(6);
        g.teleportPlayer(new V3(-14, 0, 0)); look(-2, 1.4, -1.5);
        crowd([{ x: -8, y: 0, z: -1 }, { x: -7, y: 0, z: 1 }, { x: -6, y: 0, z: 0 }, { x: -5, y: 0, z: 1.5 }, { x: -3, y: 0, z: -0.5 }, { x: -2, y: 0, z: 1 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 0, z: 1.2 }], 8);
        const y0 = g.yawObject.rotation.y;
        out.scenes.corridor1 = await timed(frames, (f) => gun(f, y0, 0.25));
        end();
      }
      // ---------------- 1-7: the flag yard ----------------
      if (want("yard")) {
        story(7);
        g.teleportPlayer(new V3(-10, 0, 22)); look(-9, 1.5, 13);
        crowd([{ x: -14, y: 0, z: 30 }, { x: -12, y: 0, z: 30 }, { x: -10, y: 0, z: 30 }, { x: -8, y: 0, z: 30 }, { x: -14, y: 0, z: 32 }, { x: -12, y: 0, z: 32 }, { x: -10, y: 0, z: 32 }, { x: -8, y: 0, z: 32 }], 8);
        g.yawObject.rotation.y += Math.PI;
        const y0 = g.yawObject.rotation.y;
        out.scenes.yard = await timed(frames, (f) => gun(f, y0, 1.2));
        end();
      }
    } catch (e) {
      out.err = String(e && e.stack || e);
    } finally {
      g.update = upd; G.StoryScenes.update = scenes0; G.Spawner.update = spawner0;
      g.loop = loop0;
      G.Input.mouseDown = false; G.Input.aimDown = false;
      G.CONFIG.story.enabled = enabled0;
      G.save = JSON.parse(saved); G.persist(true);
      if (G.Attach) G.Attach.apply();
      if (g.state !== "MENU") g.quitToMainMenu();
    }
    return out;
  },
};

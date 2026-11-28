// ===================================================================
// A chapter's achievements, rewards and golden words (story series, round 11)
// -------------------------------------------------------------------
// The achievements: the chapter's `achievements` list (js/data/story/ch1.js) -- each one of the game's own
// achievements too (G.ACHIEVEMENTS, js/systems.js: the Achievements page, its toast; its id "story_<ch>_<id>",
// "ach.story_<ch>_<id>.name/desc") and kept in the chapter's save (its `achievements`) for the notebook. When
// each is looked at (`at`) and what it needs (`rule`):
//   at    "finish" the summary · "flag:<f>" the moment the flag is first there (a boss down: "flag:boss:ek")
//         · "leave:<scene id>" the scene left for the next · "collect" a collectible found
//   rule  "noAssist" the play-through without LEXA Assist (its curAssist: the final test's too)
//         · { not: "<flag>" } the flag never there · "allItems" every collectible of the chapter found (over every
//         play-through: the save's `collected`) · "accuracy" the play-through's share right at least
//         G.CONFIG.story.awards.topAcc %
// The rewards (js/data/attachments.js G.ATTACH_UNLOCKS, kind "story": js/attachments.js works them out from the
// story save): the chapter finished -- the pistol skin "Exam Day"; every collectible found -- the LexiLens charm
// (decision D9: the guns' charm slot, looks only). The principal's whistle is his reward, not one of the fourteen.
// A golden word found goes into the player's words (js/srs.js G.SRS.meet: box 1, asked in the reviews as any
// word is) -- a word the bank has; one of the chapter's own words still to join it (words-draft.csv, decision D1)
// is shown with the chapter's meaning for it and joins the player's words once the bank has it.
//   G.StoryAwards.update(game, run)    each frame: the flags and the scene watched
//   G.StoryAwards.check(at)            the ones looked at then ("finish", "collect", ...): the ids won now
//   G.StoryAwards.golden(word)         a golden word found: { pair, added, meaning }
//   G.StoryAwards.list(chId)           the chapter's achievements, won or not ({ id, icon, won, gid })
//   G.StoryAwards.rewards(chId)        its rewards, won or not ({ id, icon, won, name })
//   G.StoryAwards.reset() / info()
// ===================================================================
window.G = window.G || {};

G.StoryAwards = (function () {
  const T = (k, v) => G.T(k, v);
  const C = () => (G.CONFIG.story && G.CONFIG.story.awards) || {};
  const ch = (id) => (G.Story ? G.Story.chapter(id) : null);
  let seen = new Set(), lastScene = null, won = [], gold = [];

  const gid = (chId, id) => "story_" + chId + "_" + id;
  function list(chId) {
    const c = ch(chId), d = c && G.save && G.save.story && G.save.story.ch && G.save.story.ch[chId];
    return ((c && c.achievements) || []).map((a) => ({ id: a.id, icon: a.icon, gid: gid(chId, a.id), won: !!((d && d.achievements && d.achievements[a.id]) || (G.save && G.save.achievements && G.save.achievements[gid(chId, a.id)])) }));
  }
  // the chapter's collectibles found, over every play-through (the fourteen: not an `extra`)
  function itemsFound(chId) {
    const c = ch(chId), d = G.Story ? G.Story.data(chId) : null, main = ((c && c.collectibles) || []).filter((x) => !x.extra);
    const have = new Set((d && d.collected) || []);
    return { have: main.filter((x) => have.has(x.id)).length, of: main.length };
  }
  function ruleMet(r, a, chId) {
    const run = G.Story && G.Story.run, d = G.Story ? G.Story.data(chId) : null;
    if (a.rule === "noAssist") return !!d && !(d.curAssist > 0);
    if (a.rule === "allItems") { const f = itemsFound(chId); return f.of > 0 && f.have >= f.of; }
    if (a.rule === "accuracy") { if (!d) return false; const n = (d.curRight || 0) + (d.curWrong || 0); return n > 0 && ((d.curRight || 0) / n) * 100 >= (C().topAcc || 90); }
    if (a.rule && a.rule.not) return !!run && !run.flags.has(a.rule.not);
    return false;
  }
  // won: into the chapter's save and the game's achievements (its toast)
  function win(chId, a) {
    const d = G.Story.data(chId);
    if (d.achievements && d.achievements[a.id]) return false;
    (d.achievements || (d.achievements = {}))[a.id] = true;
    won.push(a.id);
    if (G.unlockAchievement) G.unlockAchievement(gid(chId, a.id));
    else if (G.persist) G.persist();
    if (G.Bus) G.Bus.emit("story:achievement", { ch: chId, id: a.id });
    return true;
  }
  function check(at) {
    const run = G.Story && G.Story.run;
    if (!run || !run.ch || run.ch.preview) return [];
    const chId = run.id, out = [];
    (run.ch.achievements || []).forEach((a) => {
      // (the end looks at the collectibles' ones too: every one found already -- Perfect Attendance -- is won there at the latest)
      if (a.at !== at && !(at === "finish" && a.at === "collect")) return;
      if (ruleMet(a.rule, a, chId) && win(chId, a)) out.push(a.id);
    });
    // (the rewards that come of it: the game's unlocks look at the story's save -- js/attachments.js)
    if ((at === "finish" || at === "collect") && G.Attach && G.Attach.check) G.Attach.check();
    return out;
  }
  // each frame: a flag that has just come (a boss down), the scene left for the next
  function update(game, run) {
    if (!run || !run.ch || run.ch.preview) return;
    spin();
    (run.ch.achievements || []).forEach((a) => {
      const m = /^flag:(.+)$/.exec(a.at || "");
      if (!m || seen.has(a.at) || !run.flags.has(m[1])) return;
      seen.add(a.at);
      if (ruleMet(a.rule, a, run.id)) win(run.id, a);
    });
    const sid = run.scene && run.scene.id;
    if (lastScene && sid && sid !== lastScene) check("leave:" + lastScene);
    if (sid) lastScene = sid;
  }

  // ---------------- golden words ----------------
  function golden(word) {
    const run = G.Story && G.Story.run, w = String(word || "").toLowerCase();
    const e = G.WordBank ? (G.WordBank.byId(w) || G.WordBank.lookup(w)) : null;
    const pair = e ? G.WordBank.pairOf(e) : null;
    let added = false;
    if (pair && G.SRS && G.SRS.meet) {
      added = G.SRS.meet(pair);
      // (the play-through's new words: the summary's list)
      if (added && run && G.Story.noteWord) { const d = G.Story.data(run.id), cw = d.curWords || (d.curWords = {}), k = G.wordKey(pair); if (k && !cw[k] && Object.keys(cw).length < 400) cw[k] = [0, 1, 0, 0]; }
      if (G.persist) G.persist();
    }
    const practice = run && run.ch && run.ch.practice ? run.ch.practice[w] : null;
    const meaning = pair ? pair[1] : (G.StoryQuiz ? G.StoryQuiz.glossOf(practice) : "") || "";
    gold.push({ word: w, added, bank: !!pair });
    return { word: w, pair, added, bank: !!pair, meaning };
  }

  // ---------------- what a scene has to find ----------------
  // a scene's `finds` (js/data/story/ch1.js): [{ id, at, size, lift, prompt, golden: word, card: { icon, title, lines } }] --
  // each a use point (js/story/interact.js) from the scene's start, whichever beat it is entered at (a checkpoint part way
  // through has them too), unless found already in this play-through (its flag "found:<id>"). A golden word sparkles
  // where it is written. Used: the flag, then its card (a golden word's: the word, its meaning, into the player's words)
  let sparks = [];
  function sparkTex() {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(255,246,200,1)"); g.addColorStop(0.25, "rgba(255,214,90,0.85)"); g.addColorStop(1, "rgba(255,190,40,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.fillStyle = "rgba(255,255,235,0.95)";
    x.beginPath(); x.moveTo(32, 4); x.lineTo(36, 28); x.lineTo(60, 32); x.lineTo(36, 36); x.lineTo(32, 60); x.lineTo(28, 36); x.lineTo(4, 32); x.lineTo(28, 28); x.closePath(); x.fill();
    const t = new THREE.CanvasTexture(c);
    return t;
  }
  let sTex = null;
  function enter(game, run, sc) {
    clearSparks(game);
    (sc.finds || []).forEach((f) => {
      if (!f || !f.id || run.flags.has("found:" + f.id) || !G.StoryUse) return;
      const p = f.at || {};
      G.StoryUse.add(game, { id: "find:" + f.id, at: p, size: f.size || [0.8, 0.8, 0.5], lift: f.lift != null ? f.lift : 1.4,
        prompt: f.prompt || (f.golden ? "story.use.golden" : "story.use.read"), sound: f.sound || "paper", onUse: (g) => found(g, run, f) });
      if (f.golden && game.scene) {
        if (!sTex) sTex = sparkTex();
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        const y = (Number.isFinite(p.y) ? p.y : 0) + (f.lift != null ? f.lift : 1.4) + (f.sparkY || 0.15);
        s.position.set(p.x, y, p.z); s.scale.set(0.34, 0.34, 1); s.renderOrder = 7;
        s.userData.y0 = y; s.userData.id = f.id;
        game.scene.add(s);
        sparks.push(s);
      }
    });
  }
  function found(game, run, f) {
    run.flags.add("found:" + f.id);
    if (G.StoryUse) G.StoryUse.remove(game, "find:" + f.id);
    sparks = sparks.filter((s) => { if (s.userData.id !== f.id) return true; if (s.parent) s.parent.remove(s); s.material.dispose(); return false; });
    if (G.Audio && G.Audio.sfx) G.Audio.sfx(f.golden ? "unlock" : "pickup");
    const c = Object.assign({ id: f.id, icon: f.golden ? "✨" : "📄", title: f.golden ? "story.card.goldenTitle" : "story.card.title" }, f.card || {});
    if (f.golden) c.golden = f.golden;
    if (G.StoryScreen && G.StoryScreen.card) G.StoryScreen.card(game, run, c);
    // (a checkpoint keeps it from here; the save's list now: Perfect Attendance the moment the last one is found)
    if (G.Story && G.Story.collect) G.Story.collect(game);
  }
  function clearSparks(game) {
    sparks.forEach((s) => { if (s.parent) s.parent.remove(s); s.material.dispose(); });
    sparks = [];
  }
  // (each frame: the sparkles bob and pulse)
  function spin(dt) {
    if (!sparks.length) return;
    const t = performance.now() / 1000;
    sparks.forEach((s, i) => { s.position.y = s.userData.y0 + Math.sin(t * 2.2 + i) * 0.05; const k = 0.3 + 0.06 * Math.sin(t * 4.1 + i * 1.7); s.scale.set(k, k, 1); });
  }

  // ---------------- rewards ----------------
  // the chapter's rewards: its `rewards` list ({ id, icon, unlock }: an id of G.ATTACH_UNLOCKS) and the boss's own
  function rewards(chId) {
    const c = ch(chId);
    const un = (G.save && G.save.attach && G.save.attach.unlocked) || {};
    const d = G.save && G.save.story && G.save.story.ch && G.save.story.ch[chId];
    return ((c && c.rewards) || []).map((r) => {
      const isWon = r.unlock ? !!un[r.unlock] : r.item ? !!(d && (d.collected || []).includes(r.item)) : false;
      return { id: r.id, icon: r.icon, won: isWon, unlock: r.unlock || null, item: r.item || null };
    });
  }

  function reset(game) { seen = new Set(); lastScene = null; won = []; gold = []; clearSparks(game); }
  function info() { return { won: won.slice(), gold: gold.slice(), lastScene, sparks: sparks.map((s) => s.userData.id) }; }

  return { update, check, golden, list, rewards, itemsFound, enter, spin, reset, info, gid };
})();

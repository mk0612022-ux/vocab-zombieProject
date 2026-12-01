// Dev-only (2026-11-30 bugfix, phase C3). Story Mode's chapter data (js/data/story/ch*.js) checked against what the
// scene runner (js/story/scenes.js) knows -- what a play-through could get stuck on before anyone plays it:
//   - scene ids once each; a rule's id once in its scene
//   - every action a beat or a rule does is one the runner has (its `name === "..."` list)
//   - every wait (and a rule's when) is a condition the runner has (its `cond.x` list), all / any / not inside
//   - a wait for a conversation read names a contact who writes something in the chapter; a phone message and a
//     notification sent exist; a wait for an answer names an ask of that scene; an NPC acted on is in the scene's cast
//   - every scene but the last moves on ("next"), the last one ends the chapter ("end") -- else the chapter stops there
//   - a flag waited for is set somewhere (an action "flag", or one the runner sets itself: read:, chose:, used: ...)
//   - every text key (lines, titles, objectives, messages) exists in the four languages
// Run in the game's page (any screen):  const r = await G.StoryDataCheck.run();   r.problems -> [] when all is well
window.G = window.G || {};
G.StoryDataCheck = (function () {
  // (flags the runner and its tools set themselves: js/story/scenes.js LOCAL, wheellock.js "lockwrong:<id>:<n>",
  // phone.js "msg:" / "read:", interact.js "used:" ...)
  const AUTO = /^(read|chose|used|quiz|qte|card|tried|lock|lockwrong|lockopen|pushed|pick|picked|pickwrong|boss|pa|pawrong|hold|x|msg|ntf|found|on|cp|reloaded)(:|$)/;
  async function run() {
    const src = await (await fetch("/js/story/scenes.js?v=" + Date.now())).text();
    const ACTS = new Set(Array.from(src.matchAll(/name === "(\w+)"/g)).map((m) => m[1]));
    const WAITS = new Set(Array.from(src.matchAll(/cond\.(\w+)/g)).map((m) => m[1]));
    const problems = [], counts = { chapters: 0, scenes: 0, beats: 0, rules: 0, actions: 0, keys: 0 };
    const langs = ["th", "zh", "fr"];
    // (the other languages load on first use: their files, as js/strings.js names them)
    for (const l of langs) {
      if (G.STRINGS[l] || !G.UI_LANG_FILES || !G.UI_LANG_FILES[l]) continue;
      await new Promise((r) => { const s = document.createElement("script"); s.src = "/" + G.UI_LANG_FILES[l] + "?v=" + Date.now(); s.onload = s.onerror = r; document.head.appendChild(s); });
    }
    langs.forEach((l) => { if (!G.STRINGS[l]) problems.push("strings for " + l + " could not be loaded"); });
    const keyOk = (k) => G.STRINGS.en[k] != null && langs.every((l) => !G.STRINGS[l] || G.STRINGS[l][k] != null);
    const keysIn = (v, out) => {
      if (typeof v === "string") { if (/^story\.[\w.]+$/.test(v)) out.add(v); return out; }
      if (Array.isArray(v)) v.forEach((x) => keysIn(x, out));
      else if (v && typeof v === "object") Object.keys(v).forEach((k) => keysIn(v[k], out));
      return out;
    };
    Object.keys(G.STORY_CHAPTERS || {}).forEach((cid) => {
      const ch = G.STORY_CHAPTERS[cid];
      if (ch.preview || ch.soon || !Array.isArray(ch.scenes)) return;
      counts.chapters++;
      const P = (s) => problems.push(cid + ": " + s);
      const writers = new Set(Object.keys(ch.messages || {}).map((k) => ch.messages[k].from));
      const setFlags = new Set();
      const waited = [];
      const sceneIds = new Set();
      ch.scenes.forEach((sc, si) => {
        counts.scenes++;
        const at = sc.id || "#" + si;
        if (sceneIds.has(sc.id)) P("scene id twice: " + sc.id);
        sceneIds.add(sc.id);
        const cast = new Set((sc.cast || []).map((c) => c.id));
        const asks = new Set(), chosen = [];
        let moves = false, ends = false;
        const doList = (list, where) => (list || []).forEach((a) => {
          counts.actions++;
          if (!Array.isArray(a) || typeof a[0] !== "string") { P(where + ": an action that is not [name, arg]: " + JSON.stringify(a).slice(0, 80)); return; }
          const name = a[0], arg = a[1];
          if (!ACTS.has(name)) P(where + ": an action the runner does not have: " + name);
          if (name === "ask" && arg && arg.id != null) asks.add(String(arg.id));
          if (name === "flag") setFlags.add(String(arg));
          if (name === "next") moves = true;
          if (name === "end") ends = true;
          if (name === "phone" && !(ch.messages || {})[arg]) P(where + ": a phone message that does not exist: " + arg);
          if (name === "notify" && !(ch.notices || {})[arg]) P(where + ": a notification that does not exist: " + arg);
          if (name === "npc" && arg && arg.id && !cast.has(arg.id)) P(where + ": an NPC not in the scene's cast: " + arg.id);
        });
        const cond = (c, where) => {
          if (!c || typeof c !== "object") return;
          Object.keys(c).forEach((k) => {
            if (!WAITS.has(k)) P(where + ": a condition the runner does not have: " + k);
            if (k === "all" || k === "any") (c[k] || []).forEach((x) => cond(x, where));
            if (k === "not") cond(c.not, where);
            if (k === "read" && !writers.has(c.read)) P(where + ": waits to read a conversation nobody writes: " + c.read);
            if (k === "chosen") chosen.push([String(c.chosen), where]);
            if (k === "flag") waited.push([String(c.flag), where]);
          });
        };
        (sc.beats || []).forEach((b, bi) => { counts.beats++; const w = at + " beat " + bi; doList(b.do, w); cond(b.wait, w); });
        const ruleIds = new Set();
        (sc.on || []).forEach((r, ri) => {
          counts.rules++;
          const w = at + " rule " + (r.id || ri);
          if (r.id && ruleIds.has(r.id)) P(w + ": rule id twice in the scene");
          if (r.id) ruleIds.add(r.id);
          doList(r.do, w); cond(r.when, w);
        });
        chosen.forEach(([id, w]) => { if (!asks.has(id)) P(w + ": waits for an answer to an ask the scene does not have: " + id); });
        const last = si === ch.scenes.length - 1;
        if (!last && !moves && !ends) P(at + ": never moves on to the next scene (no \"next\")");
        if (last && !ends && !moves) P(at + ": the last scene never ends the chapter (no \"end\")");
        const keys = keysIn(sc, new Set());
        counts.keys += keys.size;
        keys.forEach((k) => { if (!keyOk(k)) P(at + ": a text key missing in a language: " + k); });
      });
      waited.forEach(([f, w]) => { if (!setFlags.has(f) && !AUTO.test(f)) P(w + ": waits for a flag nothing sets: " + f); });
      const chKeys = keysIn({ messages: ch.messages, notices: ch.notices, contacts: ch.contacts, title: ch.title }, new Set());
      chKeys.forEach((k) => { if (!keyOk(k)) P("a text key missing in a language: " + k); });
    });
    return { problems, counts, acts: ACTS.size, waits: WAITS.size };
  }
  return { run };
})();

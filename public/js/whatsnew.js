// ===================================================================
// "What's new" (expansion, round 9): once after an update, a short window on
// what the update brought -- the stat cards, the Word Forge, attachments and
// skins, the melee weapons, the Training Yard and tips, backups and reports --
// in the player's language. It comes up on the Main Menu, once for each
// player who played before these notes came. A player new to the game is not
// shown them (the Training Yard is offered instead): for them the notes are
// marked read.
//
//   G.WhatsNew.maybeShow()  from js/mainmenu.js show(): opens it when it is due
//   G.WhatsNew.open()       the window itself, whenever asked for
//   G.WhatsNew.due()        could it come up now (the flag on, not read, the
//                           menus up and no window open)?
//   G.WhatsNew.seen()       read already: G.save.tutorialSeen["news_" + id]
// The lines are data: G.CONFIG.whatsNew.items (an icon, news.<key>.t / .d).
// (story series, round 12) G.CONFIG.whatsNew.story: Story Mode's notes, with their own id, title
// and intro, take the place of these while Story Mode is on (G.WhatsNew.story()).
// A G.Dialog window: mouse, touch, keys (Enter, Esc, 1-2) and a controller.
// ===================================================================
window.G = window.G || {};

G.WhatsNew = (function () {
  const T = (k, v) => G.T(k, v);
  const esc = (s) => G.escapeHtml(String(s == null ? "" : s));
  const W = () => G.CONFIG.whatsNew || { id: "", items: [] };
  // (story series, round 12) the notes due now: Story Mode's (G.CONFIG.whatsNew.story) while Story
  // Mode is on, else the update's. Each set is read once, by its own id
  const story = () => !!(W().story && W().story.id && G.Story && G.Story.on && G.Story.on());
  // (2026-11-30 bugfix) the sets in their turn: Story Mode's notes (or the update's, with it off), then what the
  // update fixed (G.CONFIG.whatsNew.fixes) -- the first one not read is the one due; all read, the first as before
  const read = (id) => !!(G.save && G.save.tutorialSeen && G.save.tutorialSeen["news_" + id]);
  const sets = () => [story() ? Object.assign({ delay: W().delay }, W().story) : W(), W().fixes ? Object.assign({ delay: W().delay }, W().fixes) : null].filter((s) => s && s.id);
  const C = () => { const list = sets(); return list.find((s) => !read(s.id)) || list[0] || W(); };
  const fixes = () => !!(W().fixes && C().id === W().fixes.id);
  const on = () => !!(G.CONFIG.expansion && G.CONFIG.expansion.whatsNew) && !!C().id;
  const key = () => "news_" + C().id;
  // every set's key, whatever is on (the test runner marks them all read)
  const keys = () => [W().id, W().story && W().story.id, W().fixes && W().fixes.id].filter(Boolean).map((id) => "news_" + id);

  function seen() { return !!(G.save && G.save.tutorialSeen && G.save.tutorialSeen[key()]); }
  function mark(all) {
    if (!G.save) return;
    G.save.tutorialSeen = G.save.tutorialSeen || {};
    // (all: every set in turn now -- a player new to the game is shown none of them)
    (all ? sets().map((s) => "news_" + s.id) : [key()]).forEach((k) => { G.save.tutorialSeen[k] = true; });
    G.persist();
  }
  // new to the game: nothing learnt, no score, the first level's cards never seen
  // (the Training Yard's own rule when it is there)
  function isNew() {
    if (G.TrainingYard && G.TrainingYard.isNew) return G.TrainingYard.isNew();
    const S = G.save;
    const srs = S.learn && S.learn.srs ? Object.keys(S.learn.srs).length : 0;
    return !srs && !Object.keys(S.levelHighScores || {}).length && !S.tutorialDone;
  }
  // the keys a line names, as this player has them bound
  function vars() {
    const kb = (G.save && G.save.settings && G.save.settings.keybinds) || {};
    const lab = (c) => (c && G.keyLabel ? G.keyLabel(c) : "");
    return { melee: lab(kb.quickMelee) || "Z", report: lab(kb.report) || "F8", assist: lab(kb.assist) || "H" };
  }
  function body() {
    const v = vars();
    return `<p class="news-intro">${esc(T(C().intro || "news.intro", { n: C().items.length }))}</p><ul class="news-list">`
      + C().items.map((it) => `<li class="news-item" data-news="${esc(it.key)}"><span class="news-icon" aria-hidden="true">${esc(it.icon)}</span>`
        + `<span class="news-txt"><b>${esc(T("news." + it.key + ".t"))}</b><span>${esc(T("news." + it.key + ".d", v))}</span></span></li>`).join("")
      + `</ul>`;
  }
  function open() {
    if (!G.Dialog) return false;
    G.Dialog.open({
      icon: "✨", title: T(C().title || "news.title"), cls: "news-box", body: body(),
      buttons: [
        // (Story Mode's notes: How to Play opens at its Story Mode part)
        { label: T("news.help"), action: () => { const st = story() && !fixes(); mark(); if (G.UI) G.UI.showScreen("screen-howtoplay"); if (st && G.UI && G.UI.helpAt) G.UI.helpAt("story"); } },
        { label: T("news.ok"), primary: true, cancel: true, action: () => mark() },
      ],
    });
    return true;
  }
  function due() {
    if (!on() || !G.save || seen()) return false;
    return !!G.Game && G.Game.state === "MENU" && !G.Modal.isOpen();
  }
  // from the Main Menu: once, for a player who played before these notes
  function maybeShow() {
    if (!due()) return false;
    if (isNew()) { mark(true); return false; }
    return open();
  }
  return { open, due, seen, maybeShow, isNew, key, keys, body, on, story, fixes };
})();

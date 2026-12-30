// @name Anime Clock
// @id hvrizxn.animeclock
// @version 2.0.2
// @author rAze-ux

(() => {
  function getPref(key, def) {
    try { if (typeof pref === "function") { const v = pref(key); if (v !== undefined && v !== null) return v; } } catch (e) {}
    return def;
  }
  if (!getPref("enabled", true)) return;
  if (typeof device === "undefined") return;

  const hideSystem = !!getPref("hideSystem", false);
  const showDate = !!getPref("showDate", true);
  const use24h = !!getPref("use24h", true);
  const digitSize = Number(getPref("digitSize", 68)) || 68;
  const posY = Number(getPref("posY", 190)) || 190;

  const BASES = [
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static"
  ];

  const images = {};
  const failed = {};
  const queue = [];
  let loading = false;
  let systemHidden = false;
  const TAG = 0x414E494D;

  function loadOne(ch) {
    if (images[ch] || failed[ch]) return images[ch] || null;
    const fileNameGif = ch === ":" ? "colon.gif" : (ch + ".gif");
    const fileNamePng = ch === ":" ? "colon.png" : (ch + ".png");

    for (let i = 0; i < BASES.length; i++) {
      const isStatic = i >= 2;
      const urlStr = BASES[i] + "/" + (isStatic ? fileNamePng : fileNameGif);
      try {
        const url = cls("NSURL").URLWithString_(urlStr);
        if (!url) continue;
        const data = cls("NSData").dataWithContentsOfURL_(url);
        if (!data) continue;
        const img = cls("UIImage").imageWithData_(data);
        if (img) {
          images[ch] = img;
          log("AnimeClock load ok: " + ch + " from base " + i);
          return img;
        }
      } catch (e) {
        log("AnimeClock load err " + ch + ": " + e);
      }
    }
    failed[ch] = true;
    log("AnimeClock load fail: " + ch);
    return null;
  }

  function enqueue(ch) {
    if (images[ch] || failed[ch]) return;
    if (queue.indexOf(ch) >= 0) return;
    queue.push(ch);
  }

  function pumpQueue() {
    if (loading || !queue.length) return;
    loading = true;
    const ch = queue.shift();

    let ticks = 0;
    const timer = setInterval(() => {
      ticks++;
      if (ticks < 3) return;
      clearInterval(timer);
      try { loadOne(ch); } catch (e) { log("AnimeClock pump err: " + e); }
      loading = false;
      pumpQueue();
    }, 50);
  }

  function getSystemClockViews() {
    const out = [];
    try {
      const a = views("SBFLockScreenDateView");
      if (a && a.length) for (let i = 0; i < a.length; i++) out.push(a[i]);
    } catch (e) {}
    try {
      const b = views("CSProminentTimeView");
      if (b && b.length) for (let i = 0; i < b.length; i++) out.push(b[i]);
    } catch (e) {}
    return out;
  }

  function getParent() {
    const sys = getSystemClockViews();
    for (let i = 0; i < sys.length; i++) {
      try {
        const sup = sys[i].superview ? sys[i].superview() : null;
        if (sup) return sup;
      } catch (e) {}
    }
    try {
      const wins = views("SBCoverSheetWindow");
      if (wins && wins.length) return wins[0];
    } catch (e) {}
    try {
      const app = cls("UIApplication").sharedApplication();
      const wins = app.windows();
      for (let i = 0; i < wins.count(); i++) {
        const w = wins.objectAtIndex_(i);
        const s = String(w.description());
        if (s.indexOf("SBCoverSheet") >= 0 || s.indexOf("LockScreen") >= 0) return w;
      }
    } catch (e) {}
    return null;
  }

  let container = null;
  let dateLabel = null;
  let textClockLabel = null;
  let colonView = null;
  const digitViews = [null, null, null, null];

  function applyLayout() {
    if (!container) return;
    const cx = device.width / 2;
    const gap = Math.round(digitSize * 0.08);
    const colonW = Math.round(digitSize * 0.35);
    const totalW = 4 * digitSize + 2 * gap + colonW + 2 * gap;
    let x = cx - totalW / 2;

    for (let i = 0; i < 4; i++) {
      if (digitViews[i]) {
        digitViews[i].setFrame_([x, posY, digitSize, digitSize]);
        x += digitSize + gap;
        if (i === 1) {
          if (colonView) colonView.setFrame_([x, posY, colonW, digitSize]);
          x += colonW + gap;
        }
      }
    }
    if (dateLabel) dateLabel.setFrame_([cx - 160, posY - Math.round(digitSize * 0.55), 320, 30]);
    if (textClockLabel) textClockLabel.setFrame_([cx - 160, posY, 320, Math.round(digitSize * 1.2)]);
  }

  function createContainer(parent) {
    if (!parent) return;
    try {
      const old = parent.viewWithTag_(TAG);
      if (old) old.removeFromSuperview();
    } catch (e) {}

    container = cls("UIView").alloc().initWithFrame_([0, 0, device.width, device.height]);
    container.setTag_(TAG);
    container.setBackgroundColor_(cls("UIColor").clearColor());
    container.setUserInteractionEnabled_(false);

    if (showDate) {
      dateLabel = cls("UILabel").alloc().init();
      dateLabel.setBackgroundColor_(cls("UIColor").clearColor());
      dateLabel.setTextColor_(cls("UIColor").whiteColor());
      dateLabel.setTextAlignment_(1);
      dateLabel.setFont_(cls("UIFont").boldSystemFontOfSize_(18));
      container.addSubview_(dateLabel);
    }

    textClockLabel = cls("UILabel").alloc().init();
    textClockLabel.setBackgroundColor_(cls("UIColor").clearColor());
    textClockLabel.setTextColor_(cls("UIColor").whiteColor());
    textClockLabel.setTextAlignment_(1);
    textClockLabel.setFont_(cls("UIFont").boldSystemFontOfSize_(digitSize));
    container.addSubview_(textClockLabel);

    for (let i = 0; i < 4; i++) {
      digitViews[i] = cls("UIImageView").alloc().init();
      digitViews[i].setBackgroundColor_(cls("UIColor").clearColor());
      digitViews[i].setHidden_(true);
      container.addSubview_(digitViews[i]);
    }

    colonView = cls("UIImageView").alloc().init();
    colonView.setBackgroundColor_(cls("UIColor").clearColor());
    colonView.setHidden_(true);
    container.addSubview_(colonView);

    parent.addSubview_(container);
    try { parent.bringSubviewToFront_(container); } catch (e) {}
    applyLayout();
  }

  function updateTime() {
    const parent = getParent();
    if (!parent) return;
    if (!container || !parent.viewWithTag_(TAG)) {
      createContainer(parent);
    }

    const now = new Date();
    let h = now.getHours();
    if (!use24h) h = h % 12 || 12;
    const hh = String(h).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const chars = [hh[0], hh[1], mm[0], mm[1]];

    let loadedCount = 0;
    for (let i = 0; i < 4; i++) {
      const ch = chars[i];
      if (!images[ch]) enqueue(ch);
      if (images[ch] && digitViews[i]) {
        digitViews[i].setImage_(images[ch]);
        digitViews[i].setHidden_(false);
        loadedCount++;
      }
    }
    if (!images[":"]) enqueue(":");
    if (images[":"] && colonView) {
      colonView.setImage_(images[":"]);
      colonView.setHidden_(false);
      colonView.setAlpha_((now.getSeconds() % 2 === 0) ? 1.0 : 0.2);
    }

    if (loadedCount === 4) {
      if (textClockLabel) textClockLabel.setHidden_(true);
      if (hideSystem && !systemHidden) {
        const sys = getSystemClockViews();
        for (let i = 0; i < sys.length; i++) {
          try { sys[i].setAlpha_(0); sys[i].setHidden_(true); } catch (e) {}
        }
        systemHidden = true;
      }
    } else {
      if (textClockLabel) {
        textClockLabel.setHidden_(false);
        textClockLabel.setText_((use24h ? hh : hh) + ":" + mm);
      }
    }

    if (dateLabel && showDate) {
      const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
      const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      dateLabel.setText_(days[now.getDay()] + ", " + now.getDate() + ". " + months[now.getMonth()]);
    }

    pumpQueue();
  }

  updateTime();
  setInterval(updateTime, 500);
})();
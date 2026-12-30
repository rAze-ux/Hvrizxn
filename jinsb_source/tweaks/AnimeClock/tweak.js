// @name Anime Clock
// @id hvrizxn.animeclock
// @version 2.0.0
// @author rAze-ux

(() => {
  function getPref(key, def) {
    try { if (typeof pref === "function") { const v = pref(key); if (v !== undefined && v !== null) return v; } } catch (e) {}
    return def;
  }

  if (!getPref("enabled", true)) return;
  if (typeof device === "undefined") return;

  const showDate = !!getPref("showDate", true);
  const use24h = !!getPref("use24h", true);
  const digitSize = Number(getPref("digitSize", 68)) || 68;
  const posY = Number(getPref("posY", 170)) || 170;

  const BASES_ANIMATED = [
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated"
  ];
  const BASES_STATIC = [
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static"
  ];

  const images = {};
  const failed = {};
  const loadQueue = [];
  let loading = false;
  const TAG = 0x414E494D;

  function tryLoadURL(urlStr) {
    try {
      const url = cls("NSURL").URLWithString_(urlStr);
      if (!url) return null;
      const data = cls("NSData").dataWithContentsOfURL_(url);
      if (!data) return null;
      const img = cls("UIImage").imageWithData_(data);
      return img || null;
    } catch (e) { return null; }
  }

  function loadCharNow(ch) {
    if (images[ch] || failed[ch]) return images[ch] || null;
    const extA = (ch === ":") ? "colon.gif" : (ch + ".gif");
    const extS = (ch === ":") ? "colon.png" : (ch + ".png");

    for (let i = 0; i < BASES_ANIMATED.length; i++) {
      const img = tryLoadURL(BASES_ANIMATED[i] + "/" + extA);
      if (img) { images[ch] = img; return img; }
    }
    for (let i = 0; i < BASES_STATIC.length; i++) {
      const img = tryLoadURL(BASES_STATIC[i] + "/" + extS);
      if (img) { images[ch] = img; return img; }
    }
    failed[ch] = true;
    return null;
  }

  function enqueueLoad(ch) {
    if (images[ch] || failed[ch]) return;
    if (loadQueue.indexOf(ch) >= 0) return;
    loadQueue.push(ch);
    pumpQueue();
  }

  function pumpQueue() {
    if (loading || loadQueue.length === 0) return;
    loading = true;
    const ch = loadQueue.shift();
    setTimeout(() => {
      try { loadCharNow(ch); } catch (e) { log("AnimeClock load err: " + e); }
      loading = false;
      pumpQueue();
    }, 120);
  }

  function getLockParent() {
    try {
      const dvs = views("SBFLockScreenDateView");
      if (dvs && dvs.length) {
        const dv = dvs[0];
        try { dv.setAlpha_(0); } catch (e) {}
        const sup = dv.superview ? dv.superview() : null;
        if (sup) return sup;
      }
      const pViews = views("CSProminentTimeView");
      if (pViews && pViews.length) {
        const pv = pViews[0];
        try { pv.setHidden_(true); } catch (e) {}
        const sup2 = pv.superview ? pv.superview() : null;
        if (sup2) return sup2;
      }
      const wins = views("SBCoverSheetWindow");
      if (wins && wins.length) return wins[0];
    } catch (e) {}
    return null;
  }

  let container = null;
  let dateLabel = null;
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
      if (!digitViews[i]) continue;
      digitViews[i].setFrame_([x, posY, digitSize, digitSize]);
      x += digitSize + gap;
      if (i === 1) {
        if (colonView) colonView.setFrame_([x, posY, colonW, digitSize]);
        x += colonW + gap;
      }
    }
    if (dateLabel) {
      dateLabel.setFrame_([cx - 160, posY - Math.round(digitSize * 0.55), 320, 30]);
    }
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

    for (let i = 0; i < 4; i++) {
      digitViews[i] = cls("UIImageView").alloc().init();
      digitViews[i].setBackgroundColor_(cls("UIColor").clearColor());
      container.addSubview_(digitViews[i]);
    }

    colonView = cls("UIImageView").alloc().init();
    colonView.setBackgroundColor_(cls("UIColor").clearColor());
    container.addSubview_(colonView);

    parent.addSubview_(container);
    applyLayout();
  }

  function updateTime() {
    const parent = getLockParent();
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

    for (let i = 0; i < 4; i++) {
      const ch = chars[i];
      if (!images[ch]) enqueueLoad(ch);
      if (images[ch] && digitViews[i]) digitViews[i].setImage_(images[ch]);
    }
    if (!images[":"]) enqueueLoad(":");
    if (images[":"] && colonView) {
      colonView.setImage_(images[":"]);
      colonView.setAlpha_((now.getSeconds() % 2 === 0) ? 1.0 : 0.2);
    }

    if (dateLabel && showDate) {
      const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
      const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      dateLabel.setText_(days[now.getDay()] + ", " + now.getDate() + ". " + months[now.getMonth()]);
    }
  }

  updateTime();
  setInterval(updateTime, 500);
})();
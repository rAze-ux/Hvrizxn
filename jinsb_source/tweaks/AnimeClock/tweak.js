(() => {
  function P(k, d) {
    try { if (typeof pref === "function") { const v = pref(k); if (v !== undefined && v !== null) return v; } } catch (e) {}
    return d;
  }
  if (!P("enabled", true) || typeof device === "undefined") return;

  const hideSystem = !!P("hideSystem", false);
  const showDate = !!P("showDate", true);
  const digitSize = Number(P("digitSize", 68)) || 68;
  const posY = Number(P("posY", 190)) || 190;
  const TAG = 0x414E494D;

  const BASES = [
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static"
  ];

  const imgs = {}, failed = {};
  let container = null, dateLabel = null, textLabel = null, colonView = null;
  const digitViews = [null, null, null, null];

  function loadOne(ch) {
    if (imgs[ch] || failed[ch]) return;
    const gif = ch === ":" ? "colon.gif" : ch + ".gif";
    const png = ch === ":" ? "colon.png" : ch + ".png";
    for (let i = 0; i < BASES.length; i++) {
      const urlStr = BASES[i] + "/" + (i >= 2 ? png : gif);
      try {
        const url = cls("NSURL").URLWithString_(urlStr);
        if (!url) continue;
        const data = cls("NSData").dataWithContentsOfURL_(url);
        if (!data) continue;
        const img = cls("UIImage").imageWithData_(data);
        if (img) { imgs[ch] = img; log("AnimeClock load ok: " + ch + " base " + i); return; }
      } catch (e) { log("AnimeClock load err " + ch + ": " + e); }
    }
    failed[ch] = true;
    log("AnimeClock load fail: " + ch);
  }

  function getSystemViews() {
    const out = [];
    try { const a = views("SBFLockScreenDateView"); if (a && a.length) for (let i=0;i<a.length;i++) out.push(a[i]); } catch (e) {}
    try { const b = views("CSProminentTimeView"); if (b && b.length) for (let i=0;i<b.length;i++) out.push(b[i]); } catch (e) {}
    return out;
  }

  function getParent() {
    const sys = getSystemViews();
    for (let i = 0; i < sys.length; i++) {
      try { const s = sys[i].superview ? sys[i].superview() : null; if (s) return s; } catch (e) {}
    }
    try { const w = views("SBCoverSheetWindow"); if (w && w.length) return w[0]; } catch (e) {}
    try {
      const app = cls("UIApplication").sharedApplication();
      const kw = app.keyWindow ? app.keyWindow() : null;
      if (kw) return kw;
      const wins = app.windows();
      if (wins && wins.count() > 0) return wins.objectAtIndex_(0);
    } catch (e) {}
    return null;
  }

  function createUI(parent) {
    try { const old = parent.viewWithTag_(TAG); if (old) old.removeFromSuperview(); } catch (e) {}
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
    textLabel = cls("UILabel").alloc().init();
    textLabel.setBackgroundColor_(cls("UIColor").clearColor());
    textLabel.setTextColor_(cls("UIColor").whiteColor());
    textLabel.setTextAlignment_(1);
    textLabel.setFont_(cls("UIFont").boldSystemFontOfSize_(digitSize));
    container.addSubview_(textLabel);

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
    const cx = device.width / 2;
    const gap = Math.round(digitSize * 0.08);
    const colW = Math.round(digitSize * 0.35);
    const totalW = 4 * digitSize + 2 * gap + colW + 2 * gap;
    let x = cx - totalW / 2;
    for (let i = 0; i < 4; i++) {
      digitViews[i].setFrame_([x, posY, digitSize, digitSize]);
      x += digitSize + gap;
      if (i === 1) { colonView.setFrame_([x, posY, colW, digitSize]); x += colW + gap; }
    }
    textLabel.setFrame_([cx - 160, posY, 320, digitSize + 10]);
    if (dateLabel) dateLabel.setFrame_([cx - 160, posY - Math.round(digitSize * 0.55), 320, 30]);
  }

  function tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const chars = [hh[0], hh[1], mm[0], mm[1]];

    const all = [chars[0], chars[1], chars[2], chars[3], ":"];
    for (let i = 0; i < all.length; i++) {
      if (!imgs[all[i]] && !failed[all[i]]) { loadOne(all[i]); break; }
    }

    const parent = getParent();
    if (!parent) return;
    if (!container || !parent.viewWithTag_(TAG)) createUI(parent);

    let loaded = 0;
    for (let i = 0; i < 4; i++) {
      const ch = chars[i];
      if (imgs[ch]) { digitViews[i].setImage_(imgs[ch]); digitViews[i].setHidden_(false); loaded++; }
    }
    if (imgs[":"]) {
      colonView.setImage_(imgs[":"]);
      colonView.setHidden_(false);
      colonView.setAlpha_((now.getSeconds() % 2 === 0) ? 1.0 : 0.2);
    }

    if (loaded === 4) {
      textLabel.setHidden_(true);
      if (hideSystem) {
        const sys = getSystemViews();
        for (let i = 0; i < sys.length; i++) {
          try { sys[i].setAlpha_(0); sys[i].setHidden_(true); } catch (e) {}
        }
      }
    } else {
      textLabel.setHidden_(false);
      textLabel.setText_(hh + ":" + mm);
    }

    if (dateLabel && showDate) {
      const d = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
      const m = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      dateLabel.setText_(d[now.getDay()] + ", " + now.getDate() + ". " + m[now.getMonth()]);
    }
  }

  tick();
  setInterval(tick, 500);
})();
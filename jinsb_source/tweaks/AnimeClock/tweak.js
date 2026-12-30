(() => {
  function P(k, d) {
    try { if (typeof pref === "function") { const v = pref(k); if (v !== undefined && v !== null) return v; } } catch (e) {}
    return d;
  }
  if (!P("enabled", true) || typeof device === "undefined") return;

  const hideSystem = !!P("hideSystem", true);
  const showDate = !!P("showDate", true);
  const digitSize = Number(P("digitSize", 86)) || 86;
  const posY = Number(P("posY", 180)) || 180;
  const TAG = 0x414E494D;

  const BASES = [
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/static"
  ];

  const imgs = {}, failed = {}, queue = ["0","1","2","3","4","5","6","7","8","9",":"];
  let container = null, dateLabel = null, textLabel = null, colonView = null;
  const digitViews = [null, null, null, null];
  let systemHidden = false;
  let lastTick = 0;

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
        let img = null;
        try { img = cls("UIImage").animatedImageWithData_(data); } catch (e) {}
        if (!img) {
          try { img = cls("UIImage").imageWithData_(data); } catch (e) {}
        }
        if (img) {
          imgs[ch] = img;
          log("AnimeClock load ok: " + ch + " base " + i);
          return;
        }
      } catch (e) {
        log("AnimeClock load err " + ch + ": " + e);
      }
    }
    failed[ch] = true;
    log("AnimeClock load fail: " + ch);
  }

  function getSystemViews() {
    const out = [];
    const names = [
      "SBFLockScreenDateView",
      "SBFLockScreenClockView",
      "CSProminentTimeView",
      "CSProminentDisplayView",
      "CSProminentViewController"
    ];
    for (let n = 0; n < names.length; n++) {
      try {
        const arr = views(names[n]);
        if (arr && arr.length) {
          for (let i = 0; i < arr.length; i++) out.push(arr[i]);
        }
      } catch (e) {}
    }
    return out;
  }

  function hideSystemViews() {
    if (!hideSystem) return;
    const sys = getSystemViews();
    for (let i = 0; i < sys.length; i++) {
      try {
        sys[i].setAlpha_(0);
        sys[i].setHidden_(true);
      } catch (e) {}
    }
    systemHidden = true;
  }

  function getParent() {
    const sys = getSystemViews();
    for (let i = 0; i < sys.length; i++) {
      try {
        const s = sys[i].superview ? sys[i].superview() : null;
        if (s) return s;
      } catch (e) {}
    }
    try {
      const w = views("SBCoverSheetWindow");
      if (w && w.length) return w[0];
    } catch (e) {}
    try {
      const app = cls("UIApplication").sharedApplication();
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
    try { parent.bringSubviewToFront_(container); } catch (e) {}

    const cx = device.width / 2;
    const gap = Math.round(digitSize * 0.08);
    const colW = Math.round(digitSize * 0.35);
    const totalW = 4 * digitSize + 2 * gap + colW + 2 * gap;
    let x = cx - totalW / 2;
    for (let i = 0; i < 4; i++) {
      digitViews[i].setFrame_([x, posY, digitSize, digitSize]);
      x += digitSize + gap;
      if (i === 1) {
        colonView.setFrame_([x, posY, colW, digitSize]);
        x += colW + gap;
      }
    }
    textLabel.setFrame_([cx - 160, posY, 320, digitSize + 10]);
    if (dateLabel) {
      dateLabel.setFrame_([cx - 160, posY - Math.round(digitSize * 0.55), 320, 30]);
    }
  }

  function pumpOne() {
    if (!queue.length) return;
    const ch = queue.shift();
    try { loadOne(ch); } catch (e) { log("AnimeClock pump err: " + e); }
  }

  function tick() {
    const nowMs = Date.now();
    if (nowMs - lastTick < 200) return;
    lastTick = nowMs;

    pumpOne();

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const chars = [hh[0], hh[1], mm[0], mm[1]];

    const parent = getParent();
    if (!parent) return;
    if (!container || !parent.viewWithTag_(TAG)) createUI(parent);

    if (hideSystem && !systemHidden) hideSystemViews();

    let loaded = 0;
    for (let i = 0; i < 4; i++) {
      const ch = chars[i];
      if (imgs[ch]) {
        digitViews[i].setImage_(imgs[ch]);
        digitViews[i].setHidden_(false);
        loaded++;
      }
    }
    if (imgs[":"]) {
      colonView.setImage_(imgs[":"]);
      colonView.setHidden_(false);
      colonView.setAlpha_((now.getSeconds() % 2 === 0) ? 1.0 : 0.2);
    }

    if (loaded === 4 && imgs[":"]) {
      textLabel.setHidden_(true);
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

  if (typeof every === "function") {
    every(500, function() { tick(); });
  }

  function safeHook(clsName, selName, cb) {
    try {
      const c = cls(clsName);
      if (!c) return;
      hook(clsName, selName, function(self, orig) {
        let res;
        try { res = orig(); } catch (e) {}
        try { cb(self, res); } catch (e) {}
        return res;
      });
    } catch (e) {}
  }

  safeHook("SpringBoard", "_updateClock", tick);
  safeHook("SpringBoard", "updateClock", tick);
  safeHook("SBLockScreenManager", "_updateClock", tick);
  safeHook("SBFLockScreenDateView", "setTime:", tick);
  safeHook("SBFLockScreenDateView", "setDate:", tick);
  safeHook("CSProminentTimeView", "setTime:", tick);
  safeHook("CSProminentDisplayView", "setTime:", tick);
})();
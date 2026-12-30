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

  const BASES_GIF = [
    "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated"
  ];

  const imgs = {}, failed = {};
  const CHARS = ["0","1","2","3","4","5","6","7","8","9",":"];
  let container = null, dateLabel = null, colonView = null;
  const digitViews = [null, null, null, null];
  let lastHHMM = "";
  let lastSecParity = -1;
  let loadedAll = false;

  function loadOne(ch) {
    if (imgs[ch] || failed[ch]) return;
    const file = ch === ":" ? "colon.gif" : ch + ".gif";
    for (let i = 0; i < BASES_GIF.length; i++) {
      const urlStr = BASES_GIF[i] + "/" + file;
      try {
        const url = cls("NSURL").URLWithString_(urlStr);
        if (!url) continue;
        const data = cls("NSData").dataWithContentsOfURL_(url);
        if (!data) continue;
        const img = cls("UIImage").imageWithData_(data);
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

  function loadAllOnce() {
    if (loadedAll) return;
    loadedAll = true;
    for (let i = 0; i < CHARS.length; i++) loadOne(CHARS[i]);
  }

  function getSystemViews() {
    const out = [];
    const names = [
      "CSProminentDisplayView",
      "SBFLockScreenDateView",
      "SBFLockScreenClockView",
      "CSProminentTimeView",
      "CSProminentClockView"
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

  function hideViewAndLabels(v, depth) {
    if (!v || depth > 4) return;
    try { v.setAlpha_(0); v.setHidden_(true); } catch (e) {}
    try {
      const subs = v.subviews();
      const n = subs ? subs.count() : 0;
      for (let i = 0; i < n; i++) hideViewAndLabels(subs.objectAtIndex_(i), depth + 1);
    } catch (e) {}
  }

  function hideSystemViews() {
    if (!hideSystem) return;
    const sys = getSystemViews();
    for (let i = 0; i < sys.length; i++) {
      hideViewAndLabels(sys[i], 0);
    }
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
    if (dateLabel) {
      dateLabel.setFrame_([cx - 160, posY - Math.round(digitSize * 0.55), 320, 30]);
    }
  }

  function tick() {
    const parent = getParent();
    if (!parent) return;
    if (!container || !parent.viewWithTag_(TAG)) createUI(parent);

    hideSystemViews();

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const hhmm = hh + ":" + mm;
    const chars = [hh[0], hh[1], mm[0], mm[1]];

    if (hhmm !== lastHHMM) {
      lastHHMM = hhmm;
      for (let i = 0; i < 4; i++) {
        const img = imgs[chars[i]];
        if (img) {
          digitViews[i].setImage_(img);
          digitViews[i].setHidden_(false);
        }
      }
      if (dateLabel && showDate) {
        const d = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
        const m = ["January","February","March","April","May","June","July","August","September","October","November","December"];
        dateLabel.setText_(d[now.getDay()] + ", " + now.getDate() + ". " + m[now.getMonth()]);
      }
    }

    const secParity = now.getSeconds() % 2;
    if (secParity !== lastSecParity) {
      lastSecParity = secParity;
      const cimg = imgs[":"];
      if (cimg) {
        colonView.setImage_(cimg);
        colonView.setHidden_(false);
        colonView.setAlpha_(secParity === 0 ? 1.0 : 0.25);
      }
    }
  }

  loadAllOnce();
  tick();

  if (typeof every === "function") {
    every(1000, function() { tick(); });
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

  safeHook("SBFLockScreenDateView", "setDate:", function(self) {
    if (hideSystem) hideViewAndLabels(self, 0);
    tick();
  });
  safeHook("SBFLockScreenDateView", "setTime:", function(self) {
    if (hideSystem) hideViewAndLabels(self, 0);
    tick();
  });
  safeHook("CSProminentDisplayView", "setTime:", function(self) {
    if (hideSystem) hideViewAndLabels(self, 0);
    tick();
  });
  safeHook("CSProminentDisplayView", "layoutSubviews", function(self) {
    if (hideSystem) hideViewAndLabels(self, 0);
    tick();
  });
})();
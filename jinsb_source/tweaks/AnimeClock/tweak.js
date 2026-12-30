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
    "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated"
  ];

  const imgs = {}, failed = {};
  const ALL_CHARS = ["0","1","2","3","4","5","6","7","8","9",":"];
  let container = null, dateLabel = null, colonView = null;
  const digitViews = [null, null, null, null];
  let lastHHMM = "";
  let lastSecParity = -1;
  let uiParent = null;
  let uiCreated = false;
  let sysViewsCached = null;

  function loadOne(ch) {
    if (imgs[ch] || failed[ch]) return;
    const file = ch === ":" ? "colon.gif" : ch + ".gif";
    for (let i = 0; i < BASES.length; i++) {
      try {
        const url = cls("NSURL").URLWithString_(BASES[i] + "/" + file);
        if (!url) continue;
        const data = cls("NSData").dataWithContentsOfURL_(url);
        if (!data) continue;
        const img = cls("UIImage").imageWithData_(data);
        if (img) {
          imgs[ch] = img;
          log("AnimeClock ok " + ch);
          return;
        }
      } catch (e) {}
    }
    failed[ch] = true;
  }

  function collectSystemViews() {
    const out = [];
    const names = ["SBFLockScreenDateView", "CSProminentDisplayView", "CSProminentTimeView", "SBFLockScreenClockView"];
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

  function hideSystemOnce() {
    if (!hideSystem || sysViewsCached) return;
    sysViewsCached = collectSystemViews();
    for (let i = 0; i < sysViewsCached.length; i++) {
      const v = sysViewsCached[i];
      if (uiParent) {
        try { if (v.isEqual_(uiParent)) continue; } catch (e) {}
      }
      try { v.setAlpha_(0); v.setHidden_(true); } catch (e) {}
    }
  }

  function createUI(parent) {
    uiParent = parent;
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
      if (i === 1) { colonView.setFrame_([x, posY, colW, digitSize]); x += colW + gap; }
    }
    if (dateLabel) dateLabel.setFrame_([cx - 160, posY - Math.round(digitSize * 0.55), 320, 30]);

    hideSystemOnce();
    uiCreated = true;
  }

  function updateUI() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const hhmm = hh + ":" + mm;
    const chars = [hh[0], hh[1], mm[0], mm[1]];

    if (!uiCreated) {
      let ready = !!imgs[":"];
      for (let i = 0; i < 4; i++) if (!imgs[chars[i]]) ready = false;
      if (!ready) return;

      const sys = collectSystemViews();
      let parent = null;
      for (let i = 0; i < sys.length; i++) {
        try { const s = sys[i].superview ? sys[i].superview() : null; if (s) { parent = s; break; } } catch (e) {}
      }
      if (!parent) {
        try { const w = views("SBCoverSheetWindow"); if (w && w.length) parent = w[0]; } catch (e) {}
      }
      if (!parent) return;
      createUI(parent);
    }

    if (hhmm !== lastHHMM) {
      lastHHMM = hhmm;
      for (let i = 0; i < 4; i++) {
        const img = imgs[chars[i]];
        if (img) { digitViews[i].setImage_(img); digitViews[i].setHidden_(false); }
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

  function tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const chars = [hh[0], hh[1], mm[0], mm[1]];

    if (!uiCreated) {
      let toLoad = null;
      for (let i = 0; i < chars.length; i++) {
        if (!imgs[chars[i]] && !failed[chars[i]]) { toLoad = chars[i]; break; }
      }
      if (!toLoad && !imgs[":"] && !failed[":"]) toLoad = ":";
      if (!toLoad) {
        for (let i = 0; i < ALL_CHARS.length; i++) {
          if (!imgs[ALL_CHARS[i]] && !failed[ALL_CHARS[i]]) { toLoad = ALL_CHARS[i]; break; }
        }
      }
      if (toLoad) loadOne(toLoad);
    }

    updateUI();
  }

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
    if (hideSystem) {
      try { self.setAlpha_(0); self.setHidden_(true); } catch (e) {}
    }
    if (uiParent && container) {
      try { uiParent.bringSubviewToFront_(container); } catch (e) {}
    }
  });
})();
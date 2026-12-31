(() => {
  function P(k, d) {
    try { if (typeof pref === "function") { const v = pref(k); if (v !== undefined && v !== null) return v; } } catch (e) {}
    return d;
  }
  if (!P("enabled", true) || typeof device === "undefined") return;

  const hideSystem = !!P("hideSystem", true);
  const showDate = !!P("showDate", true);
  let digitSize = Number(P("digitSize", 86)) || 86;
  const posY = Number(P("posY", 300)) || 300;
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
  let uiParent = null;
  let uiCreated = false;
  let sysLogged = false;
  let lastTickAt = 0;
  let driverMode = "none";
  let usePSLoop = false;
  let marker = null;
  let displayLink = null;

  function log2(m) { try { log("AnimeClock " + m); } catch (e) {} }

  function loadOne(ch) {
    if (imgs[ch] || failed[ch]) return !!imgs[ch];
    const file = ch === ":" ? "colon.gif" : ch + ".gif";
    for (let i = 0; i < BASES.length; i++) {
      try {
        const url = cls("NSURL").URLWithString_(BASES[i] + "/" + file);
        if (!url) continue;
        const data = cls("NSData").dataWithContentsOfURL_(url);
        if (!data) continue;
        const img = cls("UIImage").imageWithData_(data);
        if (img) { imgs[ch] = img; return true; }
      } catch (e) {}
    }
    failed[ch] = true;
    log2("fail " + ch);
    return false;
  }

  function ensureNeeded(chars) {
    let ok = true;
    for (let i = 0; i < chars.length; i++) {
      if (!imgs[chars[i]] && !loadOne(chars[i])) ok = false;
    }
    return ok;
  }

  function collectSystemViews() {
    const out = [];
    const names = [
      "SBFLockScreenDateView", "SBFLockScreenTimeView",
      "SBDLockScreenDigitalClockView",
      "CSProminentDisplayView", "CSProminentTimeView"
    ];
    for (let n = 0; n < names.length; n++) {
      try {
        const arr = views(names[n]);
        if (arr && arr.length) for (let i = 0; i < arr.length; i++) out.push(arr[i]);
      } catch (e) {}
    }
    return out;
  }

  function hideRec(v, depth) {
    if (!v || depth > 3) return;
    if (container && v.isEqual_(container)) return;
    try { v.setAlpha_(0); v.setHidden_(true); } catch (e) {}
    try {
      const subs = v.subviews();
      const n = subs ? subs.count() : 0;
      for (let i = 0; i < n; i++) hideRec(subs.objectAtIndex_(i), depth + 1);
    } catch (e) {}
  }

  function rehideSystem() {
    if (!hideSystem) return;
    const sys = collectSystemViews();
    if (!sysLogged) { sysLogged = true; log2("sys views: " + sys.length); }
    for (let i = 0; i < sys.length; i++) hideRec(sys[i], 0);
  }

  function findParent() {
    const sys = collectSystemViews();
    for (let i = 0; i < sys.length; i++) {
      try { const s = sys[i].superview ? sys[i].superview() : null; if (s) return s; } catch (e) {}
    }
    try { const w = views("SBCoverSheetWindow"); if (w && w.length) return w[0]; } catch (e) {}
    return null;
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

    // Подгоняем размер под ширину экрана
    const maxW = Math.round(device.width * 0.94);
    let ds = digitSize, gap, colW, totalW;
    for (;;) {
      gap = Math.max(2, Math.round(ds * 0.06));
      colW = Math.round(ds * 0.30);
      totalW = 4 * ds + 2 * gap + colW + 2 * gap;
      if (totalW <= maxW || ds <= 30) break;
      ds -= 2;
    }

    const cx = device.width / 2;
    let x = cx - totalW / 2;
    for (let i = 0; i < 4; i++) {
      digitViews[i].setFrame_([x, posY, ds, ds]);
      x += ds + gap;
      if (i === 1) { colonView.setFrame_([x, posY, colW, ds]); x += colW + gap; }
    }
    if (dateLabel) dateLabel.setFrame_([cx - 160, posY - Math.round(ds * 0.55), 320, 30]);

    const cimg = imgs[":"];
    if (cimg) { colonView.setImage_(cimg); colonView.setHidden_(false); colonView.setAlpha_(1.0); }

    uiCreated = true;
    rehideSystem();
    try { parent.bringSubviewToFront_(container); } catch (e) {}
    log2("ui created, digit=" + ds);
  }

  function updateClock(force) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const hhmm = hh + mm;

    if (!force && uiCreated && hhmm === lastHHMM) return;
    lastHHMM = hhmm;

    const chars = [hh[0], hh[1], mm[0], mm[1]];

    if (!uiCreated) {
      if (!ensureNeeded(chars)) return;
      const parent = findParent();
      if (!parent) return;
      createUI(parent);
    }

    for (let i = 0; i < 4; i++) {
      const img = imgs[chars[i]];
      if (img) { digitViews[i].setImage_(img); digitViews[i].setHidden_(false); }
    }

    if (dateLabel && showDate) {
      const d = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
      const m = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      dateLabel.setText_(d[now.getDay()] + ", " + now.getDate() + ". " + m[now.getMonth()]);
    }

    rehideSystem();
    if (uiParent && container) { try { uiParent.bringSubviewToFront_(container); } catch (e) {} }
  }

  function safeHook(clsName, selName, cb) {
    try {
      if (!cls(clsName)) return;
      hook(clsName, selName, function(self, orig) {
        let res;
        try { res = orig(); } catch (e) {}
        try { cb(self, res); } catch (e) {}
        return res;
      });
    } catch (e) {}
  }

  // ===== Хук на системные часы: мгновенное обновление при пересоздании локскрина =====
  safeHook("SBFLockScreenDateView", "setDate:", function(self) {
    updateClock(false);
  });

  // ===== Посекундный драйвер (свой таймер из маркер-вью + хука) =====
  function driverTick() {
    const t = Date.now();
    if (t - lastTickAt < 900) return;
    lastTickAt = t;
    updateClock(false);
  }

  function startDriver() {
    try {
      marker = cls("UIProgressView").alloc().initWithFrame_([0, 0, 1, 1]);
      if (marker) marker.setTag_(TAG);
    } catch (e) { marker = null; }

    safeHook("UIProgressView", "setProgress:", function(self) {
      if (!self || self.tag() !== TAG) return;
      driverTick();
      if (usePSLoop && marker) {
        try { marker.performSelector_withObject_afterDelay_("setProgress:", null, 1); }
        catch (e) { usePSLoop = false; }
      }
    });

    if (!marker) { log2("driver: none (no marker)"); return; }

    // Попытка 1: CADisplayLink на 1 fps (работает, если у потока есть runloop)
    try {
      displayLink = cls("CADisplayLink").displayLinkWithTarget_selector_(marker, "setProgress:");
      if (displayLink) {
        try { displayLink.setPreferredFramesPerSecond_(1); } catch (e) {}
        displayLink.addToRunLoop_forMode_(cls("NSRunLoop").currentRunLoop(), "kCFRunLoopDefaultMode");
        driverMode = "displayLink";
      }
    } catch (e) { log2("displayLink fail " + e); }

    // Попытка 2: NSTimer target-action
    if (driverMode === "none") {
      try {
        const tmr = cls("NSTimer").scheduledTimerWithTimeInterval_target_selector_userInfo_repeats_(1, marker, "setProgress:", null, true);
        if (tmr) driverMode = "nstimer";
      } catch (e) { log2("nstimer fail " + e); }
    }

    // Попытка 3: performSelector-цикл
    if (driverMode === "none") {
      try {
        usePSLoop = true;
        marker.performSelector_withObject_afterDelay_("setProgress:", null, 1);
        driverMode = "performSelector";
      } catch (e) { usePSLoop = false; log2("performSelector fail " + e); }
    }

    log2("driver: " + driverMode);
  }

  // Первичная попытка отрисовки
  updateClock(true);

  // Догружаем остальные GIF (один раз, при инжекте)
  for (let i = 0; i < ALL_CHARS.length; i++) loadOne(ALL_CHARS[i]);

  startDriver();
})();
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
  let lastSecParity = -1;
  let lastTickAt = 0;
  let lastRehideAt = 0;
  let uiParent = null;
  let uiCreated = false;
  let driverMode = "none";
  let psPending = false;
  let seed = null;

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
    if (!imgs[":"] && !loadOne(":")) ok = false;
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

  function rehideSystem(minInterval) {
    if (!hideSystem) return;
    const now = Date.now();
    if (minInterval && now - lastRehideAt < minInterval) return;
    lastRehideAt = now;
    const sys = collectSystemViews();
    if (lastRehideAt < 2000) log2("sys views found: " + sys.length);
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

    // Подгоняем размер под ширину экрана, чтобы 4-я цифра не уезжала за край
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

    uiCreated = true;
    rehideSystem(0);
    try { parent.bringSubviewToFront_(container); } catch (e) {}
    log2("ui created, digit=" + ds);
  }

  function drawTime(force) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const hhmm = hh + ":" + mm;

    if (!uiCreated) {
      if (!ensureNeeded([hh[0], hh[1], mm[0], mm[1]])) return;
      const parent = findParent();
      if (!parent) return;
      createUI(parent);
    }

    const t = Date.now();
    const minuteChanged = hhmm !== lastHHMM;
    if (force || minuteChanged || t - lastTickAt > 400) {
      lastTickAt = t;
      if (force || minuteChanged) lastHHMM = hhmm;
      for (let i = 0; i < 4; i++) {
        const img = imgs[hhmm[i]];
        if (img) { digitViews[i].setImage_(img); digitViews[i].setHidden_(false); }
      }
      if (dateLabel && showDate) {
        const d = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
        const m = ["January","February","March","April","May","June","July","August","September","October","November","December"];
        dateLabel.setText_(d[now.getDay()] + ", " + now.getDate() + ". " + m[now.getMonth()]);
      }
      if (minuteChanged) rehideSystem(0); else rehideSystem(5000);
    }

    const cimg = imgs[":"];
    if (cimg) {
      colonView.setImage_(cimg);
      colonView.setHidden_(false);
      if (driverMode !== "none") {
        const secParity = Math.floor(now.getSeconds() / 2);
        if (force || secParity !== lastSecParity) {
          lastSecParity = secParity;
          colonView.setAlpha_(secParity === 0 ? 1.0 : 0.25);
        }
      } else {
        colonView.setAlpha_(1.0);
      }
    }
  }

  function tick() {
    drawTime(false);
    for (let i = 0; i < ALL_CHARS.length; i++) {
      const ch = ALL_CHARS[i];
      if (!imgs[ch] && !failed[ch]) { loadOne(ch); break; }
    }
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

  // ===== 1. ХУКИ СНАЧАЛА (в 4.0.0 они не успевали ставиться) =====
  safeHook("SBFLockScreenDateView", "setDate:", function(self) {
    rehideSystem(0);
    if (uiParent && container) { try { uiParent.bringSubviewToFront_(container); } catch (e) {} }
    drawTime(false);
  });

  // ===== 2. Первичная отрисовка =====
  drawTime(true);

  // ===== 3. Догружаем остальные GIF сразу (best effort) =====
  for (let i = 0; i < ALL_CHARS.length; i++) loadOne(ALL_CHARS[i]);

  // ===== 4. Посекундный драйвер — что-нибудь из этого точно сработает =====
  try {
    if (typeof setInterval === "function") {
      setInterval(function() { try { tick(); } catch (e) {} }, 1000);
      driverMode = "setInterval";
    } else if (typeof setTimeout === "function") {
      const loop = function() { try { tick(); } catch (e) {} setTimeout(loop, 1000); };
      setTimeout(loop, 1000);
      driverMode = "setTimeout";
    }
  } catch (e) {}

  if (driverMode === "none") {
    try {
      const tmr = cls("NSTimer").scheduledTimerWithTimeInterval_repeats_block_(1, true, function() {
        try { tick(); } catch (e) {}
      });
      if (tmr) driverMode = "nstimer";
    } catch (e) {}
  }

  if (driverMode === "none") {
    try {
      seed = cls("NSDate").date();
      function schedulePS() {
        if (psPending || !seed) return;
        psPending = true;
        try { seed.performSelector_withObject_afterDelay_("description", null, 1); }
        catch (e) { psPending = false; }
      }
      safeHook("NSDate", "description", function(self) {
        psPending = false;
        try { tick(); } catch (e) {}
        try { schedulePS(); } catch (e) {}
      });
      schedulePS();
      if (psPending) driverMode = "performSelector";
    } catch (e) { log2("driver fail " + e); }
  }

  log2("driver: " + driverMode);
})();
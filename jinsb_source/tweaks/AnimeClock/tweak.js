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

  // ===== Раскадровка GIF в чистом JS =====
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  function b64ToBytes(s) {
    const map = {};
    for (let i = 0; i < 64; i++) map[B64[i]] = i;
    const out = [];
    let buf = 0, bits = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "=") break;
      const v = map[c];
      if (v === undefined) continue;
      buf = (buf << 6) | v;
      bits += 6;
      if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xFF); }
    }
    return out;
  }

  function bytesToB64(arr) {
    let out = "";
    for (let i = 0; i < arr.length; i += 3) {
      const a = arr[i], b = arr[i + 1], c = arr[i + 2];
      out += B64[a >> 2];
      out += B64[((a & 3) << 4) | ((b === undefined ? 0 : b) >> 4)];
      if (b === undefined) { out += "=="; break; }
      out += B64[((b & 15) << 2) | ((c === undefined ? 0 : c) >> 6)];
      if (c === undefined) { out += "="; break; }
      out += B64[c & 63];
    }
    return out;
  }

  // Режет GIF на отдельные одно-кадровые GIF (без декодирования, только структура блоков)
  function parseGifFrames(bytes) {
    const n = bytes.length;
    if (n < 14 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) return null;
    let i = 13;
    const gctLen = (bytes[10] & 0x80) ? 3 * (2 << (bytes[10] & 7)) : 0;
    i += gctLen;
    const frames = [];
    let pendingGCE = null;
    while (i < n) {
      const b = bytes[i];
      if (b === 0x3B) break;
      if (b === 0x21) {
        const label = bytes[i + 1];
        if (label === 0xF9 && bytes[i + 2] >= 4) {
          pendingGCE = { packed: bytes[i + 3], delay: bytes[i + 4] | (bytes[i + 5] << 8) };
        }
        let j = i + 2;
        while (j < n && bytes[j] !== 0x00) j += 1 + bytes[j];
        if (j >= n) break;
        i = j + 1;
        continue;
      }
      if (b === 0x2C) {
        const idStart = i;
        const packed = bytes[i + 9];
        let lctLen = 0;
        if (packed & 0x80) lctLen = 3 * (2 << (packed & 7));
        let j = i + 10 + lctLen;
        if (j >= n) break;
        const minCode = bytes[j];
        j += 1;
        const dataStart = j;
        while (j < n && bytes[j] !== 0x00) j += 1 + bytes[j];
        if (j >= n) break;
        const dataEnd = j;
        j += 1;
        const gce = pendingGCE || { packed: 0, delay: 10 };
        pendingGCE = null;
        // Собираем самостоятельный одно-кадровый GIF
        const out = [];
        for (let k = 0; k < 13; k++) out.push(bytes[k]);      // header + screen descriptor
        for (let k = 0; k < gctLen; k++) out.push(bytes[13 + k]); // global color table
        out.push(0x21, 0xF9, 0x04, gce.packed, gce.delay & 0xFF, (gce.delay >> 8) & 0xFF, 0x00);
        for (let k = idStart; k < idStart + 10; k++) out.push(bytes[k]); // image descriptor
        for (let k = 0; k < lctLen; k++) out.push(bytes[idStart + 10 + k]); // local color table
        out.push(minCode);
        for (let k = dataStart; k < dataEnd; k++) out.push(bytes[k]); // LZW данные
        out.push(0x00, 0x3B);
        const delay = gce.delay > 0 ? gce.delay : 10;
        frames.push({ bytes: out, delay: delay });
        i = j;
        continue;
      }
      i++;
    }
    return frames;
  }

  // Превращает NSData с GIF в анимированный UIImage
  function makeAnimated(data, ch) {
    let base = null;
    try { base = cls("UIImage").imageWithData_(data); } catch (e) {}
    if (!base) return null;

    // Если система сама распознала анимацию — используем как есть
    let fr = null;
    try { fr = base.images ? base.images() : null; } catch (e) {}
    if (fr && fr.count && fr.count() > 1) {
      let d = 0.1;
      try { if (base.duration) d = base.duration() || 0.1; } catch (e) {}
      const a = cls("UIImage").animatedImageWithImages_duration_(fr, d);
      if (a) { log2("anim " + ch + " native"); return a; }
    }

    // Ручная раскадровка
    try {
      const b64 = data.base64EncodedStringWithOptions_(0);
      const bytes = b64ToBytes(b64);
      const frames = parseGifFrames(bytes);
      if (frames && frames.length > 1) {
        const arr = cls("NSMutableArray").arrayWithCapacity_(frames.length);
        let count = 0, ok = true;
        for (let i = 0; i < frames.length; i++) {
          const fdata = cls("NSData").alloc().initWithBase64EncodedString_options_(bytesToB64(frames[i].bytes), 0);
          const fimg = fdata ? cls("UIImage").imageWithData_(fdata) : null;
          if (!fimg) { ok = false; break; }
          // Повторяем кадр пропорционально его задержке (шаг 100 мс) — сохраняем ритм оригинала
          const reps = Math.max(1, Math.round(frames[i].delay / 10));
          for (let r = 0; r < reps; r++) { arr.addObject_(fimg); count++; }
        }
        if (ok && count > 1) {
          const anim = cls("UIImage").animatedImageWithImages_duration_(arr, count * 0.1);
          if (anim) { log2("anim " + ch + " frames=" + count); return anim; }
        }
      }
    } catch (e) { log2("split fail " + ch + " " + e); }

    return base; // фолбэк: статичный первый кадр
  }

  function loadOne(ch) {
    if (imgs[ch] || failed[ch]) return !!imgs[ch];
    const file = ch === ":" ? "colon.gif" : ch + ".gif";
    for (let i = 0; i < BASES.length; i++) {
      try {
        const url = cls("NSURL").URLWithString_(BASES[i] + "/" + file);
        if (!url) continue;
        const data = cls("NSData").dataWithContentsOfURL_(url);
        if (!data) continue;
        const img = makeAnimated(data, ch);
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

  safeHook("SBFLockScreenDateView", "setDate:", function(self) {
    updateClock(false);
  });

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

    try {
      displayLink = cls("CADisplayLink").displayLinkWithTarget_selector_(marker, "setProgress:");
      if (displayLink) {
        try { displayLink.setPreferredFramesPerSecond_(1); } catch (e) {}
        displayLink.addToRunLoop_forMode_(cls("NSRunLoop").currentRunLoop(), "kCFRunLoopDefaultMode");
        driverMode = "displayLink";
      }
    } catch (e) { log2("displayLink fail " + e); }

    if (driverMode === "none") {
      try {
        const tmr = cls("NSTimer").scheduledTimerWithTimeInterval_target_selector_userInfo_repeats_(1, marker, "setProgress:", null, true);
        if (tmr) driverMode = "nstimer";
      } catch (e) { log2("nstimer fail " + e); }
    }

    if (driverMode === "none") {
      try {
        usePSLoop = true;
        marker.performSelector_withObject_afterDelay_("setProgress:", null, 1);
        driverMode = "performSelector";
      } catch (e) { usePSLoop = false; log2("performSelector fail " + e); }
    }

    log2("driver: " + driverMode);
  }

  updateClock(true);

  for (let i = 0; i < ALL_CHARS.length; i++) loadOne(ALL_CHARS[i]);

  startDriver();
})();
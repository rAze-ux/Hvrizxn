// AnimeClock 5.0.3 - hybrid of two AniTime ports for jinsb (iOS 27):
//  - AniTime-Source 1.0.3 (urzex-cool): layout hooks, container-relative layout, after(0) scheduling,
//    every(1) minute timer, onPrefs/onSwitch, whenGone cleanup
//  - AnimeClock 4.4.0 (hvrizhn): in-JS GIF frame splitting, date label, prefs, stock-class sweep
// What the device log taught this version (iPhone18,2, iOS 26/27):
//  - the split GIFs were BROKEN: the graphic control extension was emitted one byte short
//    (the transparent-color index was dropped), so UIImage imageWithData: refused every frame.
//    All 4 GCE data bytes are now copied verbatim - the frames decode (verified with a real decoder);
//  - proxy objects are NOT stable between bridge calls: identity comparison never matches. Clock
//    bookkeeping is identity-free: our view is found with viewWithTag: and carries its id in
//    accessibilityLabel; the sweep protects a view simply by asking whether it contains our tag;
//  - the date view AND its CSProminentDisplayView are BOTH fullscreen (440x956): mounting there
//    put the clock mid-screen. The mount is now the biggest text-ish view near the top (the stock
//    time glyphs), and a fullscreen mount positions the clock at the stock clock's height;
//  - iOS 27 makes new date views constantly: entries are trimmed by count, never by window checks
//    (view.window was false on a live clock once - it froze the updates);
//  - a copied NSArray comes back as a plain JS array: images().count() never worked;
//  - no heavy work inside a hook (that is what watchdog-killed SpringBoard / respringed the device).
(() => {
  const TAG = 0x414E494D; // "ANIM"
  function say(m) { try { log("AnimeClock " + m); } catch (e) {} }

  // ---------------- prefs ----------------
  function P(k, d) {
    try { const v = pref(k); if (v !== undefined && v !== null && v !== "") return v; } catch (e) {}
    return d;
  }
  function asBool(v, d) {
    if (v === true || v === 1 || v === "1" || v === "true") return true;
    if (v === false || v === 0 || v === "0" || v === "false" || v === "") return false;
    return d;
  }
  function asNum(v, d) { const n = Number(v); return Number.isFinite(n) ? n : d; }

  const cfg = {};
  function readCfg() {
    cfg.enabled = asBool(P("enabled", true), true);
    cfg.pack = String(P("pack", "AniTime HD"));
    cfg.style = String(P("style", "Animated"));
    cfg.timeFmt = String(P("timeFormat", "24-Hour"));
    cfg.digitSize = Math.max(40, Math.min(140, asNum(P("digitSize", 100), 100)));
    cfg.yOffset = Math.max(-120, Math.min(120, asNum(P("yOffset", 0), 0)));
    cfg.hideSystem = asBool(P("hideSystem", true), true);
    cfg.showDate = asBool(P("showDate", true), true);
  }

  // ---------------- sprite sources ----------------
  const PACKS = {
    "AniTime HD": {
      bases: [
        "https://cdn.jsdelivr.net/gh/physmathdev/AniTime6@main/layout/Library/Application%20Support/AniTime6/animated",
        "https://cdn.jsdelivr.net/gh/tr3tol/FlexClock@main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated",
        "https://raw.githubusercontent.com/physmathdev/AniTime6/main/layout/Library/Application%20Support/AniTime6/animated",
        "https://raw.githubusercontent.com/tr3tol/FlexClock/main/layout/Library/Application%20Support/FlexClock/Packs/Anime.flexpack/animated"
      ],
      cache: "animeclock-hd-"
    },
    "AniTime SD": {
      bases: [
        "https://cdn.jsdelivr.net/gh/hidoxd/free-anitime-ios-18.5@main/Resources",
        "https://raw.githubusercontent.com/hidoxd/free-anitime-ios-18.5/main/Resources"
      ],
      cache: "animeclock-sd-"
    }
  };
  function packCfg() { return PACKS[cfg.pack] || PACKS["AniTime HD"]; }
  const CHARS = ["0","1","2","3","4","5","6","7","8","9","colon"];
  const CACHE_DIR = "/var/mobile/Library/Caches/";

  // ---------------- GIF frame splitting (from AnimeClock 4.4.0) ----------------
  const B64A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const B64MAP = {};
  for (let i = 0; i < 64; i++) B64MAP[B64A[i]] = i;

  function b64ToBytes(s) {
    const out = [];
    let buf = 0, bits = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charAt(i);
      if (c === "=") break;
      const v = B64MAP[c];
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
      out += B64A[a >> 2];
      out += B64A[((a & 3) << 4) | ((b === undefined ? 0 : b) >> 4)];
      if (b === undefined) { out += "=="; break; }
      out += B64A[((b & 15) << 2) | ((c === undefined ? 0 : c) >> 6)];
      if (c === undefined) { out += "="; break; }
      out += B64A[c & 63];
    }
    return out;
  }

  // Cuts a GIF into standalone single-frame GIFs (block structure only, no decoding)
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
          // all 4 GCE data bytes: flags, delay lo/hi, transparent color index
          // (dropping the 4th byte desynced the block and made the frame GIF undecodable)
          pendingGCE = { g: [bytes[i + 3], bytes[i + 4], bytes[i + 5], bytes[i + 6]],
                         delay: bytes[i + 4] | (bytes[i + 5] << 8) };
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
        const gce = pendingGCE || { g: [0, 10, 0, 0], delay: 10 };
        pendingGCE = null;
        const out = [];
        for (let k = 0; k < 13; k++) out.push(bytes[k]);
        for (let k = 0; k < gctLen; k++) out.push(bytes[13 + k]);
        out.push(0x21, 0xF9, 0x04, gce.g[0], gce.g[1], gce.g[2], gce.g[3], 0x00);
        for (let k = idStart; k < idStart + 10; k++) out.push(bytes[k]);
        for (let k = 0; k < lctLen; k++) out.push(bytes[idStart + 10 + k]);
        out.push(minCode);
        for (let k = dataStart; k < dataEnd; k++) out.push(bytes[k]);
        out.push(0x00, 0x3B);
        frames.push({ bytes: out, delay: gce.delay > 0 ? gce.delay : 10 });
        i = j;
        continue;
      }
      i++;
    }
    return frames;
  }

  // arrays come back from the bridge as plain JS arrays - but stay ready for proxies
  function arrayLen(fr) {
    if (!fr) return 0;
    if (typeof fr.length === "number") return fr.length;
    try { return fr.count(); } catch (e) { return 0; }
  }
  function firstOf(fr) {
    if (!fr) return null;
    if (typeof fr.length === "number") return fr[0];
    try { return fr.objectAtIndex_(0); } catch (e) { return null; }
  }

  // NSData -> base64 string, in chunks: one huge string may be cut by the bridge's copy limit.
  // 8190 is a multiple of 3, so the base64 pieces concatenate cleanly.
  function dataB64(data) {
    let len = 0;
    try { len = Number(data.length()) || 0; } catch (e) { return null; }
    if (len <= 0) return null;
    let out = "";
    let off = 0;
    while (off < len) {
      let piece = null, used = 0;
      let tryChunk = 8190;
      while (tryChunk >= 256) {
        const take = Math.min(tryChunk, len - off);
        try {
          const d = (off === 0 && take === len) ? data : data.subdataWithRange_([off, take]);
          const p = d ? d.base64EncodedStringWithOptions_(0) : null;
          if (typeof p === "string" && p.length > 0) { piece = p; used = take; break; }
        } catch (e) {}
        tryChunk = Math.floor(tryChunk / 2);
      }
      if (!piece) return null;
      out += piece;
      off += used;
    }
    return out;
  }

  // NSData -> animated UIImage: native animation if UIKit decoded it, else split in JS (4.4.0)
  function makeAnimated(data, ch) {
    let base = null;
    try { base = cls("UIImage").imageWithData_(data); } catch (e) {}
    if (!base) return null;

    let fr = null;
    try { fr = base.images(); } catch (e) { fr = null; }
    const n = arrayLen(fr);
    if (n > 1) {
      let d = 0;
      try { d = Number(base.duration()) || 0; } catch (e) {}
      if (d <= 0) d = n * 0.1;
      try {
        const a = cls("UIImage").animatedImageWithImages_duration_(fr, d);
        if (a) { say("anim " + ch + " native x" + n); return a; }
        say("dbg " + ch + " native rebuild failed");
      } catch (e) { say("dbg " + ch + " native err " + e); }
    }

    try {
      const b64 = dataB64(data);
      if (!b64) { say("dbg " + ch + " no base64"); return base; }
      const frames = parseGifFrames(b64ToBytes(b64));
      if (!frames) { say("dbg " + ch + " no frames from " + b64.length + " chars"); return base; }
      if (frames.length === 1) return base; // the colon is a single frame: fine as is
      const arr = cls("NSMutableArray").arrayWithCapacity_(frames.length);
      let count = 0, ok = true;
      for (let i = 0; i < frames.length; i++) {
        const fd = cls("NSData").alloc().initWithBase64EncodedString_options_(bytesToB64(frames[i].bytes), 0);
        const fi = fd ? cls("UIImage").imageWithData_(fd) : null;
        if (!fi) { ok = false; say("dbg " + ch + " frame " + i + " failed"); break; }
        // repeat a frame proportionally to its delay (0.1 s steps) - keeps the original rhythm
        const reps = Math.max(1, Math.round(frames[i].delay / 10));
        for (let r = 0; r < reps; r++) { arr.addObject_(fi); count++; }
      }
      if (ok && count > 1) {
        const anim = cls("UIImage").animatedImageWithImages_duration_(arr, count * 0.1);
        if (anim) { say("anim " + ch + " split x" + count); return anim; }
        say("dbg " + ch + " assemble failed");
      }
    } catch (e) { say("split fail " + ch + ": " + e); }

    return base; // static fallback
  }

  // ---------------- sprite loading (lazy, staggered, cached) ----------------
  const gifs = {}, stills = {}, failed = {};
  const queue = [];
  let loadingCh = null;
  let aspect = 0.45, colonAspect = 0.23; // w/h of a digit / colon sprite

  function spriteFor(ch) { return cfg.style === "Static" ? stillFor(ch) : gifs[ch]; }

  function stillFor(ch) {
    if (stills[ch]) return stills[ch];
    const g = gifs[ch];
    if (!g) return null;
    const s = firstOf(g.images());
    stills[ch] = s || g;
    return stills[ch];
  }

  function requestChar(ch) {
    if (gifs[ch] || failed[ch] >= 20 || queue.indexOf(ch) >= 0 || loadingCh === ch) return;
    queue.push(ch);
    pump();
  }
  // one sprite per runloop tick: never blocks the main thread for long (watchdog)
  function pump() {
    if (loadingCh || queue.length === 0) return;
    const ch = queue.shift();
    loadingCh = ch;
    after(0.05, function () {
      loadingCh = null;
      try { loadOne(ch); } catch (e) { say("load " + ch + ": " + e); }
      applyChar(ch);
      if (queue.length) pump();
    });
  }
  function loadOne(ch) {
    if (gifs[ch]) return;
    const file = ch + ".gif";
    const p = packCfg();
    let data = null, fromCache = false;
    try {
      data = cls("NSData").dataWithContentsOfFile_(CACHE_DIR + p.cache + file);
      if (data) fromCache = true;
    } catch (e) {}
    if (!data) {
      for (let i = 0; i < p.bases.length && !data; i++) {
        try {
          const url = cls("NSURL").URLWithString_(p.bases[i] + "/" + file);
          if (!url) continue;
          data = cls("NSData").dataWithContentsOfURL_(url);
        } catch (e) {}
      }
      if (!data) {
        failed[ch] = (failed[ch] || 0) + 1;
        say("fail " + ch + (failed[ch] >= 20 ? " (final)" : " (retrying)"));
        return;
      }
    }
    const img = makeAnimated(data, ch);
    if (!img) { failed[ch] = (failed[ch] || 0) + 1; say("fail " + ch); return; }
    gifs[ch] = img;
    stills[ch] = null;
    say("loaded " + ch + (fromCache ? " (cache)" : ""));
    try {
      const sz = img.size();
      if (sz && sz.length === 2 && sz[1] > 1) {
        const r = sz[0] / sz[1];
        if (r > 0.15 && r < 1.2) {
          if (ch === "colon") colonAspect = r; else aspect = r;
          relayoutAll();
        }
      }
    } catch (e) {}
    if (!fromCache) { try { data.writeToFile_atomically_(CACHE_DIR + p.cache + file, true); } catch (e) {} }
  }
  function applyChar(ch) {
    const im = spriteFor(ch);
    if (!im) return;
    for (let i = 0; i < clocks.length; i++) {
      const c = clocks[i];
      if (!c || !c.view) continue;
      if (ch === "colon") {
        if (c.colon) { try { c.colon.setImage_(im); c.colon.setHidden_(false); } catch (e) {} }
        continue;
      }
      const t = c.lastTime;
      if (!t) continue;
      for (let k = 0; k < 4; k++) {
        if (t.charAt(k) === ch && c.slots[k]) {
          try { c.slots[k].setImage_(im); c.slots[k].setHidden_(false); } catch (e) {}
        }
      }
    }
  }

  // ---------------- the clock (identity-free bookkeeping) ----------------
  // The bridge's proxy objects do not compare equal between calls, so nothing here relies on them:
  // our view is found with viewWithTag:, and it carries its own id in accessibilityLabel.
  const clocks = [];
  let clockSeq = 0;
  let tickCount = 0;
  let DW = 400, DH = 800; // screen size, for what counts as "fullscreen"
  try { DW = Number(device.width) || 400; DH = Number(device.height) || 800; } catch (e) {}

  function classNameOf(v) { try { return String(v.class()); } catch (e) { return "?"; } }
  // a view we must never hide: it has our tag, or one of our clocks is inside its subtree
  function isProtectedView(v) {
    if (!v) return false;
    let t = null; try { t = v.tag(); } catch (e) {}
    if (t === TAG) return true;
    let found = null;
    try { found = v.viewWithTag_(TAG); } catch (e) {}
    return !!found;
  }
  function spritesReady(c) {
    if (!c || !c.view || !gifs["colon"]) return false;
    const t = timeString();
    for (let k = 0; k < 4; k++) if (!gifs[t.charAt(k)]) return false;
    return true;
  }

  // The mount point: the stock clock area. On this iOS the date view AND its CSProminentDisplayView
  // are both fullscreen, so class names alone point nowhere - look for the biggest text-ish view in
  // the top half (the time glyphs), then the clock container classes, then the host itself.
  function findMountPoint(host) {
    let best = null, bestArea = 0;
    const stack = [[host, 0]];
    let seen = 0;
    while (stack.length > 0 && seen < 64) {
      const pair = stack.pop();
      const v = pair[0], d = pair[1];
      if (!v || d > 5) continue;
      seen++;
      let subs = [];
      try { subs = v.subviews() || []; } catch (e) {}
      for (let i = 0; i < subs.length && i < 16; i++) {
        const s = subs[i];
        if (!s) continue;
        if (d < 5) stack.push([s, d + 1]);
        if (isProtectedView(s)) continue; // ours already
        const cn = classNameOf(s);
        const textish = cn.indexOf("ImageView") >= 0 || cn.indexOf("Label") >= 0 ||
                        cn.indexOf("Legibility") >= 0 || cn.indexOf("Glyph") >= 0;
        const clockish = cn.indexOf("Prominent") >= 0 || cn.indexOf("DigitalClock") >= 0 ||
                         cn.indexOf("TimeView") >= 0;
        if (!textish && !clockish) continue;
        let fr = null;
        try { fr = s.frame(); } catch (e) {}
        if (!fr || fr.length < 4) continue;
        const w = fr[2], h = fr[3], y = fr[1];
        if (w < 100 || h < 36) continue;             // too small to be the clock
        if (y > DH * 0.45) continue;                  // the clock is near the top
        if (w >= DW * 0.95 && h >= DH * 0.9) continue; // fullscreen: not a mount
        const area = w * h * (textish ? 1.01 : 1);    // glyphs win over containers
        if (area > bestArea) { best = s; bestArea = area; }
      }
    }
    return best || findMount(host) || host;
  }
  function findMount(host) {
    const stack = [[host, 0]];
    let seen = 0;
    while (stack.length > 0 && seen < 48) {
      const pair = stack.pop();
      const v = pair[0], d = pair[1];
      if (!v || d > 3) continue;
      seen++;
      let subs = [];
      try { subs = v.subviews() || []; } catch (e) {}
      for (let i = 0; i < subs.length && i < 16; i++) {
        const s = subs[i];
        if (!s) continue;
        const cn = classNameOf(s);
        if (cn.indexOf("Prominent") >= 0 || cn.indexOf("DigitalClock") >= 0) return s;
        if (d < 3) stack.push([s, d + 1]);
      }
    }
    return null;
  }

  function makeSpriteView() {
    let v = null;
    try {
      v = cls("UIImageView").alloc().init();
      if (!v) return null;
      v.setBackgroundColor_(cls("UIColor").clearColor());
      v.setOpaque_(false);
      v.setUserInteractionEnabled_(false);
      v.setClipsToBounds_(false);
      v.setHidden_(true);
      v.layer().setContentsGravity_("resizeAspect");
      v.layer().setMagnificationFilter_("nearest"); // pixel art
      v.layer().setMinificationFilter_("nearest");
    } catch (e) { say("sprite view: " + e); return null; }
    return v;
  }

  function makeClock(target) {
    let view = null;
    try {
      view = cls("UIView").alloc().initWithFrame_([0, 0, 1, 1]);
      if (!view) return null;
      const id = "" + (++clockSeq);
      view.setTag_(TAG);
      view.setAccessibilityLabel_("AnimeClock:" + id); // identity that survives the bridge
      view.setBackgroundColor_(cls("UIColor").clearColor());
      view.setUserInteractionEnabled_(false);
      view.setClipsToBounds_(false);
      view.setAutoresizingMask_(10); // flexible width + height
    } catch (e) { say("clock view: " + e); return null; }

    let dateLabel = null;
    try {
      dateLabel = cls("UILabel").alloc().init();
      dateLabel.setBackgroundColor_(cls("UIColor").clearColor());
      dateLabel.setTextColor_(cls("UIColor").whiteColor());
      dateLabel.setTextAlignment_(1);
      dateLabel.setNumberOfLines_(1);
      dateLabel.setAdjustsFontSizeToFitWidth_(true);
      dateLabel.setHidden_(true);
      try {
        dateLabel.setShadowColor_(cls("UIColor").colorWithWhite_alpha_(0, 0.55));
        dateLabel.setShadowOffset_([0, 1]);
      } catch (e) {}
      view.addSubview_(dateLabel);
    } catch (e) { dateLabel = null; }

    const slots = [];
    for (let i = 0; i < 4; i++) {
      const v = makeSpriteView();
      slots.push(v);
      if (v) view.addSubview_(v);
    }
    const colon = makeSpriteView();
    if (colon) view.addSubview_(colon);

    target.addSubview_(view);
    try { target.bringSubviewToFront_(view); } catch (e) {}
    try { whenGone(view, "setHidden:", 1); } catch (e) {}
    // the mount's own content: the stock glyphs it may draw itself (a UIImageView draws its
    // image, a UILabel its text) - clear it, our clock covers this view now
    try {
      const tcn = classNameOf(target);
      if (tcn.indexOf("ImageView") >= 0) target.setImage_(null);
      else if (tcn.indexOf("Label") >= 0) target.setText_("");
    } catch (e) {}

    let bw = 0, bh = 0;
    try { const b = target.bounds(); bw = Math.round(b[2]); bh = Math.round(b[3]); } catch (e) {}
    say("clock on " + classNameOf(target) + " " + bw + "x" + bh + " (" + (clocks.length + 1) + ")");
    return { id: "" + clockSeq, view: view, slots: slots, colon: colon, dateLabel: dateLabel,
             lastTime: null, size: null, stockHidden: false, swept: false, bornTick: tickCount };
  }

  // our view already on this mount, but the entry was lost (a fresh script, a pruned list):
  // adopt the existing view - its children are in a known order
  function adoptClock(v, id) {
    let subs = [];
    try { subs = v.subviews() || []; } catch (e) {}
    const imgs = [];
    let dateLabel = null;
    for (let i = 0; i < subs.length; i++) {
      const s = subs[i];
      if (!s) continue;
      const cn = classNameOf(s);
      if (cn === "UILabel" && !dateLabel) dateLabel = s;
      else if (cn === "UIImageView") imgs.push(s);
    }
    if (imgs.length < 5) return null;
    if (id === null) {
      id = "" + (++clockSeq);
      try { v.setAccessibilityLabel_("AnimeClock:" + id); } catch (e) {}
    }
    return { id: id, view: v, slots: [imgs[0], imgs[1], imgs[2], imgs[3]], colon: imgs[4],
             dateLabel: dateLabel, lastTime: null, size: null, stockHidden: false,
             swept: false, bornTick: tickCount };
  }

  // match the view to its entry through the accessibility label; adopt or drop a stray view
  function entryFor(v) {
    let id = null;
    try {
      const l = v.accessibilityLabel();
      if (typeof l === "string" && l.indexOf("AnimeClock:") === 0) id = l.slice(11);
    } catch (e) {}
    if (id !== null) {
      for (let j = 0; j < clocks.length; j++) if (clocks[j] && clocks[j].id === id) return clocks[j];
    }
    const c = adoptClock(v, id);
    if (c) { clocks.push(c); return c; }
    try { v.removeFromSuperview(); } catch (e) {} // not ours in a usable state
    return null;
  }

  function pruneDead() {
    // no window checks here: they proved unreliable on the device (the clock froze because of
    // them). Entries are only trimmed by count; a live clock whose entry was dropped is simply
    // adopted back through its accessibility label on the next layout.
    for (let i = clocks.length - 1; i >= 0; i--) {
      const c = clocks[i];
      if (!c || !c.view) clocks.splice(i, 1);
    }
    if (clocks.length >= 30) clocks.splice(0, clocks.length - 20);
  }

  // if our clock sits on a fullscreen mount and a smaller, clock-sized one has appeared
  // (the glyphs view is added to the tree AFTER the first layout), move it there
  function tryRemount(c, host) {
    if (!c || !c.view || !host) return false;
    let cur = null;
    try { cur = c.view.call("superview"); } catch (e) {}
    if (!cur) return false;
    let cb = null;
    try { cb = cur.bounds(); } catch (e) {}
    if (!cb || cb[2] < DW * 0.95 || cb[3] < DH * 0.9) return false; // already on a small mount
    const m = findMountPoint(host);
    if (!m) return false;
    let mb = null;
    try { mb = m.bounds(); } catch (e) {}
    if (!mb || (mb[2] >= DW * 0.95 && mb[3] >= DH * 0.9)) return false; // no better mount
    try {
      if (classNameOf(m).indexOf("ImageView") >= 0) m.setImage_(null);
      else if (classNameOf(m).indexOf("Label") >= 0) m.setText_("");
    } catch (e) {}
    try {
      c.view.removeFromSuperview();
      m.addSubview_(c.view);
      try { m.bringSubviewToFront_(c.view); } catch (e) {}
      c.size = null;
      say("remount on " + classNameOf(m) + " " + Math.round(mb[2]) + "x" + Math.round(mb[3]));
      return true;
    } catch (e) { return false; }
  }

  function refreshClock(c) {
    if (!c || !c.view) return null;
    if (!cfg.enabled) { try { c.view.setHidden_(true); } catch (e) {} return c; }
    try { c.view.setHidden_(false); } catch (e) {}

    let par = null;
    try { par = c.view.call("superview"); } catch (e) {}
    if (par) {
      let size = null;
      try { const b = par.bounds(); size = Math.round(b[2]) + "x" + Math.round(b[3]); } catch (e) {}
      if (size !== null && size !== c.size) {
        c.size = size;
        try { const b = par.bounds(); c.view.setFrame_([0, 0, b[2], b[3]]); } catch (e) {}
        layoutClock(c);
      }
    }
    if (cfg.hideSystem && spritesReady(c)) {
      if (!c.stockHidden && par) { c.stockHidden = hideStockTime(par); if (c.stockHidden) say("stock clock hidden"); }
      if (!c.swept) { sweepSystem(); c.swept = true; }
    }
    updateClock(c, false);
    return c;
  }

  function clockFor(host) {
    if (!cfg.enabled) return null;
    // our clock somewhere under this view already? (viewWithTag: searches the whole subtree)
    let v = null;
    try { v = host.viewWithTag_(TAG); } catch (e) {}
    if (v) {
      const c = entryFor(v);
      if (c) {
        c.host = host;
        try {
          // self-heal: an entry whose view lost its superview, or sits on a fullscreen mount
          // while the glyph view has appeared in the meantime
          if (!c.view.call("superview")) {
            const t = findMountPoint(host);
            t.addSubview_(c.view);
            try { t.bringSubviewToFront_(c.view); } catch (e) {}
            c.size = null;
            say("re-attached on " + classNameOf(t));
          }
        } catch (e) {}
        tryRemount(c, host);
        return refreshClock(c);
      }
      // a stray view was dropped: fall through and make a new one
    }
    pruneDead();
    const target = findMountPoint(host);
    const c = makeClock(target);
    if (!c) return null;
    c.host = host;
    clocks.push(c);
    after(0.4, function () { for (let k = 0; k < CHARS.length; k++) requestChar(CHARS[k]); });
    return refreshClock(c);
  }

  function relayoutAll() {
    for (let i = 0; i < clocks.length; i++) { try { layoutClock(clocks[i]); } catch (e) {} }
  }
  function layoutClock(c) {
    if (!c || !c.view) return;
    let b;
    try { b = c.view.bounds(); } catch (e) { return; }
    const W = b[2], H = b[3];
    if (!W || !H) return;
    let h = cfg.digitSize;
    if (H > 4 && h > H - 4) h = H - 4; // the clock fits its mount
    if (h < 24) h = 24;
    const dw = Math.round(h * aspect), cw = Math.round(h * colonAspect);
    const gap = Math.max(2, Math.round(h * 0.03));
    const totalW = 4 * dw + cw + 4 * gap;
    let x = Math.floor((W - totalW) / 2);
    let top;
    if (W >= DW * 0.95 && H >= DH * 0.9) {
      // a fullscreen mount: the stock clock sits near the top, not the middle
      top = Math.round(H * 0.2) + cfg.yOffset;
    } else {
      top = Math.round((H - h) / 2 + cfg.yOffset);
    }
    if (top < 0) top = 0;
    const order = [0, 1, -1, 2, 3]; // digit, digit, colon, digit, digit (AniTime6 order)
    for (let k = 0; k < order.length; k++) {
      const which = order[k];
      try {
        if (which < 0) { if (c.colon) c.colon.setFrame_([x, top, cw, h]); x += cw + gap; }
        else if (c.slots[which]) { c.slots[which].setFrame_([x, top, dw, h]); x += dw + gap; }
      } catch (e) {}
    }
    if (c.dateLabel) {
      const fs = Math.max(12, Math.round(h * 0.2));
      const lh = Math.round(fs * 1.5);
      try { c.dateLabel.setFont_(cls("UIFont").boldSystemFontOfSize_(fs)); } catch (e) {}
      let ly = top - lh - Math.round(h * 0.06);
      if (ly < 0) ly = top + h + 4;
      try { c.dateLabel.setFrame_([0, ly, W, lh]); } catch (e) {}
      try { c.dateLabel.setHidden_(!cfg.showDate); } catch (e) {}
    }
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function timeString() {
    const now = new Date();
    let hh = now.getHours();
    if (cfg.timeFmt === "12-Hour") { hh = hh % 12; if (hh === 0) hh = 12; }
    return pad2(hh) + pad2(now.getMinutes());
  }

  function updateClock(c, animate) {
    if (!c || !c.view || !cfg.enabled) return;
    const now = new Date();
    const t = timeString();
    if (t === c.lastTime) return;
    const first = c.lastTime === null;
    c.lastTime = t;
    for (let i = 0; i < 4; i++) {
      const ch = t.charAt(i);
      requestChar(ch);
      const im = spriteFor(ch);
      if (!im || !c.slots[i]) continue;
      if (first || !animate || cfg.style === "Static") {
        try { c.slots[i].setImage_(im); c.slots[i].setHidden_(false); } catch (e) {}
      } else {
        // digits change one after another, 0.04 s apart (like AniTime6)
        const k = i;
        after(0.04 * k, function () {
          const im2 = spriteFor(ch);
          if (!im2 || !c.view || !c.slots[k]) return;
          try { c.slots[k].setImage_(im2); c.slots[k].setHidden_(false); } catch (e) {}
        });
      }
    }
    requestChar("colon");
    const cim = spriteFor("colon");
    if (cim && c.colon) { try { c.colon.setImage_(cim); c.colon.setHidden_(false); } catch (e) {} }
    if (cfg.showDate && c.dateLabel) updateDate(c, now);
  }

  let dateFmt = null;
  function updateDate(c, now) {
    if (!c.dateLabel) return;
    let text = null;
    try {
      if (!dateFmt) {
        dateFmt = cls("NSDateFormatter").alloc().init();
        try { dateFmt.setLocale_(cls("NSLocale").autoupdatingCurrentLocale()); } catch (e) {}
        dateFmt.setDateStyle_(0);
        dateFmt.setTimeStyle_(0);
        dateFmt.setDateFormat_("EEEE, d MMMM");
      }
      text = dateFmt.stringFromDate_(cls("NSDate").date());
    } catch (e) {}
    if (!text) {
      const D = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
      const M = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      text = D[now.getDay()] + ", " + now.getDate() + " " + M[now.getMonth()];
    }
    try { c.dateLabel.setText_(text); c.dateLabel.setHidden_(false); } catch (e) {}
  }

  // ---------------- hiding the stock clock ----------------
  // The mount's own content (stock glyphs), plus text views beside it - hidden and alpha 0,
  // not removed (Apple's layout still uses them). Never touches a view holding our clock.
  function hideStockTime(mount) {
    let any = false;
    function isText(name) {
      return name.indexOf("ImageView") >= 0 || name.indexOf("Label") >= 0 ||
             name.indexOf("DateString") >= 0 || name.indexOf("TimeView") >= 0 ||
             name.indexOf("ClockView") >= 0;
    }
    function subsOf(v) { let l = []; try { l = v.subviews() || []; } catch (e) {} return l; }
    function hide(v) {
      try { if (!v.call("isHidden")) v.setHidden_(true); } catch (e) {}
      try { v.setAlpha_(0); } catch (e) {}
    }
    function hideTextBelow(v, depth) {
      if (depth > 4) return;
      const list = subsOf(v);
      for (let i = 0; i < list.length; i++) {
        const ch = list[i];
        if (!ch || isProtectedView(ch)) continue;
        if (isText(classNameOf(ch))) { hide(ch); any = true; }
        hideTextBelow(ch, depth + 1);
      }
    }
    try {
      const subs = subsOf(mount);
      for (let i = 0; i < subs.length; i++) {
        if (!subs[i] || isProtectedView(subs[i])) continue;
        hide(subs[i]); any = true;
      }
      // neighbors: the stock date can sit beside the mount rather than in it
      let parent = null;
      try { parent = mount.call("superview"); } catch (e) {}
      const sibs = parent ? subsOf(parent) : [];
      for (let i = 0; i < sibs.length; i++) {
        const v = sibs[i];
        if (!v || isProtectedView(v)) continue;
        if (isText(classNameOf(v))) { hide(v); any = true; continue; }
        const inner = subsOf(v);
        for (let k = 0; k < inner.length; k++) {
          if (inner[k] && !isProtectedView(inner[k]) && isText(classNameOf(inner[k]))) { hide(inner[k]); any = true; }
        }
      }
    } catch (e) {}
    return any;
  }

  const SWEEP_CLASSES = ["SBFLockScreenDateView", "SBFLockScreenTimeView", "SBDLockScreenDigitalClockView", "CSProminentTimeView", "CSProminentDisplayView"];
  function sweepSystem() {
    if (!cfg.hideSystem) return;
    for (let n = 0; n < SWEEP_CLASSES.length; n++) {
      let arr = null;
      try { arr = views(SWEEP_CLASSES[n]); } catch (e) {}
      if (!arr || !arr.length) continue;
      for (let i = 0; i < arr.length; i++) {
        if (isProtectedView(arr[i])) continue; // holds our clock: never hide
        hideRec(arr[i], 0);
      }
    }
  }
  function hideRec(v, depth) {
    if (!v || depth > 3) return;
    if (isProtectedView(v)) return;
    try { v.setHidden_(true); } catch (e) {}
    try { v.setAlpha_(0); } catch (e) {}
    let subs = [];
    try { subs = v.subviews() || []; } catch (e) {}
    for (let i = 0; i < subs.length; i++) hideRec(subs[i], depth + 1);
  }

  // ---------------- hooks (never heavy work inside: schedule a step) ----------------
  let pendingHost = null, stepQueued = false;
  function schedule(host) {
    if (host) pendingHost = host;
    if (stepQueued) return;
    stepQueued = true;
    after(0, step);
  }
  function step() {
    stepQueued = false;
    const host = pendingHost;
    pendingHost = null;
    if (!host || !cfg.enabled) return;
    try {
      let inWin = false;
      try { inWin = !!host.call("window"); } catch (e) {}
      if (!inWin) return;
      clockFor(host);
    } catch (e) { say("step: " + e); }
  }

  function safeHook(clsName, selName, cb) {
    try {
      if (!cls(clsName)) return;
      hook(clsName, selName, function (self, orig) {
        let res;
        try { res = orig(); } catch (e) {}
        try { cb(self); } catch (e) { say("hook " + clsName + ": " + e); }
        return res;
      });
    } catch (e) {}
  }
  safeHook("SBFLockScreenDateView", "layoutSubviews", schedule);
  safeHook("SBFLockScreenDateView", "didMoveToWindow", schedule);
  safeHook("SBFLockScreenDateView", "setDate:", schedule);
  safeHook("SBFLockScreenDateViewController", "viewDidLayoutSubviews", function (self) {
    after(0, function () { try { schedule(self.call("view")); } catch (e) {} });
  });

  // ---------------- the minute tick ----------------
  let noLiveTicks = 0;
  let liveDbgDone = false;
  every(1, function () {
    try {
      tickCount++;
      if (!cfg.enabled) return;
      if (tickCount % 10 === 0) pruneDead();
      let anyLive = false, anyReady = false;
      for (let i = 0; i < clocks.length; i++) {
        const c = clocks[i];
        if (c && c.view) { try { if (c.view.call("window")) anyLive = true; } catch (e) {} }
        if (spritesReady(c)) anyReady = true;
      }
      // no live clock seen: every other second, look for a host (the layout hooks may never fire).
      // (the window check is not trusted for anything else: it was false on a live clock once)
      if (!anyLive && (noLiveTicks++ % 2) === 0) tryFallbackHost();
      if (clocks.length === 0) return;
      const t = timeString();
      let changed = false;
      for (let i = 0; i < clocks.length; i++) {
        const c = clocks[i];
        try {
          if (!c.view) continue;
          // something hid our clock (whenGone misfiring, another tweak): bring it back
          if (switchOn) { try { if (c.view.call("isHidden")) c.view.setHidden_(false); } catch (e) {} }
          tryRemount(c, c.host);
          if (c.lastTime !== t) changed = true;
          updateClock(c, true);
          if (!liveDbgDone && anyReady) {
            liveDbgDone = true;
            try {
              const f = c.view.frame();
              say("dbg live hidden=" + !!c.view.call("isHidden") + " frame=" +
                  Math.round(f[0]) + "," + Math.round(f[1]) + " " + Math.round(f[2]) + "x" + Math.round(f[3]));
            } catch (e) {}
          }
        } catch (e) { say("tick: " + e); }
      }
      for (let k = 0; k < 4; k++) requestChar(t.charAt(k));
      requestChar("colon");
      if (tickCount % 10 === 0) { for (let k = 0; k < CHARS.length; k++) requestChar(CHARS[k]); }
      if (changed && cfg.hideSystem && anyReady) sweepSystem();
    } catch (e) { say("every: " + e); }
  });

  // If the layout hooks never fire, find a host once every other second.
  let hostMissLogged = 0;
  function tryFallbackHost() {
    const order = ["SBFLockScreenDateView", "SBFLockScreenTimeView", "SBDLockScreenDigitalClockView", "CSProminentTimeView", "CSProminentDisplayView"];
    for (let n = 0; n < order.length; n++) {
      let arr = null;
      try { arr = views(order[n]); } catch (e) {}
      if (!arr || !arr.length) continue;
      for (let i = 0; i < arr.length; i++) {
        const v = arr[i];
        if (!v || isProtectedView(v)) continue;
        let inWin = false, hdn = false;
        try { inWin = !!v.call("window"); } catch (e) {}
        if (!inWin) continue;
        try { hdn = !!v.call("isHidden"); } catch (e) {}
        if (hdn) continue; // a hidden stock view is not a host
        const c = clockFor(v);
        if (c) { say("fallback host: " + order[n]); return; }
      }
    }
    if (!hostMissLogged && tickCount > 20) {
      hostMissLogged = 1;
      const seen = [];
      for (let n = 0; n < order.length; n++) {
        try { const a = views(order[n]); if (a && a.length) seen.push(order[n] + " x" + a.length); } catch (e) {}
      }
      say("no host in window (" + (seen.join(", ") || "no clock classes at all") + ")");
    }
  }

  // ---------------- settings and the switch ----------------
  function reapply() {
    const wasPack = cfg.pack;
    readCfg();
    if (cfg.pack !== wasPack) {
      for (const k in gifs) delete gifs[k];
      for (const k in stills) delete stills[k];
      for (const k in failed) delete failed[k];
      queue.length = 0;
      aspect = 0.45; colonAspect = 0.23;
      for (let i = 0; i < clocks.length; i++) {
        const c = clocks[i];
        if (!c || !c.view) continue;
        try {
          for (let k = 0; k < 4; k++) if (c.slots[k]) { c.slots[k].setImage_(null); c.slots[k].setHidden_(true); }
          if (c.colon) { c.colon.setImage_(null); c.colon.setHidden_(true); }
        } catch (e) {}
      }
    }
    for (let i = 0; i < clocks.length; i++) {
      const c = clocks[i];
      if (!c || !c.view) continue;
      try {
        c.view.setHidden_(!cfg.enabled);
        c.lastTime = null;
        c.stockHidden = false;
        layoutClock(c);
        updateClock(c, false);
      } catch (e) { say("reapply: " + e); }
    }
    if (cfg.hideSystem) sweepSystem();
  }
  onPrefs(function () { after(0.1, function () { try { reapply(); } catch (e) { say("prefs: " + e); } }); });
  let switchOn = true;
  onSwitch(function (state) {
    switchOn = !!state;
    try {
      for (let i = 0; i < clocks.length; i++) {
        const c = clocks[i];
        if (c && c.view) c.view.setHidden_(state ? false : true);
      }
    } catch (e) {}
    if (state) reapply();
  });

  // ---------------- start ----------------
  readCfg();
  let devInfo = "";
  try { devInfo = device.model + " iOS " + device.system + " " + device.width + "x" + device.height; } catch (e) {}
  say("5.0.3 started" + (devInfo ? " on " + devInfo : ""));
  // no heavy work at load: sprites load lazily after the first layout, one per runloop tick
})();

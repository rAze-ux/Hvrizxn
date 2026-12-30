// @param: switch | enabled | Enable Clock | true
// @param: color | tintHex | Text Color | #FF66CC
// @param: slider | fontSize | Font Size | 64 | 20-160
// @param: slider | posX | Position X | 195 | 0-430
// @param: slider | posY | Position Y | 140 | 0-900
// @param: text | glyph | Glyph / Emoji | (◕‿◕✿) |
// @param: text | imageURL | BG Image URL (PNG/JPG) | |
// @param: switch | showSeconds | Show Seconds | true

(() => {
  function getBool(name, def) {
    try { if (typeof r_pref_bool === "function") return !!r_pref_bool(name); } catch (e) {}
    if (typeof globalThis[name] !== "undefined" && globalThis[name] !== null) return !!globalThis[name];
    return def;
  }
  function getNum(name, def) {
    try { if (typeof r_pref_num === "function") { const v = r_pref_num(name); if (typeof v === "number" && !isNaN(v)) return v; } } catch (e) {}
    if (typeof globalThis[name] !== "undefined" && globalThis[name] !== null && !isNaN(Number(globalThis[name]))) return Number(globalThis[name]);
    return def;
  }
  function getStr(name, def) {
    try { if (typeof r_pref_str === "function") { const v = r_pref_str(name); if (v !== undefined && v !== null) return String(v); } } catch (e) {}
    if (typeof globalThis[name] !== "undefined" && globalThis[name] !== null) return String(globalThis[name]);
    return def;
  }
  function isValidPtr(p) {
    if (!p) return false;
    if (typeof p === "string" && (p === "0x0" || p === "0" || p === "")) return false;
    return true;
  }
  function num(v) {
    return r_msg2(r_class("NSNumber"), "numberWithDouble:", v);
  }
  function setKvc(obj, key, value, isPtr) {
    try {
      const k = r_nsstr(key);
      if (isPtr) {
        r_msg2_main(obj, "setValue:forKeyPath:", value, k);
      } else {
        const n = num(value);
        r_msg2_main(obj, "setValue:forKeyPath:", n, k);
        r_msg2(n, "release");
      }
      r_msg2(k, "release");
    } catch (e) { log("KVC err " + key + ": " + e); }
  }
  function makeColor(hex) {
    const h = (hex || "#FF66CC").replace("#", "");
    const r = parseInt(h.substring(0, 2), 16) / 255;
    const g = parseInt(h.substring(2, 4), 16) / 255;
    const b = parseInt(h.substring(4, 6), 16) / 255;
    const s = r_nsstr(r + " " + g + " " + b + " 1.0");
    const ci = r_msg2(r_class("CIColor"), "colorWithString:", s);
    const ui = r_msg2(r_class("UIColor"), "colorWithCIColor:", ci);
    r_msg2(s, "release");
    return ui;
  }

  if (!getBool("enabled", true)) return;

  const tintHex = getStr("tintHex", "#FF66CC");
  const fontSize = getNum("fontSize", 64);
  const posX = getNum("posX", 195);
  const posY = getNum("posY", 140);
  const glyph = getStr("glyph", "(◕‿◕✿)");
  const imageURL = getStr("imageURL", "");
  const showSeconds = getBool("showSeconds", true);

  const color = makeColor(tintHex);

  // Удаляем старый оверлей, если был
  try {
    const app0 = r_msg2(r_class("UIApplication"), "sharedApplication");
    const win0 = r_msg2_main(app0, "keyWindow");
    if (isValidPtr(win0)) {
      const old = r_msg2_main(win0, "viewWithTag:", 987654);
      if (isValidPtr(old)) r_msg2_main(old, "removeFromSuperview");
    }
  } catch (e) {}

  // Фоновая картинка (если задан URL)
  let bgView = null;
  if (imageURL && imageURL.indexOf("http") === 0) {
    try {
      const urlStr = r_nsstr(imageURL);
      const url = r_msg2(r_class("NSURL"), "URLWithString:", urlStr);
      r_msg2(urlStr, "release");
      if (isValidPtr(url)) {
        const data = r_msg2(r_class("NSData"), "dataWithContentsOfURL:", url);
        if (isValidPtr(data)) {
          const img = r_msg2(r_class("UIImage"), "imageWithData:", data);
          if (isValidPtr(img)) {
            bgView = r_msg2_main(r_msg2_main(r_class("UIImageView"), "alloc"), "init");
            r_msg2_main(bgView, "setImage:", img);
            setKvc(bgView, "bounds.size.width", 160);
            setKvc(bgView, "bounds.size.height", 160);
            setKvc(bgView, "center.x", posX);
            setKvc(bgView, "center.y", posY - 20);
            setKvc(bgView, "alpha", 0.35);
            r_msg2_main(bgView, "setTag:", 987655);
          }
        }
      }
    } catch (e) { log("AnimeClock image err: " + e); }
  }

  // UILabel с временем
  const label = r_msg2_main(r_msg2_main(r_class("UILabel"), "alloc"), "init");
  r_msg2_main(label, "setTextAlignment:", 1);
  r_msg2_main(label, "setBackgroundColor:", r_msg2(r_class("UIColor"), "clearColor"));
  r_msg2_main(label, "setTextColor:", color);
  r_msg2_main(label, "setTag:", 987654);

  // Шрифт: сначала пробуем аниме-шрифт, потом системный жирный
  let font = null;
  try {
    const fontName = r_nsstr("Chalkduster");
    font = r_msg2(r_class("UIFont"), "fontWithName:size:", fontName, fontSize);
    r_msg2(fontName, "release");
  } catch (e) {}
  if (!isValidPtr(font)) {
    try { font = r_msg2(r_class("UIFont"), "boldSystemFontOfSize:", fontSize); } catch (e) {}
  }
  if (isValidPtr(font)) r_msg2_main(label, "setFont:", font);

  setKvc(label, "bounds.size.width", 360);
  setKvc(label, "bounds.size.height", fontSize * 1.4);
  setKvc(label, "center.x", posX);
  setKvc(label, "center.y", posY);

  // Свечение (shadow)
  try {
    const layer = r_msg2_main(label, "layer");
    if (isValidPtr(layer)) {
      setKvc(layer, "shadowColor", r_msg2(color, "CGColor"), true);
      setKvc(layer, "shadowOpacity", 0.9);
      setKvc(layer, "shadowRadius", 8);
      setKvc(layer, "shadowOffset.width", 0);
      setKvc(layer, "shadowOffset.height", 0);
    }
  } catch (e) {}

  // Подпись / персонаж под часами
  let glyphLabel = null;
  if (glyph) {
    try {
      glyphLabel = r_msg2_main(r_msg2_main(r_class("UILabel"), "alloc"), "init");
      r_msg2_main(glyphLabel, "setTextAlignment:", 1);
      r_msg2_main(glyphLabel, "setBackgroundColor:", r_msg2(r_class("UIColor"), "clearColor"));
      r_msg2_main(glyphLabel, "setTextColor:", color);
      r_msg2_main(glyphLabel, "setTag:", 987656);
      const f2 = r_msg2(r_class("UIFont"), "systemFontOfSize:", Math.max(18, fontSize * 0.38));
      if (isValidPtr(f2)) r_msg2_main(glyphLabel, "setFont:", f2);
      setKvc(glyphLabel, "bounds.size.width", 360);
      setKvc(glyphLabel, "bounds.size.height", 40);
      setKvc(glyphLabel, "center.x", posX);
      setKvc(glyphLabel, "center.y", posY + fontSize * 0.85);
    } catch (e) { log("AnimeClock glyph err: " + e); }
  }

  let attached = false;

  function attach() {
    try {
      const app = r_msg2(r_class("UIApplication"), "sharedApplication");
      const win = r_msg2_main(app, "keyWindow");
      if (!isValidPtr(win)) return;
      if (bgView && isValidPtr(r_msg2_main(win, "viewWithTag:", 987655)) === false) {
        r_msg2_main(win, "addSubview:", bgView);
      }
      if (isValidPtr(r_msg2_main(win, "viewWithTag:", 987654)) === false) {
        r_msg2_main(win, "addSubview:", label);
      }
      if (glyphLabel && isValidPtr(r_msg2_main(win, "viewWithTag:", 987656)) === false) {
        r_msg2_main(win, "addSubview:", glyphLabel);
      }
      attached = true;
    } catch (e) { log("AnimeClock attach err: " + e); }
  }

  function tick() {
    try {
      if (!attached) attach();
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");
      const t = showSeconds ? (hh + ":" + mm + ":" + ss) : (hh + ":" + mm);
      const ns = r_nsstr(t);
      r_msg2_main(label, "setText:", ns);
      r_msg2(ns, "release");
      if (glyphLabel && glyph) {
        const gs = r_nsstr(glyph);
        r_msg2_main(glyphLabel, "setText:", gs);
        r_msg2(gs, "release");
      }
    } catch (e) { log("AnimeClock tick err: " + e); }
  }

  attach();
  tick();
  setInterval(tick, 500);
})();
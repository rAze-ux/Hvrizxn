// @param: switch | hideLabels | Скрыть подписи иконок | true
// @param: switch | clearDock | Прозрачный док | true
// @param: switch | hidePageDots | Скрыть точки страниц | true
// @param: switch | showGreeting | Надпись сверху | true
// @param: switch | autoGreeting | Авто "Good morning/evening" | true
// @param: text | userName | Имя в приветствии | rAze
// @param: text | customGreeting | Свой текст (если авто выкл) | Good evening
// @param: color | greetingHex | Цвет надписи | #FFFFFF
// @param: slider | greetingSize | Размер шрифта | 24 | 14-40
// @param: slider | greetingX | Отступ слева | 24 | 0-200
// @param: slider | greetingY | Отступ сверху | 60 | 20-200
// @param: slider | iconScale | Масштаб иконок | 1.0 | 0.7-1.2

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
  function num(v) { return r_msg2(r_class("NSNumber"), "numberWithDouble:", v); }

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
    } catch (e) {}
  }

  function makeColor(hex) {
    const h = (hex || "#FFFFFF").replace("#", "");
    const r = parseInt(h.substring(0, 2), 16) / 255;
    const g = parseInt(h.substring(2, 4), 16) / 255;
    const b = parseInt(h.substring(4, 6), 16) / 255;
    const s = r_nsstr(r + " " + g + " " + b + " 1.0");
    const ci = r_msg2(r_class("CIColor"), "colorWithString:", s);
    const ui = r_msg2(r_class("UIColor"), "colorWithCIColor:", ci);
    r_msg2(s, "release");
    return ui;
  }

  const hideLabels = getBool("hideLabels", true);
  const clearDock = getBool("clearDock", true);
  const hidePageDots = getBool("hidePageDots", true);
  const showGreeting = getBool("showGreeting", true);
  const autoGreeting = getBool("autoGreeting", true);
  const userName = getStr("userName", "rAze");
  const customGreeting = getStr("customGreeting", "Good evening");
  const greetingHex = getStr("greetingHex", "#FFFFFF");
  const greetingSize = getNum("greetingSize", 24);
  const greetingX = getNum("greetingX", 24);
  const greetingY = getNum("greetingY", 60);
  const iconScale = getNum("iconScale", 1.0);

  const clearColor = r_msg2(r_class("UIColor"), "clearColor");
  const textColor = makeColor(greetingHex);

  let greetingLabel = null;
  let rootContainer = null;

  function walk(view, depth, callback) {
    if (!view || depth > 9) return;
    try { callback(view); } catch (e) {}
    try {
      const arr = r_msg2(view, "subviews");
      if (arr) {
        const count = r_msg2(arr, "count");
        for (let i = 0; i < count; i++) {
          walk(r_msg2(arr, "objectAtIndex:", i), depth + 1, callback);
        }
      }
    } catch (e) {}
  }

  function getGreetingText() {
    if (!autoGreeting) return customGreeting;
    const h = new Date().getHours();
    let prefix = "Good evening";
    if (h >= 5 && h < 12) prefix = "Good morning";
    else if (h >= 12 && h < 18) prefix = "Good afternoon";
    return prefix + (userName ? ", " + userName : "");
  }

  function ensureLabel(container) {
    if (!container) return;
    if (isValidPtr(r_msg2(container, "viewWithTag:", 987610))) {
      greetingLabel = r_msg2(container, "viewWithTag:", 987610);
      return;
    }

    greetingLabel = r_msg2(r_msg2(r_class("UILabel"), "alloc"), "init");
    r_msg2_main(greetingLabel, "setTag:", 987610);
    r_msg2_main(greetingLabel, "setBackgroundColor:", clearColor);
    r_msg2_main(greetingLabel, "setTextColor:", textColor);
    r_msg2_main(greetingLabel, "setTextAlignment:", 0);
    r_msg2_main(greetingLabel, "setNumberOfLines:", 1);

    const font = r_msg2(r_class("UIFont"), "boldSystemFontOfSize:", greetingSize);
    if (isValidPtr(font)) r_msg2_main(greetingLabel, "setFont:", font);

    const w = 340;
    const h = greetingSize * 1.4;
    setKvc(greetingLabel, "bounds.size.width", w);
    setKvc(greetingLabel, "bounds.size.height", h);
    setKvc(greetingLabel, "center.x", greetingX + w / 2);
    setKvc(greetingLabel, "center.y", greetingY + h / 2);

    r_msg2_main(container, "addSubview:", greetingLabel);
  }

  function apply() {
    try {
      const app = r_msg2(r_class("UIApplication"), "sharedApplication");
      const win = r_msg2_main(app, "keyWindow");
      if (!isValidPtr(win)) return;

      let dockView = null;
      let iconListView = null;
      let rootFolder = null;
      let pageIndicator = null;

      walk(win, 0, (v) => {
        if (r_msg2(v, "isKindOfClass:", r_class("SBDockView"))) dockView = v;
        if (r_msg2(v, "isKindOfClass:", r_class("SBIconListView"))) iconListView = v;
        if (r_msg2(v, "isKindOfClass:", r_class("SBRootFolderView"))) rootFolder = v;
        if (r_msg2(v, "isKindOfClass:", r_class("SBIconPageIndicatorView"))) pageIndicator = v;
      });

      if (dockView) {
        r_msg2_main(dockView, "setBackgroundColor:", clearColor);
        if (clearDock) {
          const bg = r_msg2(dockView, "valueForKey:", r_nsstr("_backgroundView"));
          if (isValidPtr(bg)) r_msg2_main(bg, "setAlpha:", 0);
          walk(dockView, 0, (sub) => {
            if (r_msg2(sub, "isKindOfClass:", r_class("SBDockBackgroundView")) ||
                r_msg2(sub, "isKindOfClass:", r_class("_UIBackdropView"))) {
              r_msg2_main(sub, "setAlpha:", 0);
            }
          });
        }
      }

      if (pageIndicator && hidePageDots) {
        r_msg2_main(pageIndicator, "setAlpha:", 0);
      }

      if (iconListView) {
        walk(iconListView, 0, (sub) => {
          if (hideLabels && r_msg2(sub, "isKindOfClass:", r_class("SBIconLabelView"))) {
            r_msg2_main(sub, "setAlpha:", 0);
          }
          if (r_msg2(sub, "isKindOfClass:", r_class("SBIconView")) && iconScale !== 1.0) {
            const layer = r_msg2_main(sub, "layer");
            if (isValidPtr(layer)) setKvc(layer, "transform.scale", iconScale);
          }
        });
      }

      const container = rootFolder || iconListView || win;
      if (showGreeting) {
        ensureLabel(container);
        if (greetingLabel) {
          const text = r_nsstr(getGreetingText());
          r_msg2_main(greetingLabel, "setText:", text);
          r_msg2(text, "release");
        }
      } else if (greetingLabel) {
        r_msg2_main(greetingLabel, "setHidden:", true);
      }
    } catch (e) {
      log("Atria err: " + e);
    }
  }

  apply();
  setInterval(apply, 800);
})();
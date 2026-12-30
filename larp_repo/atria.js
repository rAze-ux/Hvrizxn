// @param: switch | hideLabels | Скрыть подписи иконок | true
// @param: switch | clearDock | Прозрачный док | true
// @param: switch | hidePageDots | Скрыть точки страниц | true
// @param: switch | hideSearchPill | Скрыть кнопку поиска | true

(() => {
  function getBool(name, def) {
    try { if (typeof r_pref_bool === "function") return !!r_pref_bool(name); } catch (e) {}
    if (typeof globalThis[name] !== "undefined" && globalThis[name] !== null) return !!globalThis[name];
    return def;
  }
  function isValidPtr(p) {
    if (!p) return false;
    if (typeof p === "string" && (p === "0x0" || p === "0" || p === "")) return false;
    return true;
  }
  function safeClass(name) {
    try {
      const c = r_class(name);
      if (!isValidPtr(c)) return null;
      return c;
    } catch (e) { return null; }
  }

  const hideLabels = getBool("hideLabels", true);
  const clearDock = getBool("clearDock", true);
  const hidePageDots = getBool("hidePageDots", true);
  const hideSearchPill = getBool("hideSearchPill", true);

  const clsLabel = safeClass("SBIconLabelView");
  const clsDock = safeClass("SBDockView");
  const clsDockBg = safeClass("SBDockBackgroundView");
  const clsBackdrop = safeClass("_UIBackdropView");
  const clsPageDots = safeClass("SBIconPageIndicatorView");
  const clsSearchPill1 = safeClass("SBHSearchPillView");
  const clsSearchPill2 = safeClass("SBSearchPillView");

  let clearColor = null;
  try {
    clearColor = r_msg2_main(safeClass("UIColor"), "clearColor");
  } catch (e) {}

  function isKind(view, cls) {
    if (!cls || !isValidPtr(view)) return false;
    try {
      return !!r_msg2_main(view, "isKindOfClass:", cls);
    } catch (e) { return false; }
  }

  function walk(view, depth) {
    if (!isValidPtr(view) || depth > 8) return;

    try {
      if (hideLabels && isKind(view, clsLabel)) {
        r_msg2_main(view, "setHidden:", true);
        r_msg2_main(view, "setAlpha:", 0);
      }

      if (clearDock && isKind(view, clsDock)) {
        if (isValidPtr(clearColor)) {
          r_msg2_main(view, "setBackgroundColor:", clearColor);
        }
      }

      if (clearDock && (isKind(view, clsDockBg) || isKind(view, clsBackdrop))) {
        r_msg2_main(view, "setAlpha:", 0);
      }

      if (hidePageDots && isKind(view, clsPageDots)) {
        r_msg2_main(view, "setHidden:", true);
        r_msg2_main(view, "setAlpha:", 0);
      }

      if (hideSearchPill && (isKind(view, clsSearchPill1) || isKind(view, clsSearchPill2))) {
        r_msg2_main(view, "setHidden:", true);
        r_msg2_main(view, "setAlpha:", 0);
      }
    } catch (e) {}

    try {
      const arr = r_msg2_main(view, "subviews");
      if (!isValidPtr(arr)) return;
      const count = r_msg2_main(arr, "count");
      for (let i = 0; i < count; i++) {
        const sub = r_msg2_main(arr, "objectAtIndex:", i);
        walk(sub, depth + 1);
      }
    } catch (e) {}
  }

  function apply() {
    try {
      const appCls = safeClass("UIApplication");
      if (!appCls) return;
      const app = r_msg2_main(appCls, "sharedApplication");
      if (!isValidPtr(app)) return;

      const wins = r_msg2_main(app, "windows");
      if (isValidPtr(wins)) {
        const count = r_msg2_main(wins, "count");
        for (let i = 0; i < count; i++) {
          walk(r_msg2_main(wins, "objectAtIndex:", i), 0);
        }
      } else {
        const win = r_msg2_main(app, "keyWindow");
        walk(win, 0);
      }
    } catch (e) {
      log("Atria err: " + e);
    }
  }

  apply();
  setInterval(apply, 1500);
})();
// @name Anime Clock
// @id hvrizxn.animeclock
// @version 1.0.1
// @author rAze-ux

(() => {
  function getPref(key, def) {
    try {
      if (typeof pref === "function") {
        const v = pref(key);
        if (v !== undefined && v !== null) return v;
      }
    } catch (e) {}
    return def;
  }

  function callMethod(obj, names, args) {
    if (!obj) return null;
    for (let i = 0; i < names.length; i++) {
      try {
        const fn = obj[names[i]];
        if (typeof fn === "function") return fn.apply(obj, args);
      } catch (e) {}
    }
    return null;
  }

  const enabled = !!getPref("enabled", true);
  if (!enabled) return;

  const tintHex = String(getPref("tintHex", "#FF66CC"));
  const fontSize = Number(getPref("fontSize", 64)) || 64;
  const posX = Number(getPref("posX", 195)) || 195;
  const posY = Number(getPref("posY", 140)) || 140;
  const glyph = String(getPref("glyph", "(◕‿◕✿)"));
  const imageURL = String(getPref("imageURL", ""));
  const showSeconds = !!getPref("showSeconds", true);

  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return {
      r: parseInt(h.substring(0, 2), 16) / 255,
      g: parseInt(h.substring(2, 4), 16) / 255,
      b: parseInt(h.substring(4, 6), 16) / 255
    };
  }

  const rgb = hexToRgb(tintHex);
  const color = callMethod(
    cls("UIColor"),
    ["colorWithRedGreenBlueAlpha", "colorWithRed_green_blue_alpha_", "colorWithRed:green:blue:alpha:"],
    [rgb.r, rgb.g, rgb.b, 1.0]
  );

  function getMainWindow() {
    try {
      const app = cls("UIApplication").sharedApplication();
      let win = app ? app.keyWindow() : null;
      if (win) return win;
      const wins = typeof views === "function" ? views("UIWindow") : [];
      if (wins && wins.length) return wins[0];
    } catch (e) {}
    return null;
  }

  function removeIfExists(win, tag) {
    try {
      const old = win.viewWithTag(tag);
      if (old) old.removeFromSuperview();
    } catch (e) {}
  }

  let label = null;
  let glyphLabel = null;
  let bgView = null;

  function setupViews(win) {
    removeIfExists(win, 987654);
    removeIfExists(win, 987655);
    removeIfExists(win, 987656);

    // Фоновая картинка (если указан URL)
    if (imageURL && imageURL.indexOf("http") === 0) {
      try {
        const url = cls("NSURL").URLWithString(imageURL);
        const data = url ? cls("NSData").dataWithContentsOfURL(url) : null;
        const img = data ? cls("UIImage").imageWithData(data) : null;
        if (img) {
          bgView = cls("UIImageView").alloc().init();
          bgView.setImage(img);
          bgView.setFrame([posX - 80, posY - 100, 160, 160]);
          bgView.setAlpha(0.35);
          bgView.setTag(987655);
          win.addSubview(bgView);
        }
      } catch (e) { log("AnimeClock image err: " + e); }
    }

    // Часы
    label = cls("UILabel").alloc().init();
    label.setFrame([posX - 180, posY - fontSize * 0.7, 360, fontSize * 1.4]);
    label.setTextAlignment(1);
    label.setBackgroundColor(cls("UIColor").clearColor());
    if (color) label.setTextColor(color);
    label.setTag(987654);

    let font = callMethod(cls("UIFont"), ["fontWithNameSize", "fontWithName_size_", "fontWithName:size:"], ["Chalkduster", fontSize]);
    if (!font) {
      font = callMethod(cls("UIFont"), ["boldSystemFontOfSize", "boldSystemFontOfSize_", "boldSystemFontOfSize:"], [fontSize]);
    }
    if (font) label.setFont(font);

    try {
      const layer = label.layer();
      if (layer && color) {
        layer.setShadowColor(color.CGColor());
        layer.setShadowOpacity(0.9);
        layer.setShadowRadius(8);
        layer.setShadowOffset([0, 0]);
      }
    } catch (e) {}

    win.addSubview(label);

    // Персонаж / эмодзи под часами
    if (glyph) {
      glyphLabel = cls("UILabel").alloc().init();
      glyphLabel.setFrame([posX - 180, posY + fontSize * 0.5, 360, 40]);
      glyphLabel.setTextAlignment(1);
      glyphLabel.setBackgroundColor(cls("UIColor").clearColor());
      if (color) glyphLabel.setTextColor(color);
      const f2 = callMethod(cls("UIFont"), ["systemFontOfSize", "systemFontOfSize_", "systemFontOfSize:"], [Math.max(18, fontSize * 0.38)]);
      if (f2) glyphLabel.setFont(f2);
      glyphLabel.setTag(987656);
      win.addSubview(glyphLabel);
    }
  }

  function tick() {
    try {
      const win = getMainWindow();
      if (!win) return;
      if (!label || !win.viewWithTag(987654)) {
        setupViews(win);
      }

      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");
      const text = showSeconds ? (hh + ":" + mm + ":" + ss) : (hh + ":" + mm);
      label.setText(text);

      if (glyphLabel && glyph) {
        glyphLabel.setText(glyph);
      }
    } catch (e) {
      log("AnimeClock tick err: " + e);
    }
  }

  tick();
  if (typeof setInterval === "function") {
    setInterval(tick, 500);
  } else if (typeof every === "function") {
    every(500, tick);
  }
})();
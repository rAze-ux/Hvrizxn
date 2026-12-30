// @name Anime Clock
// @id hvrizxn.animeclock
// @version 1.0.2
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

  const enabled = !!getPref("enabled", true);
  if (!enabled) return;

  const tintHex = String(getPref("tintHex", "#FF66CC"));
  const fontSize = Number(getPref("fontSize", 64)) || 64;
  const posX = Number(getPref("posX", 195)) || 195;
  const posY = Number(getPref("posY", 140)) || 140;
  const glyph = String(getPref("glyph", "(◕‿◕✿)"));
  const imageURL = String(getPref("imageURL", ""));
  const showSeconds = !!getPref("showSeconds", true);
  const showDate = !!getPref("showDate", true);

  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return {
      r: parseInt(h.substring(0, 2), 16) / 255,
      g: parseInt(h.substring(2, 4), 16) / 255,
      b: parseInt(h.substring(4, 6), 16) / 255
    };
  }

  const rgb = hexToRgb(tintHex);
  const color = cls("UIColor").colorWithRed_green_blue_alpha_(rgb.r, rgb.g, rgb.b, 1.0);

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
      const old = win.viewWithTag_(tag);
      if (old) old.removeFromSuperview();
    } catch (e) {}
  }

  let label = null;
  let glyphLabel = null;
  let dateLabel = null;
  let bgView = null;

  function setupViews(win) {
    removeIfExists(win, 987654);
    removeIfExists(win, 987655);
    removeIfExists(win, 987656);
    removeIfExists(win, 987657);

    if (imageURL && imageURL.indexOf("http") === 0) {
      try {
        const url = cls("NSURL").URLWithString_(imageURL);
        const data = url ? cls("NSData").dataWithContentsOfURL_(url) : null;
        const img = data ? cls("UIImage").imageWithData_(data) : null;
        if (img) {
          bgView = cls("UIImageView").alloc().init();
          bgView.setImage_(img);
          bgView.setFrame_([posX - 80, posY - 100, 160, 160]);
          bgView.setAlpha_(0.35);
          bgView.setTag_(987655);
          win.addSubview_(bgView);
        }
      } catch (e) { log("AnimeClock image err: " + e); }
    }

    label = cls("UILabel").alloc().init();
    label.setFrame_([posX - 180, posY - fontSize * 0.7, 360, fontSize * 1.4]);
    label.setTextAlignment_(1);
    label.setBackgroundColor_(cls("UIColor").clearColor());
    if (color) label.setTextColor_(color);
    label.setTag_(987654);

    let font = null;
    try {
      font = cls("UIFont").fontWithName_size_("Chalkduster", fontSize);
    } catch (e) {}
    if (!font) {
      try { font = cls("UIFont").boldSystemFontOfSize_(fontSize); } catch (e) {}
    }
    if (font) label.setFont_(font);

    try {
      const layer = label.layer();
      if (layer && color) {
        layer.setShadowColor_(color.CGColor());
        layer.setShadowOpacity_(0.9);
        layer.setShadowRadius_(8);
        layer.setShadowOffset_([0, 0]);
      }
    } catch (e) {}

    win.addSubview_(label);

    if (showDate) {
      dateLabel = cls("UILabel").alloc().init();
      dateLabel.setFrame_([posX - 180, posY - fontSize * 1.2, 360, 30]);
      dateLabel.setTextAlignment_(1);
      dateLabel.setBackgroundColor_(cls("UIColor").clearColor());
      if (color) dateLabel.setTextColor_(color);
      const fdate = cls("UIFont").systemFontOfSize_(Math.max(14, fontSize * 0.25));
      if (fdate) dateLabel.setFont_(fdate);
      dateLabel.setTag_(987657);
      win.addSubview_(dateLabel);
    }

    if (glyph) {
      glyphLabel = cls("UILabel").alloc().init();
      glyphLabel.setFrame_([posX - 180, posY + fontSize * 0.5, 360, 40]);
      glyphLabel.setTextAlignment_(1);
      glyphLabel.setBackgroundColor_(cls("UIColor").clearColor());
      if (color) glyphLabel.setTextColor_(color);
      const f2 = cls("UIFont").systemFontOfSize_(Math.max(18, fontSize * 0.38));
      if (f2) glyphLabel.setFont_(f2);
      glyphLabel.setTag_(987656);
      win.addSubview_(glyphLabel);
    }

    try {
      const sysClocks = views("SBLockScreenClockView");
      if (sysClocks && sysClocks.length) {
        for (let i = 0; i < sysClocks.length; i++) {
          sysClocks[i].setAlpha_(0);
        }
      }
    } catch (e) {}
  }

  function tick() {
    try {
      const win = getMainWindow();
      if (!win) return;
      if (!label || !win.viewWithTag_(987654)) {
        setupViews(win);
      }

      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");
      const text = showSeconds ? (hh + ":" + mm + ":" + ss) : (hh + ":" + mm);
      label.setText_(text);

      if (glyphLabel && glyph) {
        glyphLabel.setText_(glyph);
      }

      if (dateLabel && showDate) {
        const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
        const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
        const dateText = days[now.getDay()] + ", " + now.getDate() + ". " + months[now.getMonth()];
        dateLabel.setText_(dateText);
      }
    } catch (e) {
      log("AnimeClock tick err: " + e);
    }
  }

  tick();
  if (typeof every === "function") {
    every(500, tick);
  } else if (typeof setInterval === "function") {
    setInterval(tick, 500);
  }
})();
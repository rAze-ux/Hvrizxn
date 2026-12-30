// @name DuoBar Safe
// @id hvrizxn.duobar
// @version 1.0.0
// @author rAze-ux

(() => {
  function getPref(key, def) {
    try { if (typeof pref === "function") { const v = pref(key); if (v !== undefined && v !== null) return v; } } catch (e) {}
    return def;
  }

  if (!getPref("enabled", true)) return;

  const showPercent = !!getPref("showPercent", true);
  const showWifi = !!getPref("showWifi", true);
  const showCell = !!getPref("showCell", true);
  const fontSize = Number(getPref("fontSize", 12)) || 12;
  const offsetX = Number(getPref("offsetX", 0)) || 0;
  const offsetY = Number(getPref("offsetY", 0)) || 0;

  function getStatusBarWindow() {
    try {
      const bars = views("STUIStatusBar");
      if (bars && bars.length) {
        const sb = bars[0];
        const win = sb.window ? sb.window() : null;
        if (win) return win;
        const sup = sb.superview ? sb.superview() : null;
        if (sup && sup.window) return sup.window();
      }
    } catch (e) {}
    try {
      const app = cls("UIApplication").sharedApplication();
      const wins = app.windows();
      if (wins) {
        for (let i = 0; i < wins.count(); i++) {
          const w = wins.objectAtIndex_(i);
          const bars = views("STUIStatusBar");
          if (bars && bars.length) return w;
        }
      }
    } catch (e) {}
    return null;
  }

  let label = null;

  function createIfNeeded(win) {
    if (label && win.viewWithTag_(0x44554F)) return;
    try {
      const old = win.viewWithTag_(0x44554F);
      if (old) old.removeFromSuperview();
    } catch (e) {}

    label = cls("UILabel").alloc().init();
    label.setTag_(0x44554F);
    label.setBackgroundColor_(cls("UIColor").clearColor());
    label.setTextColor_(cls("UIColor").whiteColor());
    label.setFont_(cls("UIFont").boldSystemFontOfSize_(fontSize));
    label.setTextAlignment_(1);
    label.setFrame_([0, 0, 140, 20]);
    win.addSubview_(label);
  }

  function update() {
    try {
      const win = getStatusBarWindow();
      if (!win) return;
      createIfNeeded(win);

      const bounds = win.bounds();
      const W = bounds ? bounds.size.width : 440;
      const H = bounds ? bounds.size.height : 59;

      const x = W - 150 + offsetX;
      const y = 10 + offsetY;
      label.setFrame_([x, y, 140, 20]);

      let text = "";
      if (showPercent) {
        const dev = cls("UIDevice").currentDevice();
        dev.setBatteryMonitoringEnabled_(true);
        const lvl = Number(dev.batteryLevel()) || 0;
        let pct = Math.round(lvl * 100);
        const st = Number(dev.batteryState()) || 0;
        if (st === 1 || st === 2) pct = 100;
        text += "🔋" + pct + "% ";
      }
      if (showWifi) text += "📶 ";
      if (showCell) text += "📡";

      label.setText_(text);
    } catch (e) {
      log("DuoBarSafe err: " + e);
    }
  }

  update();
  if (typeof setInterval === "function") setInterval(update, 1000);
  else if (typeof every === "function") every(1000, update);
})();
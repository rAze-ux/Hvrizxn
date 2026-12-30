import json, os

root = r"C:\Hvrizxn\larp_repo"
os.makedirs(root, exist_ok=True)
base = "https://raw.githubusercontent.com/rAze-ux/Hvrizxn/main/larp_repo"

repotweaks = {
  "repoName": "Hvrizxn Larp Tweaks",
  "author": "rAze-ux",
  "tweaks": [
    {
      "id": "hvrizxn.2nd",
      "name": "2nd",
      "description": "Секунды в статус-баре",
      "version": "1.0.0",
      "symbol": "clock",
      "author": "rAze-ux",
      "scriptURL": base + "/2nd.js"
    },
    {
      "id": "hvrizxn.atria",
      "name": "Atria",
      "description": "Скрытие подписей иконок и настройка дока",
      "version": "1.0.0",
      "symbol": "square.grid.2x2",
      "author": "rAze-ux",
      "scriptURL": base + "/atria.js"
    },
    {
      "id": "hvrizxn.cylinder",
      "name": "Cylinder",
      "description": "3D-эффект иконок (Cylinder)",
      "version": "1.0.0",
      "symbol": "cube",
      "author": "rAze-ux",
      "scriptURL": base + "/cylinder.js"
    },
    {
      "id": "hvrizxn.milkyway",
      "name": "MilkyWay",
      "description": "Звёздный/частичный эффект на рабочем столе",
      "version": "1.0.0",
      "symbol": "sparkles",
      "author": "rAze-ux",
      "scriptURL": base + "/milkyway.js"
    },
    {
      "id": "hvrizxn.nethud",
      "name": "NetHUD",
      "description": "HUD-индикатор поверх SpringBoard",
      "version": "1.0.0",
      "symbol": "wifi",
      "author": "rAze-ux",
      "scriptURL": base + "/nethud.js"
    }
  ]
}

with open(os.path.join(root, "repotweaks.json"), "w", encoding="utf-8") as f:
    json.dump(repotweaks, f, ensure_ascii=False, indent=2)

files = {}

files["2nd.js"] = r'''// @param: switch | showSeconds | Показывать секунды | true
(() => {
  const enabled = typeof showSeconds !== "undefined" ? showSeconds : true;
  if (!enabled) return;

  const fmt = r_msg2(r_msg2(r_class("NSDateFormatter"), "alloc"), "init");
  const fmtStr = r_nsstr("HH:mm:ss");
  r_msg2(fmt, "setDateFormat:", fmtStr);
  r_msg2(fmtStr, "release");

  function findStatusLabels(view, depth, out) {
    if (!view || depth > 8) return;
    try {
      if (r_msg2(view, "isKindOfClass:", r_class("UILabel"))) {
        const text = r_msg2(view, "text");
        if (text) {
          const t = String(r_msg2(r_nsstr(""), "length"));
        }
        out.push(view);
      }
    } catch (e) {}
    const arr = r_msg2(view, "subviews");
    if (!arr) return;
    const count = r_msg2(arr, "count");
    for (let i = 0; i < count; i++) {
      findStatusLabels(r_msg2(arr, "objectAtIndex:", i), depth + 1, out);
    }
  }

  setInterval(() => {
    try {
      const app = r_msg2_main(r_class("UIApplication"), "sharedApplication");
      const win = r_msg2_main(app, "keyWindow");
      const labels = [];
      findStatusLabels(win, 0, labels);
      const now = r_msg2(r_class("NSDate"), "date");
      const str = r_msg2(fmt, "stringFromDate:", now);
      for (let i = 0; i < labels.length && i < 2; i++) {
        r_msg2_main(labels[i], "setText:", str);
      }
    } catch (e) { log("2nd err: " + e); }
  }, 1000);
})();
'''

files["atria.js"] = r'''// @param: switch | hideLabels | Скрыть подписи | true
// @param: slider | dockAlpha | Прозрачность дока | 1.0 | 0.0-1.0
// @param: slider | iconScale | Масштаб иконок | 1.0 | 0.7-1.2
(() => {
  const hideLabels = typeof hideLabels !== "undefined" ? hideLabels : true;
  const dockAlpha = typeof dockAlpha !== "undefined" ? dockAlpha : 1.0;
  const iconScale = typeof iconScale !== "undefined" ? iconScale : 1.0;

  const num = (v) => r_msg2(r_class("NSNumber"), "numberWithDouble:", v);

  function apply(view, depth) {
    if (!view || depth > 8) return;
    try {
      if (hideLabels && r_msg2(view, "isKindOfClass:", r_class("SBIconLabelView"))) {
        r_msg2_main(view, "setAlpha:", 0);
      }
      if (r_msg2(view, "isKindOfClass:", r_class("SBDockView"))) {
        r_msg2_main(view, "setAlpha:", dockAlpha);
      }
      if (r_msg2(view, "isKindOfClass:", r_class("SBIconView"))) {
        const layer = r_msg2_main(view, "layer");
        r_msg2(layer, "setValue:forKeyPath:", num(iconScale), r_nsstr("transform.scale"));
      }
    } catch (e) {}
    const arr = r_msg2(view, "subviews");
    if (!arr) return;
    const count = r_msg2(arr, "count");
    for (let i = 0; i < count; i++) {
      apply(r_msg2(arr, "objectAtIndex:", i), depth + 1);
    }
  }

  setInterval(() => {
    try {
      const app = r_msg2_main(r_class("UIApplication"), "sharedApplication");
      const win = r_msg2_main(app, "keyWindow");
      apply(win, 0);
    } catch (e) { log("Atria err: " + e); }
  }, 500);
})();
'''

files["cylinder.js"] = r'''// @param: slider | rotation | Сила поворота | 90 | 0-180
// @param: switch | reverse | Реверс | false
(() => {
  const rotation = typeof rotation !== "undefined" ? rotation : 90;
  const reverse = typeof reverse !== "undefined" ? reverse : false;
  const num = (v) => r_msg2(r_class("NSNumber"), "numberWithDouble:", v);
  const keyRotY = r_nsstr("transform.rotation.y");
  const keyScale = r_nsstr("transform.scale");
  const keyTransZ = r_nsstr("transform.translation.z");
  const keyPosX = r_nsstr("layer.position.x");
  const keyWidth = r_nsstr("bounds.size.width");

  function collectIcons(view, depth, out) {
    if (!view || depth > 8) return;
    try {
      if (r_msg2(view, "isKindOfClass:", r_class("SBIconView"))) out.push(view);
    } catch (e) {}
    const arr = r_msg2(view, "subviews");
    if (!arr) return;
    const count = r_msg2(arr, "count");
    for (let i = 0; i < count; i++) {
      collectIcons(r_msg2(arr, "objectAtIndex:", i), depth + 1, out);
    }
  }

  setInterval(() => {
    try {
      const app = r_msg2_main(r_class("UIApplication"), "sharedApplication");
      const win = r_msg2_main(app, "keyWindow");
      const widthNum = r_msg2(win, "valueForKeyPath:", keyWidth);
      const W = widthNum ? Number(r_msg2(widthNum, "doubleValue")) || 390 : 390;

      const icons = [];
      collectIcons(win, 0, icons);

      for (let i = 0; i < icons.length; i++) {
        const v = icons[i];
        const layer = r_msg2_main(v, "layer");
        const posNum = r_msg2(layer, "valueForKeyPath:", keyPosX);
        const px = posNum ? Number(r_msg2(posNum, "doubleValue")) : 0;

        let x = (px / W) * 2 - 1;
        x = Math.max(-1.25, Math.min(1.25, x));
        const strength = rotation / 90;
        const angle = (reverse ? 1 : -1) * 0.24 * strength * x;
        const scale = Math.max(0.9, 1 - 0.045 * x * x);
        const transZ = -18 * strength * x * x;

        r_msg2(layer, "setValue:forKeyPath:", num(angle), keyRotY);
        r_msg2(layer, "setValue:forKeyPath:", num(scale), keyScale);
        r_msg2(layer, "setValue:forKeyPath:", num(transZ), keyTransZ);
      }
    } catch (e) { log("Cylinder err: " + e); }
  }, 80);
})();
'''

files["milkyway.js"] = r'''// @param: color | tintHex | Цвет звёзд | #66CCFF
// @param: slider | rate | Плотность частиц | 4 | 1-20
(() => {
  const hex = (typeof tintHex !== "undefined" ? tintHex : "#66CCFF").replace("#", "");
  const rate = typeof rate !== "undefined" ? rate : 4;
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  const str = r_nsstr(r + " " + g + " " + b + " 1.0");
  const ci = r_msg2(r_class("CIColor"), "colorWithString:", str);
  const ui = r_msg2(r_class("UIColor"), "colorWithCIColor:", ci);
  r_msg2(str, "release");

  const emitter = r_msg2(r_class("CAEmitterLayer"), "layer");
  const cell = r_msg2(r_class("CAEmitterCell"), "emitterCell");
  r_msg2(cell, "setBirthRate:", rate);
  r_msg2(cell, "setLifetime:", 8);
  r_msg2(cell, "setVelocity:", 18);
  r_msg2(cell, "setScale:", 0.4);
  r_msg2(cell, "setColor:", r_msg2(ui, "CGColor"));

  const arr = r_msg2(r_class("NSArray"), "arrayWithObject:", cell);
  r_msg2(emitter, "setEmitterCells:", arr);

  let attached = false;
  setInterval(() => {
    try {
      const app = r_msg2_main(r_class("UIApplication"), "sharedApplication");
      const win = r_msg2_main(app, "keyWindow");
      const layer = r_msg2_main(win, "layer");
      r_msg2_main(layer, "addSublayer:", emitter);
    } catch (e) { log("MilkyWay err: " + e); }
  }, 3000);
})();
'''

files["nethud.js"] = r'''// @param: switch | enabled | Включить HUD | true
// @param: color | tintHex | Цвет текста | #66CCFF
(() => {
  const enabled = typeof enabled !== "undefined" ? enabled : true;
  if (!enabled) return;
  const hex = (typeof tintHex !== "undefined" ? tintHex : "#66CCFF").replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  const num = (v) => r_msg2(r_class("NSNumber"), "numberWithDouble:", v);
  const colorStr = r_nsstr(r + " " + g + " " + b + " 1.0");
  const ci = r_msg2(r_class("CIColor"), "colorWithString:", colorStr);
  const ui = r_msg2(r_class("UIColor"), "colorWithCIColor:", ci);
  r_msg2(colorStr, "release");

  const label = r_msg2(r_msg2(r_class("UILabel"), "alloc"), "init");
  r_msg2_main(label, "setTextColor:", ui);
  const font = r_msg2(r_class("UIFont"), "systemFontOfSize:", 12);
  r_msg2_main(label, "setFont:", font);
  r_msg2_main(label, "setBackgroundColor:", ui);

  r_msg2_main(label, "setValue:forKeyPath:", num(110), r_nsstr("bounds.size.width"));
  r_msg2_main(label, "setValue:forKeyPath:", num(24), r_nsstr("bounds.size.height"));
  r_msg2_main(label, "setValue:forKeyPath:", num(70), r_nsstr("center.x"));
  r_msg2_main(label, "setValue:forKeyPath:", num(40), r_nsstr("center.y"));

  setInterval(() => {
    try {
      const app = r_msg2_main(r_class("UIApplication"), "sharedApplication");
      const win = r_msg2_main(app, "keyWindow");
      r_msg2_main(win, "addSubview:", label);

      const now = new Date();
      const t = now.toTimeString().slice(0, 8);
      const s = r_nsstr("NET " + t);
      r_msg2_main(label, "setText:", s);
      r_msg2(s, "release");
    } catch (e) { log("NetHUD err: " + e); }
  }, 1000);
})();
'''

for name, content in files.items():
    with open(os.path.join(root, name), "w", encoding="utf-8") as f:
        f.write(content)

print("OK: создано в", root)

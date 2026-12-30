// @param: color | tintHex | Цвет звёзд | #66CCFF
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

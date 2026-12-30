// @param: switch | enabled | Включить HUD | true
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

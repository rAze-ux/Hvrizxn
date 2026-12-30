// @param: switch | showSeconds | Показывать секунды | true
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

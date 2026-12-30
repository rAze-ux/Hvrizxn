// @param: switch | hideLabels | Скрыть подписи | true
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

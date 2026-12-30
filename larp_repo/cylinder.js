// @param: slider | rotation | Сила поворота | 90 | 0-180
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

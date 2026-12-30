// @name Cylinder 3D
// @id hvrizxn.cylinder
// @version 1.0.0
// @author rAze-ux

try {
  hook("SBIconView", "layoutSubviews", (self, orig) => {
    orig();
    try {
      const cx = self.center().x;
      let x = (cx / device.width) * 2 - 1;
      x = Math.max(-1.25, Math.min(1.25, x));
      const strength = 1.0;
      const angle = -0.24 * strength * x;
      const scale = Math.max(0.9, 1 - 0.045 * x * x);
      const c = Math.cos(angle) * scale;
      const s = Math.sin(angle) * scale;
      self.layer().setTransform([c, 0, -s, 0, 0, scale, 0, 0, s, 0, c, 0, 0, 0, -1 / 1200, 1]);
      self.layer().setAnchorPoint([0.5, 0.5]);
    } catch (e) {}
  });
} catch (e) {
  console.log("Cylinder error: " + e);
}
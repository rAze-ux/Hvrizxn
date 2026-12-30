// @name Icon Bounce
// @id hvrizxn.iconbounce
// @version 1.0.0
// @author rAze-ux

try {
  let idx = 0;
  hook("SBIconView", "layoutSubviews", (self, orig) => {
    orig();
    try {
      const phase = ((idx++ * 0.137) + 0.11) % 1;
      const bounce = 0.62 + 0.28 * phase;
      const wiggle = 0.38 + 0.20 * phase;
      self.layer().setTransform([1, 0, 0, 0, 0, bounce, wiggle * 0.02, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    } catch (e) {}
  });
} catch (e) {
  console.log("IconBounce error: " + e);
}
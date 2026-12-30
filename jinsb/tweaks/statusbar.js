// @name Status Bar Color
// @id hvrizxn.statusbar
// @version 1.0.0
// @author rAze-ux

try {
  hook("STUIStatusBar", "layoutSubviews", (self, orig) => {
    orig();
    try {
      self.setTintColor([1, 1, 1, 1]);
    } catch (e) {}
  });
} catch (e) {
  console.log("StatusBar error: " + e);
}
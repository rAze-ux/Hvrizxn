// @name Anime Clock
// @id hvrizxn.animeclock
// @version 1.0.0
// @author rAze-ux

try {
  hook("SBClockApplicationIcon", "layoutSubviews", (self, orig) => {
    orig();
    try {
      const img = cls("UIImage").imageNamed("fc_anime_a_dyn_island");
      if (img) self.setIconImage(img);
    } catch (e) {}
  });
} catch (e) {
  console.log("AnimeClock error: " + e);
}
// @name Anime Clock
// @id hvrizxn.animeclock
// @version 1.0.0
// @author rAze-ux

try {
  hook("SBClockApplicationIcon", "layoutSubviews", (self, orig) => {
    orig();
    try {
      const img = cls("UIImage").imageNamed_("fc_anime_a_dyn_island");
      if (img) self.setIconImage_(img);
    } catch (e) {}
  });
} catch (e) {
  log("AnimeClock error: " + e);
}
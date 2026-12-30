// @name Home Screen Snow
// @id hvrizxn.snow
// @version 1.0.0
// @author rAze-ux

try {
  const W = device.width;
  const H = device.height;
  const emitter = cls("CAEmitterLayer").layer();
  emitter.setFrame_([0, 0, W, H]);
  emitter.setEmitterPosition_([W / 2, -20]);
  emitter.setEmitterShape_("line");
  emitter.setEmitterMode_("surface");

  const cell = cls("CAEmitterCell").emitterCell();
  cell.setBirthRate_(2);
  cell.setLifetime_(13);
  cell.setVelocity_(35);
  cell.setVelocityRange_(25);
  cell.setYAcceleration_(-18);
  cell.setScale_(0.35);
  cell.setScaleRange_(0.2);
  cell.setAlphaSpeed_(-0.025);
  cell.setSpinRange_(2.5);
  cell.setContents_(cls("UIImage").imageNamed_("flake").CGImage());
  emitter.setEmitterCells_([cell]);

  hook("SBIconListView", "didMoveToWindow", (self, orig) => {
    orig();
    try { self.layer().addSublayer_(emitter); } catch (e) {}
  });
} catch (e) {
  log("Snow error: " + e);
}
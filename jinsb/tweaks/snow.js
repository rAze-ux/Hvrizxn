// @name Home Screen Snow
// @id hvrizxn.snow
// @version 1.0.0
// @author rAze-ux

try {
  const W = device.width;
  const H = device.height;
  const emitter = cls("CAEmitterLayer").layer();
  emitter.setFrame([0, 0, W, H]);
  emitter.setEmitterPosition([W / 2, -20]);
  emitter.setEmitterShape("line");
  emitter.setEmitterMode("surface");

  const cell = cls("CAEmitterCell").emitterCell();
  cell.setBirthRate(2);
  cell.setLifetime(13);
  cell.setVelocity(35);
  cell.setVelocityRange(25);
  cell.setYAcceleration(-18);
  cell.setScale(0.35);
  cell.setScaleRange(0.2);
  cell.setAlphaSpeed(-0.025);
  cell.setSpinRange(2.5);
  cell.setContents(cls("UIImage").imageNamed("flake").CGImage());
  emitter.setEmitterCells([cell]);

  hook("SBIconListView", "didMoveToWindow", (self, orig) => {
    orig();
    try { self.layer().addSublayer(emitter); } catch (e) {}
  });
} catch (e) {
  console.log("Snow error: " + e);
}
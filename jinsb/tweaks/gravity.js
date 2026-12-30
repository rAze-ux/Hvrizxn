// @name Gravity Effect
// @id hvrizxn.gravity
// @version 1.0.0
// @author rAze-ux

try {
  let animator = null;
  hook("SBIconListView", "didMoveToWindow", (self, orig) => {
    orig();
    try {
      animator = cls("UIDynamicAnimator").alloc().initWithReferenceView(self);
      const gravity = cls("UIGravityBehavior").alloc().initWithItems(views("SBIconView"));
      gravity.setMagnitude(1.0);
      gravity.setGravityDirection([0, 1]);
      animator.addBehavior(gravity);
    } catch (e) {}
  });
} catch (e) {
  console.log("Gravity error: " + e);
}
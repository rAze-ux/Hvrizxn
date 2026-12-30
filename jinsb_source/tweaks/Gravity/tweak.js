// @name Gravity Effect
// @id hvrizxn.gravity
// @version 1.0.0
// @author rAze-ux

try {
  let animator = null;
  hook("SBIconListView", "didMoveToWindow", (self, orig) => {
    orig();
    try {
      animator = cls("UIDynamicAnimator").alloc().initWithReferenceView_(self);
      const gravity = cls("UIGravityBehavior").alloc().initWithItems_(views("SBIconView"));
      gravity.setMagnitude_(1.0);
      gravity.setGravityDirection_([0, 1]);
      animator.addBehavior_(gravity);
    } catch (e) {}
  });
} catch (e) {
  log("Gravity error: " + e);
}
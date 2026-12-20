import { expect, it } from "vitest";
import { OrthographicCamera, PerspectiveCamera, Vector3 } from "three";
import { capture, restorePose } from "./cameraViews";
it("round trips both projections and rejects invalid poses before mutation", () => {
  for (const c of [new PerspectiveCamera(), new OrthographicCamera()]) {
    const target = new Vector3(1, 2, 3);
    c.position.set(6, 7, 8);
    c.zoom = 4;
    const pose = capture(c, target);
    c.position.setScalar(0);
    c.zoom = 1;
    target.setScalar(0);
    expect(restorePose(c, target, { ...pose, zoom: NaN })).toBe(false);
    expect(restorePose(c, target, { ...pose, ortho: !pose.ortho })).toBe(false);
    expect(c.zoom).toBe(1);
    expect(restorePose(c, target, pose)).toBe(true);
    expect(capture(c, target)).toEqual(pose);
  }
});

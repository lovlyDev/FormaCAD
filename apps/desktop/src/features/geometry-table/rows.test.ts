import { it, expect } from "vitest";
import { Group, Mesh, BoxGeometry } from "three";
import { geometryRows } from "./rows";
it("reports transformed indexed bounds, rejects ambiguous picks and ignores overlays", () => {
  const root = new Group(),
    m = new Mesh(new BoxGeometry(2, 3, 4));
  m.name = "x";
  root.add(m);
  root.scale.x = 3;
  m.geometry.userData.formaFaceTriangleCounts = [4, 8];
  const overlay = m.clone();
  overlay.userData.formaSelectionOverlay = true;
  m.add(overlay);
  expect(geometryRows(root)).toMatchObject([
    { size: [6, 3, 4], triangles: 12, faces: 2, selectable: true },
  ]);
  root.add(m.clone());
  expect(geometryRows(root).every((r) => !r.selectable)).toBe(true);
  root.children.pop();
  root.visible = false;
  expect(geometryRows(root)[0].selectable).toBe(false);
});

import { Box3, Mesh, Vector3, type Object3D } from "three";
import { faceTriangleCounts } from "../viewer/faceSelection";
import { cadEdges } from "../viewer/edgeSelection";
export function geometryRows(root: Object3D, allowed?: ReadonlySet<string>|null) {
  root.updateWorldMatrix(true, true);
  const meshes: Mesh[] = [];
  root.traverse((m) => {
    if (
      m instanceof Mesh &&
      !m.userData.formaSelectionOverlay &&
      m.geometry.getAttribute("position")
    )
      meshes.push(m);
  });
  const counts = new Map<string, number>();
  for (const m of meshes) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
  return meshes.map((m) => {
    const box = new Box3(),
      v = new Vector3();
    const positions = m.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++)
      box.expandByPoint(
        v.fromBufferAttribute(positions, i).applyMatrix4(m.matrixWorld),
      );
    let visible = true;
    m.traverseAncestors((parent) => {
      if (!parent.visible) visible = false;
    });
    return {
      key: m.uuid,
      id: m.name,
      selectable:
        Boolean(m.name) && counts.get(m.name) === 1 && visible && (allowed?.has(m.uuid) ?? m.visible),
      size: box.getSize(v).toArray(),
      triangles: Math.floor((m.geometry.index?.count ?? positions.count) / 3),
      faces: faceTriangleCounts(m)?.length,
      edges: cadEdges(m)?.length,
    };
  });
}

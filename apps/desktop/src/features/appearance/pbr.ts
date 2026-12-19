import {
  Mesh,
  MeshStandardMaterial,
  type Material,
  type Object3D,
} from "three";
export type Finish = { color: string; metalness: number; roughness: number };
export type Finishes = Record<string, Finish>;
export function bodyMeshes(root: Object3D) {
  const meshes: Mesh[] = [];
  root.traverse((m) => {
    if (m instanceof Mesh && m.name && !m.userData.formaSelectionOverlay)
      meshes.push(m);
  });
  const counts = new Map<string, number>();
  for (const m of meshes) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
  return new Map(
    meshes
      .filter(
        (m) =>
          counts.get(m.name) === 1 &&
          [m.material].flat().every((x) => x instanceof MeshStandardMaterial),
      )
      .map((m) => [m.name, m]),
  );
}
export function finishFor(values: Finishes, id: string) {
  const f = values?.[id];
  return f &&
    /^#[a-f0-9]{6}$/i.test(f.color) &&
    [f.metalness, f.roughness].every(
      (n) => Number.isFinite(n) && n >= 0 && n <= 1,
    )
    ? f
    : undefined;
}
export function paint(material: Material, f?: Finish) {
  if (!f || !(material instanceof MeshStandardMaterial)) return;
  material.color.set(f.color);
  material.metalness = f.metalness;
  material.roughness = f.roughness;
}
export function paintExport(root: Object3D, values: Finishes) {
  for (const [id, m] of bodyMeshes(root)) {
    const f = finishFor(values, id);
    if (!f) continue;
    const copy = (source: Material) => {
      const clone = source.clone();
      paint(clone, f);
      return clone;
    };
    m.material = Array.isArray(m.material)
      ? m.material.map(copy)
      : copy(m.material);
  }
}

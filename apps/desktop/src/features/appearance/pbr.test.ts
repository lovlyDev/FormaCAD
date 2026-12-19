import { it, expect } from "vitest";
import { Group, Mesh, BoxGeometry, MeshStandardMaterial } from "three";
import { applyBodyAppearance } from "../viewer/appearance/bodyAppearance";
import { exportMesh } from "../../lib/files";
import { bodyMeshes, finishFor } from "./pbr";
const values = { part: { color: "#ff0000", metalness: 0.8, roughness: 0.2 } };
it("exports selected PBR in glTF without xray or selection and restores source", async () => {
  const root = new Group(),
    source = new MeshStandardMaterial(),
    mesh = new Mesh(new BoxGeometry(), source);
  mesh.name = "part";
  root.add(mesh);
  const restore = applyBodyAppearance(root, "xray", "part", true, [], values);
  expect(mesh.material.metalness).toBe(0.8);
  const blob = await exportMesh(root, "glb", null, values);
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
  const json = JSON.parse(
    new TextDecoder().decode(
      buffer.slice(20, 20 + new DataView(buffer).getUint32(12, true)),
    ),
  );
  expect(json.materials[0].pbrMetallicRoughness).toMatchObject({
    baseColorFactor: [1, 0, 0, 1],
    metallicFactor: 0.8,
    roughnessFactor: 0.2,
  });
  restore();
  expect(mesh.material).toBe(source);
  expect(source.metalness).toBe(0);
});
it("rejects ambiguous targets and invalid preferences", () => {
  const root = new Group(),
    m = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  m.name = "part";
  root.add(m, m.clone());
  expect(bodyMeshes(root).size).toBe(0);
  expect(
    finishFor({ part: { ...values.part, roughness: 2 } }, "part"),
  ).toBeUndefined();
});

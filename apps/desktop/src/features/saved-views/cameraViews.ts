import {
  OrthographicCamera,
  PerspectiveCamera,
  Vector3,
  type Camera,
} from "three";
export type Pose = {
  position: number[];
  target: number[];
  up: number[];
  zoom: number;
  ortho: boolean;
};
export type NamedView = { name: string; pose: Pose };
export function capture(camera: Camera, target: Vector3): Pose {
  return {
    position: camera.position.toArray(),
    target: target.toArray(),
    up: camera.up.toArray(),
    zoom: (camera as PerspectiveCamera).zoom,
    ortho: camera instanceof OrthographicCamera,
  };
}
export function validPose(p: Pose) {
  return (
    !!p &&
    typeof p.ortho === "boolean" &&
    Number.isFinite(p.zoom) &&
    p.zoom > 0 &&
    [p.position, p.up, p.target].every(
      (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite),
    ) &&
    new Vector3().fromArray(p.up).lengthSq() > 0 &&
    p.position.some((x, i) => x !== p.target[i])
  );
}
export function restorePose(camera: Camera, target: Vector3, p: Pose) {
  if (
    !validPose(p) ||
    !(
      camera instanceof PerspectiveCamera ||
      camera instanceof OrthographicCamera
    ) ||
    p.ortho !== camera instanceof OrthographicCamera
  )
    return false;
  camera.position.fromArray(p.position);
  camera.up.fromArray(p.up);
  target.fromArray(p.target);
  camera.zoom = p.zoom;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  return true;
}

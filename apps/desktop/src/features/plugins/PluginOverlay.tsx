import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Color, type Object3D } from "three";
import { useWorkspace } from "../../stores/workspace";
import { cadWorldFrame } from "../transform/viewport/renderBasis";
import { guestRequest } from "./guest";
import { usePluginOverlay } from "./overlayState";

interface Drawing { vertices: number[]; color: [number,number,number] | null }
const noPick = () => {};

export function PluginOverlay({object, light}: {object: Object3D; light: boolean}) {
  const layer = usePluginOverlay(s => s.layer);
  const project = useWorkspace(s => s.project);
  const binding = useWorkspace(s => s.sourceBinding);
  const selected = useWorkspace(s => s.selected);
  const request = useMemo(() => layer && project && project.id === layer.projectId &&
    binding?.openingId === layer.opening && (!binding || binding.projectId === project.id)
    ? guestRequest(layer,project,binding,selected ? [{kind:"body",bodyId:selected}] : []) : null,
    [binding,project,layer,selected]);
  const [result,setResult] = useState<{request: typeof request; light: boolean; data: Drawing}>();
  useEffect(() => {
    if (!request) return;
    let live = true;
    const timer = setTimeout(() => {
      void invoke<Drawing>("plugins_overlay",{request,light}).then(data => {
        if (live) setResult({request,light,data});
      }).catch(error => {
        if (live) usePluginOverlay.setState({layer:null,error});
      });
    },80);
    return () => {live = false; clearTimeout(timer);};
  },[request,light]);
  const positions = useMemo(() => new Float32Array(result?.data.vertices ?? []),[result]);
  if (!request || result?.request !== request || result.light !== light || !positions.length) return null;
  const color = result.data.color ? new Color(...result.data.color) : light ? "#005e9a" : "#7bd9ff";
  return <lineSegments name="forma.plugin.overlay" raycast={noPick} matrixAutoUpdate={false}
    matrix={cadWorldFrame(object.userData.formaNativeCadPreview ? object : null)}>
    <bufferGeometry key={positions.length}>
      <bufferAttribute attach="attributes-position" args={[positions,3]} />
    </bufferGeometry>
    <lineBasicMaterial color={color} toneMapped={false} />
  </lineSegments>;
}

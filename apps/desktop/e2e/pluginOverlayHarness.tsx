import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Object3D, type LineSegments } from "three";
import { useState } from "react";
import { useWorkspace } from "../src/stores/workspace";
import { usePluginOverlay } from "../src/features/plugins/overlayState";
import { PluginOverlay } from "../src/features/plugins/PluginOverlay";
import type { Project } from "../src/types";

const object = new Object3D();
const guest = {pluginId:"test", contributionId:"axes", version:"1.0.0"};
function Probe() {
  useFrame(({scene}) => {
    const line = scene.getObjectByName("forma.plugin.overlay") as LineSegments | undefined;
    document.body.dataset.overlay = String(line?.geometry.attributes.position.getX(1) ?? "none");
  });
  return null;
}
function Demo() {
  const [light,set] = useState(true);
  return <>
    <button id="theme" onClick={() => set(!light)}>Theme</button>
    <button id="toggle" onClick={() => usePluginOverlay.getState().toggle(guest)}>Layer</button>
    <Canvas><PluginOverlay object={object} light={light} /><Probe /></Canvas>
  </>;
}
export function mount() {
  const root = document.createElement("section");
  root.style.cssText = "position:fixed;inset:0;background:white;z-index:10000";
  document.body.appendChild(root);
  useWorkspace.setState({project:{id:"a",currentRevision:"r1"} as Project, sourceBinding:null});
  const old = (window as any).__TAURI_INTERNALS__;
  (window as any).__TAURI_INTERNALS__ = {...old,invoke(command: string,args: any) {
    if(command !== "plugins_overlay") return old?.invoke(command,args);
    return Promise.resolve({vertices:[0,0,0,args.light ? 1 : 2,0,0],color:null});
  }};
  createRoot(root).render(<Demo />);
}

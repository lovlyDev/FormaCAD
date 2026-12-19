import {Appearance} from "../../appearance/Appearance";
import { useContext,useEffect } from "react";
import type * as THREE from "three";
import type { RenderMode } from "../renderMode";
import { applyBodyAppearance } from "./bodyAppearance";
const none: readonly string[] = [];
export function useBodyAppearance(object: THREE.Group, mode: RenderMode, selected: string | null, light: boolean, also: readonly string[] = none) {
  const [values]=useContext(Appearance);
  useEffect(() => applyBodyAppearance(object, mode, selected, light, also, values), [object, mode, selected, light, also, values]);
}

import { create } from "zustand";
import { useWorkspace } from "../../stores/workspace";
import type { Guest } from "./guest";

interface Layer extends Guest {projectId: string; opening?: string}
interface State { layer: Layer | null; error: unknown; toggle: (guest: Guest) => void }
export const usePluginOverlay = create<State>((set) => ({
  layer: null, error: null,
  toggle: guest => {
    const {project,sourceBinding} = useWorkspace.getState();
    if (!project) return;
    set(({layer}) => ({error: null, layer: layer?.projectId === project.id &&
      layer.opening === sourceBinding?.openingId && layer.pluginId === guest.pluginId &&
      layer.contributionId === guest.contributionId && layer.version === guest.version ?
      null : {...guest,projectId: project.id,opening: sourceBinding?.openingId}}));
  },
}));

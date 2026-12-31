import { useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { errorText, t } from "../../i18n";
import { useWorkspace } from "../../stores/workspace";
import { usePlugins } from "./usePluginCommands";
import { guestRequest } from "./guest";
import type { Notice } from "./api";

interface Snapshot {opening:string; revision:string | null; selection:string}
export function eventTopics(prev: Snapshot | null, next:Snapshot) {
  if (!prev || next.opening !== prev.opening) return ["project-opened"];
  return [prev.revision !== next.revision && "revision-changed",
    prev.selection !== next.selection && "selection-changed"].filter(Boolean);
}
export function usePluginEvents(notify:(s:string)=>void,fail:(s:string)=>void) {
  const {data} = usePlugins();
  const project = useWorkspace(s => s.project);
  const source = useWorkspace(s => s.sourceBinding);
  const selected = useWorkspace(s => s.selected);
  const face = useWorkspace(s => s.selectedFace);
  const edge = useWorkspace(s => s.selectedEdge);
  const previous = useRef<Snapshot | null>(null);
  useEffect(() => {
    if (!project) {previous.current = null;return;}
    if (!data || (source && source.projectId !== project.id)) return;
    const selection = face ? [{kind:"face",bodyId:face.bodyId,key:"face:"+face.faceOrdinal}]
      : edge ? [{kind:"edge",bodyId:edge.bodyId,key:edge.semanticKey ?? "edge:"+edge.edgeOrdinal}]
      : selected ? [{kind:"body",bodyId:selected}] : [];
    const next = {opening:source?.openingId ?? project.id,revision:project.currentRevision,selection:JSON.stringify(selection)};
    const topics = eventTopics(previous.current,next);
    let live = true;
    const timer = setTimeout(async () => {
      previous.current = next;
      for (const plugin of data) {
        if (!plugin.enabled || plugin.problem) continue;
        for (const {id,topic} of plugin.manifest.contributes.events ?? []) {
          if (!live || !topics.includes(topic)) continue;
          const request = guestRequest({pluginId:plugin.manifest.id,version:plugin.active,contributionId:id},
            project,source,selection);
          try {
            const notices = await invoke<Notice[]>("plugins_event",{request,topic});
            if (live) for (const item of notices) notify(t("{{value0}}: {{value1}}",{value0:plugin.manifest.name,value1:item.message}));
          } catch (e) {if (live) fail(errorText(e));}
        }
      }
    },120);
    return () => {live=false;clearTimeout(timer);};
  },[project,source,selected,face,edge,data,notify,fail]);
}

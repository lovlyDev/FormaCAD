import { Channel, invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import { t, errorText } from "../../i18n";
import { useWorkspace } from "../../stores/workspace";
import { guestRequest } from "./guest";
import type { RunTarget } from "./pluginUi";
import type { FieldValue } from "./api";

type Status = {id:string; step:number};
type Run = {cancelled:boolean; id?:string};
function stop(run: Run) {
  run.cancelled = true;
  if (run.id) void invoke("plugins_cancel_job",{id:run.id}).catch(() => undefined);
}

export function usePluginJob(notify:(s:string)=>void, fail:(s:string)=>void) {
  const running = useRef<Run | null>(null);
  const [status,setStatus] = useState<{title:string;step:number} | null>(null);
  const projectId = useWorkspace(s => s.project?.id);
  const revision = useWorkspace(s => s.project?.currentRevision);
  const opening = useWorkspace(s => s.sourceBinding?.openingId);
  useEffect(() => () => {if (running.current) stop(running.current);},[projectId,revision,opening]);
  function start(target: RunTarget, params: Record<string,FieldValue>, title:string, selection:unknown[]) {
    const {project,sourceBinding} = useWorkspace.getState();
    if (!project) return;
    if (running.current) {fail(t("PLUGIN_JOB_BUSY"));return;}
    const run:Run = {cancelled:false};
    const request = guestRequest({pluginId:target.plugin.manifest.id,version:target.plugin.active,
      contributionId:target.contributionId},project,sourceBinding,selection);
    const progress = new Channel<Status>();
    running.current = run;
    setStatus({title,step:0});
    progress.onmessage = ({id,step}) => {
      run.id = id;
      if (run.cancelled || running.current !== run) {stop(run);return;}
      setStatus({title,step});
    };
    void invoke<string | null>("plugins_job",{request,params,progress}).then(text => {
      if (!run.cancelled && text !== null) notify(t("{{value0}}: {{value1}}",{value0:title,value1:text}));
    }).catch(e => {if (!run.cancelled) fail(errorText(e));}).finally(() => {
      if (running.current === run) {running.current = null;setStatus(null);}
    });
  }
  return {start,status,cancel:() => {if (running.current) stop(running.current);}};
}

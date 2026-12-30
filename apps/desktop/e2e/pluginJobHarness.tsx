import { createRoot } from "react-dom/client";
import { usePluginJob } from "../src/features/plugins/usePluginJob";
import { JobStatus } from "../src/features/plugins/JobStatus";
import { setLocale } from "../src/i18n";
import { useWorkspace } from "../src/stores/workspace";
import type { RunTarget } from "../src/features/plugins/pluginUi";
import type { Project } from "../src/types";

function Demo(){
  const job=usePluginJob(console.log,console.error);
  const target={plugin:{manifest:{id:"sample"},active:"1.0.0"},kind:"job",contributionId:"demo"} as RunTarget;
  return job.status ? <JobStatus {...job.status} cancel={job.cancel}/> :
    <button id="job-start" onClick={()=>job.start(target,{},"Probe",[])}>Start</button>;
}
export function mount(locale:"ru"|"en"){
  setLocale(locale);
  const root=document.createElement("section");
  root.style.cssText="position:fixed;inset:0;z-index:10000";
  document.body.appendChild(root);
  useWorkspace.setState({project:{id:"a",currentRevision:"r1"} as Project,sourceBinding:null});
  let done: (value:null)=>void;
  const old=(window as any).__TAURI_INTERNALS__;
  (window as any).__TAURI_INTERNALS__={...old, transformCallback:()=>1,invoke(command:string,args:any){
    if(command==="plugins_job"){
      args.progress.onmessage({id:"ticket",step:3});
      return new Promise(resolve=>{done=resolve;});
    }
    if(command==="plugins_cancel_job" && args.id==="ticket"){done(null);return Promise.resolve();}
    return old?.invoke(command,args);
  }};
  createRoot(root).render(<Demo/>);
}

import { createRoot } from "react-dom/client";
import { setLocale } from "../src/i18n";
import { useWorkspace } from "../src/stores/workspace";
import { ToolDialog } from "../src/features/plugins/ToolDialog";
import type { RunTarget } from "../src/features/plugins/pluginUi";
import type { Project } from "../src/types";

export function mount(locale: "ru" | "en") {
  setLocale(locale);
  const el = document.createElement("div");
  document.body.appendChild(el);
  const target = {kind: "tool", contributionId: "place", plugin: {
    translations: {}, manifest: {id: "sphere-test", api: "1.0"}
  }} as RunTarget;
  useWorkspace.setState({project: {id: "a", currentRevision: "r1"} as Project});
  const old = (window as any).__TAURI_INTERNALS__;
  (window as any).__TAURI_INTERNALS__ = { ...old, invoke(command: string, args: any) {
    if (command !== "plugins_run") return old?.invoke(command,args);
    const message = args.request.kind.tool;
    el.dataset.phase = message;
    return Promise.resolve({message,notices:[]});
  }};
  createRoot(el).render(<ToolDialog target={target} title="Place" fields={[
    {key:"fixed", label:"Fixed",type:"boolean",default:false}
  ]} disabled={false} close={() => {el.dataset.closed = "yes";}}
    confirm={(_,values) => {el.dataset.confirmed = String(values.fixed);}} />);
}

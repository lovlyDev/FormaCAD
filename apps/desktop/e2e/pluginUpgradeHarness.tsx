import { createRoot } from "react-dom/client";
import { setLocale } from "../src/i18n";
import { useWorkspace } from "../src/stores/workspace";
import { PluginRunDialog } from "../src/features/plugins/PluginRunDialog";
import { usePluginUi, type RunTarget } from "../src/features/plugins/pluginUi";
import type { Project } from "../src/types";

export function mount(locale: "ru" | "en") {
  setLocale(locale);
  const pin = {id: "p123_operation", pluginId: "sphere-test", contributionId: "ball", version: "1.0.0"};
  const program = JSON.stringify({pluginFeatures: [pin, {...pin, id: "foreign", pluginId: "another"}]});
  useWorkspace.setState({project: {currentRevision: "r1", revisions: [{id: "r1", program}]} as Project});
  const target = {kind: "feature", contributionId: "ball", plugin: {
    active: "1.1.0", translations: {}, manifest: {id: pin.pluginId, api: "1.0", name: "Sphere",
      contributes: {features: [{id: "ball", title: "Test", params: []}]}}
  }} as RunTarget;
  usePluginUi.getState().openRun(target);
  const container = document.createElement("div");
  document.body.appendChild(container);
  createRoot(container).render(<PluginRunDialog disabled={false}
    onRun={action => {container.dataset.result = JSON.stringify(action.upgrade);}} />);
}

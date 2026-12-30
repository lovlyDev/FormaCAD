import { usePlugins } from "./usePluginCommands";
import { usePluginUi } from "./pluginUi";
import { pluginText } from "./pluginText";
import { t } from "../../i18n";

export function SelectionActions({id, close}: {id: string; close: () => void}) {
  const {data = []} = usePlugins();
  return <>{data.filter(p => p.enabled && !p.problem).flatMap(plugin => {
    const c = plugin.manifest.contributes;
    return [...(c.tools ?? []).map(item => ({kind: "tool" as const, item})),
      ...c.commands.map(item => ({kind: "command" as const, item}))]
      .filter(({item}) => item.when === "selection")
      .map(({kind,item}) => <button type="button" key={[plugin.manifest.id,kind,item.id].join("/")}
        onClick={() => {
          close();
          usePluginUi.getState().openRun({plugin,kind,contributionId:item.id,selection:[{kind:"feature",featureId:id}]});
        }}>{t("{{value0}}: {{value1}}",{value0:pluginText(plugin.translations,plugin.manifest.name),
          value1:pluginText(plugin.translations,item.title)})}</button>);
  })}</>;
}

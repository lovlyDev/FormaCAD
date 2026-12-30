import { useEffect, useRef, useState } from "react";
import { Modal, Button } from "../../components/ui";
import { errorText, t } from "../../i18n";
import { useWorkspace } from "../../stores/workspace";
import { runPlugin, type FieldValue, type FormField } from "./api";
import { PluginForm, formValid } from "./PluginForm";
import type { RunTarget } from "./pluginUi";
import { initialValues } from "./pluginText";

type Values = Record<string, FieldValue>;
export function ToolDialog({ target, title, fields, disabled, close, confirm }: {
  target: RunTarget; title: string; fields: FormField[]; disabled: boolean; close: () => void;
  confirm: (target: RunTarget, values: Values) => void;
}) {
  const [base] = useState(() => useWorkspace.getState());
  const current = useWorkspace(s => s.project === base.project && s.sourceBinding === base.sourceBinding);
  const [values, setValues] = useState(() => initialValues(fields));
  const [preview, setPreview] = useState<{values: Values; message: string}>();
  const [failure, setFailure] = useState("");
  const started = useRef(false);
  const valid = formValid(fields, values);
  const available = !!base.project && current && !disabled;
  const [invoke] = useState(() => (tool: "begin" | "update" | "cancel", params: Values) => {
    const source = base.sourceBinding?.kind === "folder" ? base.sourceBinding.source : undefined;
    return runPlugin({ project: base.project!, pluginId: target.plugin.manifest.id,
      contributionId: target.contributionId, params, kind: {tool}, prompt: title,
      source: source && {sourceId: source.sourceId, commitId: source.commitId},
      selection: target.selection ?? (base.selected ? [{kind: "body", bodyId: base.selected}] : []) });
  });
  useEffect(() => {
    if (!available || !valid) return;
    let live = true;
    const timer = setTimeout(() => {
      const phase = started.current ? "update" : "begin";
      started.current = true;
      void invoke(phase, values).then(result => {
        if (live) {setFailure(""); setPreview({values, message: result.message ?? ""});}
      }).catch(e => { if (live) setFailure(errorText(e)); });
    }, 160);
    return () => { live = false; clearTimeout(timer); };
  }, [available, valid, values, invoke]);
  const cancel = () => {
    if (started.current && current) void invoke("cancel", preview?.values ?? initialValues(fields)).catch(() => undefined);
    close();
  };
  return <Modal open onClose={cancel} title={title} description={t("Preview tool settings before applying changes.")}>
    <PluginForm fields={fields} values={values} onChange={setValues} translations={target.plugin.translations} disabled={!available} />
    <p role="status">{!current ? t("PROJECT_SNAPSHOT_CHANGED") : failure || (preview?.values === values ? preview.message : "")}</p>
    <div className="modal-actions">
      <Button onClick={cancel}>{t("Cancel")}</Button>
      <Button className="primary" disabled={!available || !valid || !!failure || preview?.values !== values}
        onClick={() => {close(); confirm(target, values);}}>{t("Apply tool")}</Button>
    </div>
  </Modal>;
}

import { useState } from "react";
import { Download } from "lucide-react";
import { IconButton } from "../../components/ui";
import { t } from "../../i18n";
import type { Project } from "../../types";
import { ExportProjectBundleDialog } from "./ExportProjectBundleDialog";

export function ExportProjectBundleControl({ project, onExport }: { project: Project; onExport: (project: Project, redactConversation: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return <><IconButton label={t("Export project bundle")} onClick={() => setOpen(true)}><Download size={14} /></IconButton>
    <ExportProjectBundleDialog open={open} close={() => setOpen(false)} project={project} onExport={onExport} />
  </>;
}

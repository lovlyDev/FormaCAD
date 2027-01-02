import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { FileOutput } from "lucide-react";
import { IconButton } from "../../components/ui";
import { errorText, getLocale, t } from "../../i18n";
import type { Project } from "../../types";
import { isFolderWriteOpeningCurrent } from "../project-sources/folderWriteResult";
import type { FolderWriteOpening } from "../project-sources/useFolderWriteAction";

interface Props {
  project: Project;
  opening: FolderWriteOpening;
  reportSaved: (text: string) => void;
  reportError: (text: string) => void;
}

export function FolderStepExport({ project, opening, reportSaved, reportError }: Props) {
  const [pending, setPending] = useState(false);
  const source = project.revisions.find(r => r.id === project.currentRevision)?.source;
  if (!source || !/\.st(e)?p$/i.test(source)) return null;

  async function save() {
    if (pending || !isFolderWriteOpeningCurrent(opening)) return;
    setPending(true);
    try {
      const saved = await invoke<string | null>("export_folder_step", {
        projectId: opening.projectId,
        sourceId: opening.source.sourceId,
        expectedCommitId: opening.source.commitId,
        locale: getLocale(),
      });
      if (saved && isFolderWriteOpeningCurrent(opening)) {
        reportSaved(t("STEP exported to {{value0}}", { value0: saved }));
      }
    } catch (error) {
      if (isFolderWriteOpeningCurrent(opening)) reportError(errorText(error));
    } finally {
      setPending(false);
    }
  }

  return <IconButton label={t("Export saved STEP")} disabled={pending} onClick={() => void save()}>
    <FileOutput size={14} />
  </IconButton>;
}

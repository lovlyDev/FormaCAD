import { t } from "../../i18n";
import type { Project } from "../../types";
import { captureApply } from "../model-apply/capturedApply";
import { commitIges, type IgesInput } from "./igesApi";
import type { ProjectSourceBinding } from "../project-sources/sourceBinding";
import { managedActionSource } from "../project-sources/sourceAction";
export function captureIgesImport(project: Project, input: IgesInput, sourceSha256: string, sourceBinding?: ProjectSourceBinding | null) {
  if (sourceBinding?.kind === "folder") return null;
  const action = sourceBinding ? managedActionSource(project.id, sourceBinding) : null;
  if (action && !action.isCurrent()) return null;
  if (input.projectId !== project.id || input.expectedRevision !== project.currentRevision || !/^[a-f0-9]{64}$/.test(sourceSha256)) return null;
  const prompt = t("Imported IGES: {{value0}}", { value0: input.name });
  const captured = captureApply(project, "", prompt, sourceBinding?.openingId);
  const request=Object.freeze({...input});
  return { captured, invoke: async () => {
    action?.assertCurrent();
    // Preserve a confirmed publication receipt. The shared adoption gate uses
    // captured.sourceOpeningId to avoid applying it to a later opening.
    return commitIges(request, sourceSha256, prompt);
  } };
}

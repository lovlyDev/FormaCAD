import { getLocale } from "../../i18n";
import type { Project } from "../../types";
import type { ProjectSourceBinding } from "../project-sources/sourceBinding";

export interface Guest {pluginId: string; version: string; contributionId: string}
export function guestRequest(guest: Guest, project: Project, binding: ProjectSourceBinding | null, selection?: unknown[]) {
  if (binding && binding.projectId !== project.id) throw new Error("PROJECT_SNAPSHOT_CHANGED");
  const source = binding?.kind === "folder" ? binding.source : null;
  return { pluginId: guest.pluginId, version: guest.version, contributionId: guest.contributionId,
    projectId: project.id, revision: project.currentRevision ?? null, locale: getLocale(), selection,
    source: source && {sourceId: source.sourceId, commitId: source.commitId} };
}

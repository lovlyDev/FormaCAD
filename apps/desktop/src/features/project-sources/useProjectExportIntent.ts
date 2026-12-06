import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "../../stores/workspace";
import type { Project } from "../../types";
import { isSourceCurrent, type ProjectSourceBinding } from "./sourceBinding";

export interface ProjectExportTarget {
  readonly project: Project;
  readonly source: ProjectSourceBinding;
  readonly isCurrent: () => boolean;
  readonly assertCurrent: () => void;
}

function matches(project: Project, source: ProjectSourceBinding) {
  const active = useWorkspace.getState();
  return source.projectId === project.id && active.project?.id === project.id &&
    active.project.currentRevision === project.currentRevision &&
    isSourceCurrent(active.sourceBinding, source);
}

/** A dialog retains its original opening and saved revision, never just an ID. */
export function useProjectExportIntent(onOpen: () => void, onClose: () => void) {
  const project = useWorkspace(state => state.project);
  const source = useWorkspace(state => state.sourceBinding);
  const [target, setTarget] = useState<ProjectExportTarget | null>(null);
  const callbacks = useRef({ onOpen, onClose });
  callbacks.current = { onOpen, onClose };
  const current = !!target && matches(target.project, target.source);

  useEffect(() => {
    if (target && !current) {
      setTarget(null);
      callbacks.current.onClose();
    }
  }, [target, current, project, source]);

  return {
    target,
    current,
    open() {
      const active = useWorkspace.getState();
      if (!active.project || !active.sourceBinding || active.busy || active.sourceBinding.projectId !== active.project.id) return false;
      const project = active.project, source = active.sourceBinding;
      setTarget(Object.freeze({ project, source, isCurrent: () => matches(project, source), assertCurrent() {
        if (!matches(project, source)) throw new Error("PROJECT_SNAPSHOT_CHANGED");
      } }));
      callbacks.current.onOpen();
      return true;
    },
    close() {
      setTarget(null);
      callbacks.current.onClose();
    },
  };
}

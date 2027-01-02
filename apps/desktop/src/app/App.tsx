import { applicationMenus } from "../features/main-menu/applicationMenus";
import { useBodyVisibility } from "../features/visibility/useBodyVisibility";
import { bodyVisible } from "../features/visibility/visibilityModel";
import { copyProjectForEditing } from "../features/project-access/projectAccessApi";
import { readProjectSnapshot } from "../features/project-catalog/api";
import { invalidateProjectCatalog } from "../features/project-catalog/cache";
import { useProjectCatalog } from "../features/project-catalog/useProjectCatalog";
import { useProjectNavigation } from "../features/project-catalog/useProjectNavigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listen } from "@tauri-apps/api/event";
import {
  AlertCircle,
  Box,
  ChevronDown,
  CircleCheck,
  Download,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import * as THREE from "three";
import { version as appVersion } from "../../package.json";
import { Button, IconButton, Modal, Select } from "../components/ui";
import { Updates } from "../components/Updates";
import { AccountButton } from "../features/account/AccountButton";
import { ActivityPanel } from "../features/activity-log/ActivityPanel";
import { candidateSourceStatus } from "../features/agents/candidateSource";
import { agentPermissionPreview } from "../features/agents/permissionPreview";
import type { CandidateReviewData } from "../features/agents/review/CandidateReview";
import { AssistantPanel } from "../features/assistant/AssistantPanel";
import { CadTaskIndicator } from "../features/cad-tasks/CadTaskIndicator";
import { CommandPalette } from "../features/command-palette/CommandPalette";
import { prepareProjectImport } from "../features/import/projectImport";
import { MainMenu } from "../features/main-menu/MainMenu";
import {
  assertApplyBase,
  captureApply,
} from "../features/model-apply/capturedApply";
import { useCommittedScene } from "../features/model-apply/useCommittedScene";
import { useModelApply } from "../features/model-apply/useModelApply";
import { useRevisionEvents } from "../features/model-apply/useRevisionEvents";
import { Outliner } from "../features/outliner/Outliner";
import { PluginHost } from "../features/plugins/PluginHost";
import {
  pluginPaletteCommands,
  usePlugins,
} from "../features/plugins/usePluginCommands";
import { ProjectAccessNotice } from "../features/project-access/ProjectAccessNotice";
import {useWorkspaceSourceAccess} from "../features/project-sources/useWorkspaceSourceAccess";
import {managedActionSource} from "../features/project-sources/sourceAction";
import {Pickable} from "../features/geometry-table/pickable";
import {Appearance,useFinishes} from "../features/appearance/Appearance";
import {useSourcePreference} from "../features/project-sources/useSourcePreference";
import { ProjectFilesPanel } from "../features/project-files/ProjectFilesPanel";
import { ModelHistoryControls } from "../features/project-history/ModelHistoryControls";
import { RevisionList } from "../features/project-history/RevisionList";
import { useHistoryAction } from "../features/project-history/useHistoryAction";
import { folderHistoryAction } from "../features/project-history/folderHistoryAction";
import { useFolderWriteAction } from "../features/project-sources/useFolderWriteAction";
import { useFolderWriteConfirmation } from "../features/project-sources/useFolderWriteConfirmation";
import { isFolderWriteOpeningCurrent } from "../features/project-sources/folderWriteResult";
import { useFolderWriteAvailability } from "../features/project-sources/useFolderWriteAvailability";
import { FolderWriteNotice } from "../features/project-sources/FolderWriteNotice";
import { ExportProjectBundleControl } from "../features/project-bundle/ExportProjectBundleControl";
import { FolderStepExport } from "../features/project-sources/FolderStepExport";
import { exportFolderBundle } from "../features/project-bundle/folderBundle";
import { ExportProjectBundleDialog } from "../features/project-bundle/ExportProjectBundleDialog";
import { useProjectExportIntent } from "../features/project-sources/useProjectExportIntent";
import { decideScopedPermission, recheckPendingPermission, type ScopedPermissionAction } from "../features/project-sources/scopedPermission";
import { useFolderCopy } from "../features/project-sources/useFolderCopy";
import { recentFoldersKey } from "../features/project-sources/recentFoldersApi";
import { isSourceCurrent } from "../features/project-sources/sourceBinding";
import { writeFolderModel } from "../features/model-apply/folderModelAction";
import { FolderHistoryObservation } from "../features/project-history/FolderHistoryObservation";
import { PropertiesPanel } from "../features/properties/PropertiesPanel";
import { SelectionModelProperties } from "../features/reference-measurements/SelectionModelProperties";
import { StatusBar } from "../features/status-bar/StatusBar";
import { bodyLabel } from "../features/viewer/bodyLabel";
import { edgeLengthMm, edgeRadiusMm } from "../features/viewer/edgeSelection";
import { exportBodies } from "../features/viewer/exportBodies";
import { faceAreaMm2 } from "../features/viewer/faceSelection";
import { ModelViewport } from "../features/viewer/ModelViewport";
import { WorkspaceShell } from "../features/workspace-areas/WorkspaceShell";
import { showWorkspaceEditor } from "../features/workspace-areas/editorNavigation";
import { ProjectTabs } from "../features/project-tabs/ProjectTabs";
import { CadTaskPanel } from "../features/cad-tasks/CadTaskPanel";
import {
  errorText,
  fixedNumber,
  getLocale,
  rawError,
  systemText,
  t,
  useLocale,
} from "../i18n";
import {
  acknowledgeRecovery,
  cancelTask,
  confirmationSettings,
  convertStep,
  deleteProject,
  exportProjectBundle,
  exportStep,
  health,
  importProjectBundle,
  interruptedSessions,
  native,
  needsConfirmation,
  plan,
  readProjectFile,
  requestNativePermission,
  saveMesh,
  saveProject,
} from "../lib/api";
import { download, exportMesh, loadModel, readFile } from "../lib/files";
import { buildModel, disposeModel, inspectModel } from "../lib/model";
import { persist, usePersistentState } from "../lib/persistence";
import { workspacePaletteCommands } from "../features/command-palette/workspaceCommands";
import { readTypedCadDocument } from "../lib/typedCadDocument";
import { currentParameters, useWorkspace } from "../stores/workspace";
import { type Parameters, type Project, type ProjectFile } from "../types";
import { Dashboard } from "./Dashboard";
import {
  ActionReviewDialog,
  type PendingAction,
} from "./dialogs/ActionReviewDialog";
import { ExportDialog } from "./dialogs/ExportDialog";
import { TorusDialog } from "../features/add-menu/torus/TorusDialog";
import { DatumDialog, type DatumSourceOption } from "../features/add-menu/datum/DatumDialog";
import { FaceExtrusionDialog } from "../features/face-extrusion/FaceExtrusionDialog";
import { captureFaceExtrusion, faceExtrusionTarget } from "../features/face-extrusion/faceExtrusionCommand";
import type { FaceSelection } from "../features/viewer/faceSelection";
import type { EdgeSelection } from "../features/viewer/edgeSelection";
import { EdgeBlendDialog } from "../features/edge-blend/EdgeBlendDialog";
import { useIgesImport } from "../features/iges/useIgesImport";
import { IgesImportDialog } from "../features/iges/IgesImportDialog";
import { IgesExportReportDialog } from "../features/iges/IgesExportReportDialog";
import { exportIges, type IgesExportReceipt } from "../features/iges/igesApi";
import { offsetProfileBodies } from "../features/offset-profile/offsetProfileCommand";
import { mirrorBodies } from "../features/mirror-features/mirrorFeaturesCommand";
import { thickenIntent,type ThickenIntent } from "../features/thicken/thickenCommand";
import { BodyOperationDialog } from "../features/body-operations/BodyOperationDialog";
import { booleanBodies } from "../features/boolean-tool/booleanCommand";
import { edgeBlendTarget } from "../features/edge-blend/edgeBlendCommand";
import { ShellDialog } from "../features/shell/ShellDialog";
import { captureShell, shellFaces } from "../features/shell/shellCommand";
import { PatternDialog } from "../features/pattern/PatternDialog";
import { capturePattern, patternTarget } from "../features/pattern/patternCommand";
import { DuplicateBodyDialog } from "../features/duplicate-body/DuplicateBodyDialog";
import { captureDuplicateBody, duplicateBodyTarget } from "../features/duplicate-body/duplicateBodyCommand";
import { captureSeparateSolids } from "../features/separate-solids/separateSolidsCommand";
import { captureBodyGroupCommand } from "../features/body-groups/bodyGroupCommands";
import { datumSources } from "../features/add-menu/datum/datumSources";
import { captureDatum, type DatumKind } from "../features/add-menu/datum/datumModel";
import { captureTorus } from "../features/add-menu/torus/torusCommands";
import { NewProjectDialog } from "./dialogs/NewProjectDialog";
import { ParametersDialog } from "./dialogs/ParametersDialog";
import { ProgramDialog } from "./dialogs/ProgramDialog";
import { SettingsDialog } from "./dialogs/SettingsDialog";
import { RevisionComparison } from "./RevisionComparison";
const stamp = () => new Date().toISOString();
const legacyMotionPrompt = (text: string) =>
  text.startsWith("Добавь анимацию движения к текущей сборке.");
export default function App() {
  const locale = useLocale();
  const nav = useNavigate();
  const route = useParams();
  const projectId = route.folderProjectId ?? route.projectId;
  const folderRoute = route.folderProjectId !== undefined;
  const queryClient = useQueryClient();
  const applyModel = useModelApply();
  useRevisionEvents();
  const {
    project,
    sourceBinding,
    setProject,
    update,
    revise,
    busy,
    setBusy,
    error,
    setError,
    selected,
    selectedFace,
    selectedEdge,
    selectedEdges,
    setSelected,
  } = useWorkspace();
  const projectAccess = useWorkspaceSourceAccess(project?.id, sourceBinding, setError);
  const openingProject = !!projectId && !!project &&
    (projectId !== project.id || folderRoute !== (sourceBinding?.kind === "folder"));
  const editingBlocked = busy || !projectAccess.writable || openingProject;
  const { catalog, projects, unavailable } = useProjectCatalog();
  const { openProject, openFolder, createFolder, transferStep, recoverFolder } = useProjectNavigation(projectId, nav, setError, folderRoute);
  const recovery = useQuery({
    queryKey: ["recovery"],
    queryFn: interruptedSessions,
  });
  const [modal, setModal] = useState<
    "new" | "settings" | "export" | "palette" | "parameters" | "torus" | "datum" | "faceExtrusion" | "edgeBlend" | "shell" | "pattern" | "duplicateBody" | "boolean" | "split" | "thicken" | "mirrorFeatures" | "offsetProfile" | "igesImport" | "igesReport" | null
  >(null);
  const exportIntent = useProjectExportIntent(
    () => setModal("export"),
    () => setModal(current => current === "export" ? null : current),
  );
  const [torusTarget, setTorusTarget] = useState<{ id: string; revision: string | null } | null>(null);
  const [datumTarget, setDatumTarget] = useState<{ id: string; revision: string | null; kind: DatumKind; sources: DatumSourceOption[] } | null>(null);
  const [faceExtrusion, setFaceExtrusion] = useState<{ projectId: string; selection: FaceSelection; initialMm?: number } | null>(null);
  const [edgeBlend, setEdgeBlend] = useState<{ projectId: string; selection: readonly EdgeSelection[] } | null>(null);
  const [bodyToolTarget, setBodyToolTarget] = useState<{ projectId: string; revision: string | null; initialTarget: string; thicken?: ThickenIntent } | null>(null);
  const [shellSelection, setShellSelection] = useState<{ projectId: string; selection: FaceSelection } | null>(null);
  const [patternSelection, setPatternSelection] = useState<{ projectId: string; revision: string | null; bodyId: string } | null>(null);
  const [duplicateSelection, setDuplicateSelection] = useState<{ projectId: string; revision: string | null; bodyId: string; spacingMm: number } | null>(null);
  const datumTargetCurrent = !!datumTarget && project?.id === datumTarget.id
    && project.currentRevision === datumTarget.revision;
  const torusTargetCurrent = !!torusTarget && project?.id === torusTarget.id
    && project.currentRevision === torusTarget.revision;
  const agentEnvironment = useQuery({
    queryKey: ["health"],
    queryFn: health,
    enabled: native && (!!project || modal === "new"),
    staleTime: 60000,
  });
  const stateKey = `forma.ui.project.${project?.id ?? projectId ?? "home"}`;
  const [search, setSearch] = usePersistentState("forma.ui.search", "");
  const [renameTarget, setRenameTarget] = useState<Project | null>(null);
  const [renameName, setRenameName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [prompt, setPrompt] = useSourcePreference(`${stateKey}.prompt`, "",sourceBinding);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [attachments, setAttachments] = useSourcePreference<ProjectFile[]>(
    `${stateKey}.attachments`,
    [],sourceBinding,
  );
  const [notice, setNotice] = useState("");
  const [igesExportResult,setIgesExportResult]=useState<IgesExportReceipt|null>(null);
  const igesImport=useIgesImport({project,sourceBinding,routeProjectId:projectId??null,blocked:busy||openingProject,onError:setError,
    onNew:()=>{setAttachments([]);setModal("new");},onOpen:()=>setModal("igesImport"),
    onClose:()=>setModal(current=>current==="igesImport"?null:current)});
  const plugins = usePlugins(modal === "palette");
  const [liveEvents, setLiveEvents] = useState<
    { kind: string; text: string; createdAt: string }[]
  >([]);
  const [chatBusy, setChatBusy] = useState(false);
  const liveRef = useRef<{ kind: string; text: string; createdAt: string }[]>(
    [],
  );
  const [exportInfo, setExportInfo] = useState<
    Project["exports"][number] | null
  >(null);
  const [lockedBodies, setLockedBodies] = useSourcePreference<string[]>(
    `${stateKey}.lockedBodies`,
    [],sourceBinding,
  );
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(
    null,
  );
  const [compare, setCompare] = useSourcePreference<string | null>(
    `${stateKey}.compare`,
    null,sourceBinding,
  );
  const fileInput = useRef<HTMLInputElement>(null);
  const chatInput = useRef<HTMLTextAreaElement>(null);
  const parameters = currentParameters(project);
  const revision = project?.revisions.find(
    (r) => r.id === project.currentRevision,
  );
  const finishes = useFinishes(`${stateKey}.pbr.${revision?.id}`,sourceBinding);
  const committedScene = useCommittedScene(project, revision, sourceBinding, projectAccess.checking);
  const loadingModel = committedScene.loading;
  const emptyScene = useMemo(() => new THREE.Group(), []);
  const generatedFiles = new Set(
    project?.revisions
      .flatMap((r) => [r.preview, r.program ? r.source : undefined])
      .filter(Boolean),
  );
  const referenceFiles =
    project?.files.filter((f) => !generatedFiles.has(f.name)) ?? [];
  const chatMessages =
    project?.messages.filter(
      (message) => message.role !== "user" || !legacyMotionPrompt(message.text),
    ) ?? [];
  const geometryKey = JSON.stringify(parameters);
  const needsEmptyFallback = committedScene.hasFile || !!revision?.program;
  const model = useMemo(
    () =>
      needsEmptyFallback
        ? new THREE.Group()
        : buildModel(JSON.parse(geometryKey) as Parameters),
    [geometryKey, needsEmptyFallback],
  );
  const object =
    committedScene.object ?? (committedScene.hasFile ? emptyScene : model);
  const displayedObject = useRef(object);
  displayedObject.current = object;
  const pluginScene = useCallback(() => displayedObject.current, []);
  const displayedRevision = committedScene.hasFile
    ? project?.revisions.find(
        (item) =>
          committedScene.object &&
          item.id === committedScene.displayed?.revisionId,
      )
    : revision;
  const retainedLabel =
    displayedRevision && displayedRevision.id !== revision?.id
      ? t("Displayed model and properties: revision {{value0}}.", {
          value0:
            project!.revisions.findIndex(
              (item) => item.id === displayedRevision.id,
            ) + 1,
        })
      : null;
  const selectedBody = selected ? object.getObjectByName(selected) : undefined;
  const availableShellFaces = project && !compare && committedScene.interactive
    ? shellFaces(project, shellSelection?.selection ?? selectedFace, object)
    : [];
  const patternInput = project && patternSelection?.projectId === project.id &&
    patternSelection.revision === project.currentRevision
    ? patternTarget(project, patternSelection.bodyId) : null;
  const duplicateInput = project && duplicateSelection?.projectId === project.id &&
    duplicateSelection.revision === project.currentRevision
    ? duplicateBodyTarget(project, duplicateSelection.bodyId) : undefined;
  const openDuplicateBody = !editingBlocked && !pending && !modal && !compare && project && selected &&
    committedScene.interactive && selectedBody?.visible && !selectedBody.userData.formaSelectionLocked &&
    duplicateBodyTarget(project, selected)
    ? () => {
        const width = new THREE.Box3().setFromObject(selectedBody).getSize(new THREE.Vector3()).x;
        const spacingMm = Math.max(1, Math.min(10000, Math.ceil(width * 1.1)));
        setDuplicateSelection({ projectId: project.id, revision: project.currentRevision, bodyId: selected, spacingMm });
        setModal("duplicateBody");
      }
    : undefined;
  const selectedBodyLabel = selectedBody ? bodyLabel(selectedBody) : selected;
  const separation = !editingBlocked && !pending && !modal && !compare &&
    project && selectedBody && committedScene.interactive
    ? captureSeparateSolids(project, selectedBody) : null;
  const openSeparateSolids = separation ? () => {
    void ask(separation.captured.prompt, t("Create a separate body for each solid in the selection."),
      separation.name, async () => {
        setBusy(true, t("Построение геометрии"));
        try {
          await applyModel(separation.captured, { invoke: separation.invoke });
        } finally {
          setBusy(false);
        }
      }, "modify_project", separation.captured.base.id);
  } : undefined;
  const selectedLabel =
    selectedEdge && selectedEdge.revisionId === project?.currentRevision
      ? t("{{value0}} · CAD edge {{value1}}", {
          value0: selectedBodyLabel ?? selectedEdge.bodyId,
          value1: selectedEdge.edgeOrdinal,
        })
      : selectedFace && selectedFace.revisionId === project?.currentRevision
        ? t("{{value0}} · CAD face {{value1}}", {
            value0: selectedBodyLabel ?? selectedFace.bodyId,
            value1: selectedFace.faceOrdinal,
          })
        : selectedBodyLabel;
  const selectedFaceAreaMm2 =
    selectedFace &&
    selectedFace.revisionId === project?.currentRevision &&
    selectedBody instanceof THREE.Mesh
      ? faceAreaMm2(selectedBody, selectedFace.faceOrdinal)
      : null;
  const selectedEdgeLengthMm =
    selectedEdge &&
    selectedEdge.revisionId === project?.currentRevision &&
    selectedBody instanceof THREE.Mesh
      ? edgeLengthMm(selectedBody, selectedEdge.edgeOrdinal)
      : null;
  const selectedEdgeRadiusMm =
    selectedEdge &&
    selectedEdge.revisionId === project?.currentRevision &&
    selectedBody instanceof THREE.Mesh
      ? edgeRadiusMm(selectedBody, selectedEdge.edgeOrdinal)
      : null;
  const stats = useMemo(() => inspectModel(object), [object]);
  const [before, setBefore] = useState<THREE.Group | null>(null);
  const [hiddenBodies, setHiddenBodies] = usePersistentState<string[]>(
    `${stateKey}.hiddenBodies`,
    [],
  );
  const bodies = useMemo(() => {
    const result: THREE.Mesh[] = [];
    object.traverse((node) => {
      if (node instanceof THREE.Mesh) result.push(node);
    });
    return result;
  }, [object]);
  const visibility = useBodyVisibility(bodies, hiddenBodies, setHiddenBodies);
  const pickableMeshes = useMemo(() => new Set(bodies.flatMap((body,index) => {
    const key=`${index}:${body.name}`;
    return !lockedBodies.includes(key) && bodyVisible({hidden:hiddenBodies, isolated:visibility.isolated},key) ? [body.uuid] : [];
  })),[bodies,lockedBodies,hiddenBodies,visibility.isolated]);
  const booleanOptions = useMemo(() => {
    if (!project || compare || !committedScene.interactive) return [];
    const eligible = new Set(bodies.flatMap((body, index) => {
      const key = `${index}:${body.name}`;
      return !lockedBodies.includes(key) && bodyVisible({ hidden: hiddenBodies, isolated: visibility.isolated }, key)
        ? [body.name] : [];
    }));
    return booleanBodies(project).filter((body) => eligible.has(body.id));
  }, [bodies, compare, committedScene.interactive, hiddenBodies, lockedBodies, project, visibility.isolated]);
  const openBoolean = !editingBlocked && !pending && !modal && project && booleanOptions.length >= 2
    ? () => {
        const initialTarget = booleanOptions.find((body) => body.id === selected)?.id ?? booleanOptions[0].id;
        setBodyToolTarget({ projectId: project.id, revision: project.currentRevision, initialTarget });
        setModal("boolean");
      }
    : undefined;
  const offsetOptions=project?offsetProfileBodies(project).filter(body=>booleanOptions.some(eligible=>eligible.id===body.id)):[];
  const openOffsetProfile=!editingBlocked&&!pending&&!modal&&project&&offsetOptions.length?()=>{
    const initialTarget=offsetOptions.find(body=>body.id===selected)?.id??(offsetOptions.length===1?offsetOptions[0].id:"");
    setBodyToolTarget({projectId:project.id,revision:project.currentRevision,initialTarget});setModal("offsetProfile");
  }:undefined;
  const mirrorOptions = project ? mirrorBodies(project).filter(body=>booleanOptions.some(eligible=>eligible.id===body.id)) : [];
  const openMirrorFeatures = !editingBlocked && !pending && !modal && project && mirrorOptions.length
    ? () => {
        const initialTarget=mirrorOptions.find(body=>body.id===selected)?.id ?? (mirrorOptions.length===1?mirrorOptions[0].id:"");
        setBodyToolTarget({projectId:project.id,revision:project.currentRevision,initialTarget});setModal("mirrorFeatures");
      } : undefined;
  const thickenInput = project ? thickenIntent(project,selectedFace) : null;
  const openThicken = !editingBlocked && !pending && !modal && project && thickenInput && booleanOptions.some(body=>body.id===thickenInput.bodyId)
    ? () => {
        setBodyToolTarget({projectId:project.id,revision:project.currentRevision,initialTarget:thickenInput.bodyId,thicken:thickenInput});
        setModal("thicken");
      } : undefined;
  const openSplit = !editingBlocked && !pending && !modal && project && booleanOptions.length
    ? () => {
        const initialTarget = booleanOptions.find(body => body.id === selected)?.id ?? (booleanOptions.length === 1 ? booleanOptions[0].id : "");
        setBodyToolTarget({projectId:project.id,revision:project.currentRevision,initialTarget});
        setModal("split");
      } : undefined;
  useEffect(() => {
    bodies.forEach((body, index) => {
      body.userData.formaSelectionLocked = lockedBodies.includes(
        `${index}:${body.name}`,
      );
    });
  }, [bodies, lockedBodies]);
  useEffect(() => {
    let active = true;
    setBefore(null);
    const r = project?.revisions.find((r) => r.id === compare);
    if (!r) return;
    const file = project?.files.find((f) => f.name === (r.preview ?? r.source));
    if (file) {
      void loadModel(file, project?.id)
        .then((loaded) => {
          if (active) setBefore(loaded);
          else disposeModel(loaded);
        })
        .catch((e) => {
          if (active) setError(errorText(e));
        });
    } else setBefore(buildModel(r.parameters));
    return () => {
      active = false;
    };
  }, [compare, project?.id]);
  useEffect(() => {
    if (!native || !project?.id) return;
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    void listen<{ projectId: string; kind: string; text: string }>(
      "agent://progress",
      ({ payload }) => {
        if (payload.projectId !== project.id || payload.kind === "message")
          return;
        const previous = liveRef.current.at(-1);
        if (previous?.kind === payload.kind && previous.text === payload.text)
          return;
        const next = [
          ...liveRef.current,
          { kind: payload.kind, text: payload.text, createdAt: stamp() },
        ].slice(-100);
        liveRef.current = next;
        setLiveEvents(next);
      },
    )
      .then((stop) => {
        if (cancelled) stop();
        else unlisten = stop;
      })
      .catch((e) => setError(errorText(e)));
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [project?.id, setError]);
  useEffect(
    () => () => {
      if (before) disposeModel(before);
    },
    [before],
  );
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 5000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.code === "F3") {
        e.preventDefault();
        setModal("palette");
        return;
      }
      if (target.closest("input,textarea,[contenteditable=true]")) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.code === "KeyK") {
        e.preventDefault();
        setModal("palette");
      } else if (e.code === "KeyN") {
        e.preventDefault();
        setModal("new");
      } else if (e.code === "KeyO") {
        e.preventDefault();
        fileInput.current?.click();
      } else if (e.code === "KeyS") {
        e.preventDefault();
        if (project && !openingProject&&!editingBlocked){
          const action=managedActionSource(project.id,sourceBinding);if(!action.isCurrent())return;
          update(project)
            .then(() => {
              if(!action.isCurrent())return;
              refresh();
              setNotice(t("Project saved"));
            })
            .catch((e) => {if(action.isCurrent())setError(errorText(e));});}
      } else if (e.code === "KeyE" && e.shiftKey) {
        e.preventDefault();
        exportIntent.open();
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });
  function refresh() {
    invalidateProjectCatalog(queryClient);
    void queryClient.invalidateQueries({ queryKey: ["model-history"] });
  }
  async function finishFolderCreation(result: Promise<boolean | undefined>) {
    if (await result) {
      setModal(current => current === "new" ? null : current);
      void queryClient.invalidateQueries({ queryKey: recentFoldersKey });
    }
  }
  const historyAction = useHistoryAction(ask, refresh);
  const folderConfirmation = useFolderWriteConfirmation(sourceBinding);
  const folderAvailability = useFolderWriteAvailability(sourceBinding);
  const folderWrite = useFolderWriteAction(
    sourceBinding,
    () => { void queryClient.invalidateQueries({ queryKey: ["model-history"] }); },
    setError,
    folderAvailability.available,
  );
  const writeFolderHistory = folderHistoryAction(sourceBinding, folderWrite.write, folderConfirmation.confirm);
  const folderHistoryActive = sourceBinding?.kind === "folder";
  const folderCopy = useFolderCopy(sourceBinding, setNotice, setError);
  const folderProgramBlocked = !folderAvailability.available || busy || openingProject
    || folderWrite.busy || !!folderWrite.uncertain || !!pending;
  async function ask(
    title: string,
    description: string,
    detail: string,
    run: () => Promise<void>,
    action: ScopedPermissionAction = "modify_project",
    targetProjectId = project?.id,
    review?: CandidateReviewData,
    cancelled?: () => void,
  ) {
    const capturedReview=review?{...review,sourceBinding:review.sourceBinding===undefined?useWorkspace.getState().sourceBinding:review.sourceBinding}:undefined;
    const actionName = typeof action === "string" ? action : action.name;
    const assertCurrent = typeof action === "string" ? undefined : action.assertCurrent;
    try {
      assertCurrent?.();
      const withoutConfirmation = !review && !needsConfirmation(await confirmationSettings(), actionName);
      assertCurrent?.();
      if (withoutConfirmation) {
        await run();
        refresh();
        return;
      }
      const id =
        native && targetProjectId && !review
          ? await requestNativePermission(targetProjectId, actionName, detail)
          : undefined;
      await recheckPendingPermission(id, assertCurrent);
      setPending({
        title,
        description,
        detail,
        run,
        id,
        review:capturedReview,
        targetProjectId,
        cancelled,
        assertCurrent,
      });
    } catch (e) {
      cancelled?.();
      if (
        !targetProjectId ||
        useWorkspace.getState().project?.id === targetProjectId
      )
        setError(errorText(e));
    }
  }
  async function approve(allow: boolean) {
    const p = pending;
    if (!p) return;
    setPending(null);
    try {
      if (
        allow &&
        p.review &&
        candidateSourceStatus(
          useWorkspace.getState().project,
          p.review.base,
        ) !== "valid"
      )
        throw new Error(
          t("Модель изменилась во время ответа. Повторите запрос."),
        );
      // Review can take longer than a grant's five-minute lifetime. Request only at the decision.
      const permissionId =
        p.review &&
        native &&
        (!allow ||
          needsConfirmation(await confirmationSettings(), "modify_project"))
          ? await requestNativePermission(
              p.review.base.id,
              "modify_project",
              p.detail,
            )
          : p.id;
      await decideScopedPermission(permissionId, allow, p.assertCurrent);
      if (allow) await p.run();
      else {
        p.cancelled?.();
        setNotice(t("Action denied. No model changes were made."));
      }
    } catch (e) {
      p.cancelled?.();
      if (
        !p.targetProjectId ||
        useWorkspace.getState().project?.id === p.targetProjectId
      )
        setError(errorText(e));
    } finally {
      refresh();
    }
  }
  async function importStepIntoScene(p: Project, name: string) {
    await ask(
      t("Import STEP model"),
      t(
        "Run the local CAD converter and create a new revision with a 3D preview.",
      ),
      name,
      async () => {
        setBusy(true, t("Converting STEP"));
        try {
          setProject(await convertStep(p.id, name));
          refresh();
        } finally {
          setBusy(false);
        }
      },
      "convert_file",
      p.id,
    );
  }
  async function importFiles(files: FileList | null, expectedProjectId?: string) {
    if (!files?.length) return;
    try {
      if(expectedProjectId && useWorkspace.getState().project?.id!==expectedProjectId)return;
      if(igesImport.intercept(files))return;
      const importedFiles = await Promise.all(Array.from(files).map(readFile));
      if (expectedProjectId && useWorkspace.getState().project?.id !== expectedProjectId) return;
      if (!project) {
        setAttachments(importedFiles);
        setModal("new");
        return;
      }
      await ask(
        t("Import project files"),
        t("Copy these files into this project."),
        importedFiles
          .map((f) => `${f.name} · ${fixedNumber(f.size / 1024, 1)} ${t("KB")}`)
          .join("\n"),
        async () => {
          const p = useWorkspace.getState().project;
          if (!p || (expectedProjectId && p.id !== expectedProjectId)) return;
          const imported = await prepareProjectImport(p, importedFiles);
          await update(imported.project);
          if (!imported.hasMesh) {
            setAttachments((a) => [...a, ...importedFiles]);
            if (native && imported.step)
              await importStepIntoScene(
                useWorkspace.getState().project ?? imported.project,
                imported.step.name,
              );
            else setNotice(t("Files added to project attachments."));
          }
        },
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  async function captureScreenshot(data: string) {
    const id = project?.id;
    if (!id) return;
    try {
      const blob = await (await fetch(data)).blob();
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([blob], `viewport-${crypto.randomUUID()}.png`, { type: "image/png" }),
      );
      await importFiles(transfer.files, id);
      if (useWorkspace.getState().project?.id === id) chatInput.current?.focus();
    } catch (cause) {
      if (useWorkspace.getState().project?.id === id) setError(errorText(cause));
    }
  }
  async function send(request = prompt) {
    if (!project || editingBlocked || !request.trim()) return;
    const text = request.trim();
    const p = project;
    const sourceAction=managedActionSource(p.id,sourceBinding);
    let agentPreview: { description: string; detail: string };
    try {
      sourceAction.assertCurrent();
      agentPreview = await agentPermissionPreview(p, text);
      sourceAction.assertCurrent();
    } catch (cause) {
      if (sourceAction.isCurrent())
        setError(errorText(cause));
      return;
    }
    await ask(
      t("Connect to your AI agent"),
      agentPreview.description,
      agentPreview.detail,
      async () => {
        sourceAction.assertCurrent();
        setPrompt("");
        liveRef.current = [];
        setLiveEvents([]);
        setChatBusy(true);
        setBusy(true, t("Connecting to CLI"));
        try {
          await update({
            ...p,
            messages: [
              ...p.messages,
              {
                id: crypto.randomUUID(),
                role: "user",
                text,
                createdAt: stamp(),
              },
            ],
          });
          sourceAction.assertCurrent();
          const result = await plan(
            p,
            text,
            attachments.map((file) => file.name),
            selectedEdge?.revisionId === p.currentRevision
              ? selectedEdge
              : selectedFace?.revisionId === p.currentRevision
                ? selectedFace
                : null,
          );
          sourceAction.assertCurrent();
          setAttachments([]);
          const latest = useWorkspace.getState().project;
          if (!latest || candidateSourceStatus(latest, p) === "projectChanged")
            throw new Error(t("Project closed during the request"));
          await update({
            ...latest,
            messages: [
              ...latest.messages,
              ...liveRef.current
                .filter((e) => e.kind !== "message" && e.kind !== "error")
                .map((e) => ({
                  id: crypto.randomUUID(),
                  role: "event" as const,
                  text: e.text,
                  createdAt: e.createdAt,
                })),
              {
                id: crypto.randomUUID(),
                role: result.program ? "event" : "assistant",
                text: result.program
                  ? t("Программа получена. Модель ещё не построена.")
                  : result.message,
                createdAt: stamp(),
              },
            ],
          });
          sourceAction.assertCurrent();
          liveRef.current = [];
          setLiveEvents([]);
          setChatBusy(false);
          if (!result.program) return;
          setBusy(false);
          await ask(
            t("Построить модель"),
            result.message,
            result.program,
            async () => {
              sourceAction.assertCurrent();
              setBusy(true, t("Построение и проверка геометрии"));
              try {
                const current = useWorkspace.getState().project;
                if (
                  !current ||
                  candidateSourceStatus(current, p) === "projectChanged"
                )
                  throw new Error(t("Project closed during the request"));
                if (candidateSourceStatus(current, p) !== "valid")
                  throw new Error(
                    t("Модель изменилась во время ответа. Повторите запрос."),
                  );
                await applyModel(captureApply(p, result.program!, text,sourceAction.openingId), {
                  reviewPlan: result.reviewPlan,
                  assistantMessage: result.message,
                });
              } catch (error) {
                const current = useWorkspace.getState().project;
                if (sourceAction.isCurrent()&&current?.id === p.id)
                  await update({
                    ...current,
                    messages: [
                      ...current.messages,
                      {
                        id: crypto.randomUUID(),
                        role: "error",
                        text: rawError(error),
                        createdAt: stamp(),
                      },
                    ],
                  });
              } finally {
                setBusy(false);
              }
            },
            "modify_project",
            p.id,
            native && readTypedCadDocument(result.program)
              ? {
                  base: p,
                  source: result.program,
                  reviewPlan: result.reviewPlan,
                }
              : undefined,
          );
        } catch (e) {
          const latest = useWorkspace.getState().project;
          if (sourceAction.isCurrent()&&latest?.id === p.id)
            await update({
              ...latest,
              messages: [
                ...latest.messages,
                ...liveRef.current
                  .filter((e) => e.kind !== "message" && e.kind !== "error")
                  .map((e) => ({
                    id: crypto.randomUUID(),
                    role: "event" as const,
                    text: e.text,
                    createdAt: e.createdAt,
                  })),
                {
                  id: crypto.randomUUID(),
                  role: "error",
                  text: rawError(e),
                  createdAt: stamp(),
                },
              ],
            });
        } finally {
          setChatBusy(false);
          setBusy(false);
          setLiveEvents([]);
          liveRef.current = [];
        }
      },
      "run_agent",
    );
  }
  async function openReferenceFile(file: ProjectFile) {
    if (!project) return;
    try {
      if (native && /\.(step|stp)$/i.test(file.name)) {
        await ask(
          t("Import STEP model"),
          t(
            "Run the local CAD converter and create a new revision with a 3D preview.",
          ),
          file.name,
          async () => {
            setBusy(true, t("Converting STEP"));
            try {
              setProject(await convertStep(project.id, file.name));
              refresh();
            } finally {
              setBusy(false);
            }
          },
          "convert_file",
        );
        return;
      }
      const data = file.data ?? (await readProjectFile(project.id, file.name));
      download(await (await fetch(data)).blob(), file.name);
    } catch (cause) {
      setError(errorText(cause));
    }
  }
  return (
    <div className="app-shell">
      <Modal
        open={!!recovery.data?.length}
        title={t("Восстановление сессии")}
        description={t(
          "Работа агента была прервана. Последняя сохранённая модель и история доступны.",
        )}
        onClose={() => {
          void Promise.all(
            (recovery.data ?? []).map((item) => acknowledgeRecovery(item.id)),
          )
            .then(() => recovery.refetch())
            .catch((e) => setError(errorText(e)));
        }}
      >
        {recovery.data?.map((item) => (
          <div className="recovery-row" key={item.id}>
            <span>
              {projects.data?.find((p) => p.id === item.projectId)?.name ??
                t("Проект")}
              <small>
                {new Date(item.createdAt).toLocaleString(getLocale())}
              </small>
            </span>
            <Button
              onClick={() => {
                void acknowledgeRecovery(item.id)
                  .then(async () => {
                    nav(`/project/${item.projectId}`);
                    await recovery.refetch();
                  })
                  .catch((e) => setError(errorText(e)));
              }}
            >
              {t("Открыть модель")}
            </Button>
          </div>
        ))}
      </Modal>
      <header className="topbar">
        <button
          className="brand"
          onClick={() => {
            if (!busy) {
              setProject(null);
              nav("/");
              refresh();
            }
          }}
        >
          <span className="brand-mark">
            <Box size={21} strokeWidth={1.7} />
          </span>
          forma
          <span className="brand-divider" />
        </button>
        {project && sourceBinding?.kind === "folder" ? (
          <>
            <span className="project-switch">{project.name}</span>
            {native && !openingProject && <FolderStepExport project={project} opening={sourceBinding}
              reportSaved={setNotice} reportError={setError} />}
            {native && !openingProject && (
              <ExportProjectBundleControl
                key={sourceBinding.source.sourceId + ":" + sourceBinding.source.commitId}
                project={project}
                onExport={(_, redact) => void exportFolderBundle(sourceBinding, redact, setNotice, setError)}
              />
            )}
          </>
        ) : project ? (
          <div className="project-switch">
            <Select
              aria-label={t("Switch project")}
              value={project.id}
              onChange={(e) => {
                const next = projects.data?.find(
                  (p) => p.id === e.target.value,
                );
                if (next) void openProject(next);
              }}
              disabled={editingBlocked}
            >
              {(projects.data ?? [project]).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
        ) : (
          <span className="project-switch">{t("Your workspace")}</span>
        )}
        <MainMenu
          groups={applicationMenus(
            {
              duplicate: () => {
                if (project)
                  void ask(
                    t("Duplicate project"),
                    t(
                      "Create an independent project with the same files and history.",
                    ),
                    project.name,
                    async () => {
                      if (native) {
                        await openProject(
                          await copyProjectForEditing(project.id),
                        );
                        return;
                      }
                      await openProject(
                        await saveProject({
                          ...project,
                          id: crypto.randomUUID(),
                          name: t("{{value0}} copy", { value0: project.name }),
                          createdAt: stamp(),
                          updatedAt: stamp(),
                        }),
                      );
                    },
                  );
              },
              create: () => setModal("new"),
              import: () => fileInput.current?.click(),
              export: () => { exportIntent.open(); },
              parameters: () => setModal("parameters"),
              addTorus: () => {
                if (!project) return;
                setTorusTarget({ id: project.id, revision: project.currentRevision });
                setModal("torus");
              },
              addDatum: (kind) => {
                if (!project) return;
                setDatumTarget({ id: project.id, revision: project.currentRevision, kind,
                  sources: datumSources(project, selectedFace, selectedEdge) });
                setModal("datum");
              },
              shell: !editingBlocked && !pending && !modal && project && selectedFace &&
                availableShellFaces.length > 1
                ? () => {
                    setShellSelection({ projectId: project.id, selection: selectedFace });
                    setModal("shell");
                  }
                : undefined,
              pattern: !editingBlocked && !pending && !modal && !compare && project && selected &&
                committedScene.interactive && selectedBody?.visible &&
                !selectedBody.userData.formaSelectionLocked && patternTarget(project, selected)
                ? () => {
                    setPatternSelection({ projectId: project.id, revision: project.currentRevision, bodyId: selected });
                    setModal("pattern");
                  }
                : undefined,
              duplicateBody: openDuplicateBody,
              separateSolids: openSeparateSolids,
              booleanOperation: openBoolean,
              splitBody: openSplit,
              thickenFace: openThicken,
              mirrorFeatures: openMirrorFeatures,
              offsetProfile: openOffsetProfile,
              palette: () => setModal("palette"),
              settings: (page) => {
                if (page) persist("forma.ui.settingsPage", JSON.stringify(page));
                setModal("settings");
              },
              workspaces: () =>
                document
                  .querySelector<HTMLElement>(
                    '[role="tablist"][aria-label="' +
                      t("Workspaces") +
                      '"] button',
                  )
                  ?.focus(),
            },
            !!project,
            editingBlocked,
            native && !!project && (project.currentRevision === null
              || (!!revision?.program && !!readTypedCadDocument(revision.program))),
            folderHistoryActive ? {
              editProgramBlocked: folderProgramBlocked || !!(revision && !revision.program && !revision.source),
              copyBlocked: busy || openingProject || folderCopy.copying,
              saveCopy: () => void folderCopy.save(),
            } : undefined,
          )}
        />
        {project && (
          <span className="saved">
            <span className="status-dot" />
            {t("All changes saved")}
          </span>
        )}
        <div className="topbar-actions">
          {project && (
            <CadTaskIndicator projectId={project.id} onError={setError} />
          )}
          {project && (
            <ModelHistoryControls
              project={project}
              sourceBinding={sourceBinding}
              blocked={(folderHistoryActive
                ? folderProgramBlocked
                : editingBlocked) || !!pending || !!modal || loadingModel}
              onAction={folderHistoryActive ? direction => void writeFolderHistory(direction) : historyAction}
            />
          )}
          <Updates blocked={busy || !!pending || !!modal || loadingModel} />
          <AccountButton />
          <button
            className="command-button"
            onClick={() => setModal("palette")}
          >
            <Search size={14} />
            <span>{t("Search anything")}</span>
            <kbd>Ctrl K</kbd>
          </button>
          <IconButton
            label={t("Settings")}
            onClick={() => setModal("settings")}
          >
            <Settings2 size={17} />
          </IconButton>
          {project ? (
            <Button
              className="primary"
              disabled={busy || !object.children.length}
              onClick={() => exportIntent.open()}
            >
              <Download size={14} />
              {t("Export")}
              <ChevronDown size={13} />
            </Button>
          ) : (
            <Button className="primary" onClick={() => setModal("new")}>
              <Plus size={15} />
              {t("New project")}
            </Button>
          )}
        </div>
      </header>
      {openingProject && (
        <div className="error-inline" role="status">
          {t("Opening the selected project. The current model is kept until reading succeeds.")}
        </div>
      )}
      {folderHistoryActive ? (
        <FolderWriteNotice
          message={folderAvailability.message}
          canCopy={folderAvailability.canCopy}
          copying={folderCopy.copying}
          copy={() => void folderCopy.save()}
        />
      ) : project && (
        <ProjectAccessNotice
          projectId={project.id}
          {...projectAccess}
          onCopy={(copy) => {
            refresh();
            void openProject(copy);
          }}
          onError={setError}
        />
      )}
      {project && (
        <ProjectTabs
          projects={projects.data ?? [project]}
          activeId={project.id}
          blocked={busy}
          onSelect={(item) => void openProject(item)}
          onHome={() => {
            setProject(null);
            nav("/");
          }}
        />
      )}
      {!project ? (
        <Dashboard
          projects={projects.data ?? []}
          unavailable={unavailable}
          loading={catalog.isLoading}
          error={catalog.error}
          search={search}
          onSearch={setSearch}
          onSettings={() => setModal("settings")}
          onImport={() => fileInput.current?.click()}
          onOpenFolder={projectId ? undefined : (location) => {
            void openFolder(location).then(() => queryClient.invalidateQueries({ queryKey: recentFoldersKey }));
          }}
          onRecoverFolder={projectId ? undefined : () => {
            void recoverFolder().then(() => queryClient.invalidateQueries({ queryKey: recentFoldersKey }));
          }}
          onImportBundle={() =>
            void importProjectBundle()
              .then((item) => {
                if (item) {
                  refresh();
                  setNotice(t("Project bundle imported"));
                  void openProject(item);
                }
              })
              .catch((cause) => setError(errorText(cause)))
          }
          onExportBundle={(item, redactConversation) =>
            void ask(
              t("Export project bundle"),
              t("Save a portable copy of this project."),
              item.name,
              async () => {
                const path = await exportProjectBundle(
                  item.id,
                  redactConversation,
                );
                if (path) setNotice(t("Project bundle exported"));
              },
              "export_file",
              item.id,
            )
          }
          onNew={() => setModal("new")}
          onOpen={(item) => void openProject(item)}
          onRename={(item) => {
            setRenameTarget(item);
            setRenameName(item.name);
          }}
          onDelete={(item) => {
            setDeleteTarget(item);
            setDeleteName("");
          }}
          onRefresh={refresh}
          onError={setError}
        />
      ) : (
        <div
          className="workspace workspace-area-container"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (!busy) void importFiles(event.dataTransfer.files);
          }}
        >
          <WorkspaceShell
            key={project.id}
            projectId={project.id}
            slots={{
              viewport3d: (
                <Pickable.Provider value={pickableMeshes}><Appearance.Provider value={finishes}><ModelViewport
                  projectId={project.id}
                  object={object}
                  before={before}
                  interactive={
                    !committedScene.hasFile || committedScene.interactive
                  }
                  targetRevision={revision?.id ?? ""}
                  displayedRevision={committedScene.displayed?.revisionId ?? ""}
                  phase={committedScene.phase}
                  loading={loadingModel}
                  failed={committedScene.failed}
                  failure={errorText(committedScene.cause)}
                  retainedLabel={retainedLabel}
                  onRetry={committedScene.retry}
                  onScreenshot={(data) => void captureScreenshot(data)}
                  onVisibility={visibility.onVisibility}
                  onDuplicateBody={openDuplicateBody}
                  onSeparateSolids={openSeparateSolids}
                  onExtrudeFace={!editingBlocked && !pending && !modal && !compare &&
                    committedScene.interactive && selectedFace?.sceneToken === object.uuid &&
                    faceExtrusionTarget(project, selectedFace)
                    ? (initialMm) => {
                        setFaceExtrusion({ projectId: project.id, selection: selectedFace, initialMm });
                        setModal("faceExtrusion");
                      }
                    : undefined}
                  onBlendEdge={!editingBlocked && !pending && !modal && !compare &&
                    committedScene.interactive && selectedEdge?.sceneToken === object.uuid &&
                    edgeBlendTarget(project, selectedEdges)
                    ? () => {
                        setEdgeBlend({ projectId: project.id, selection: selectedEdges });
                        setModal("edgeBlend");
                      }
                    : undefined}
                  confirmEdit={(title, description, detail, run) =>
                    new Promise<boolean>((resolve) => {
                      void ask(
                        title,
                        description,
                        detail,
                        async () => resolve(await run()),
                        "modify_project",
                        project.id,
                        undefined,
                        () => resolve(false),
                      );
                    })
                  }
                /></Appearance.Provider></Pickable.Provider>
              ),
              outliner: (
                <Outliner
                  project={project}
                  bodies={bodies}
                  source={displayedRevision?.program ?? revision?.program ?? ""}
                  selected={selected}
                  featureId={selectedFeatureId}
                  hidden={hiddenBodies}
                  locked={lockedBodies}
                  onSelect={(id) => {
                    setSelected(id);
                    setSelectedFeatureId(null);
                  }}
                  onFeature={setSelectedFeatureId}
                  onVisibility={(key) =>
                    setHiddenBodies((current) =>
                      current.includes(key)
                        ? current.filter((value) => value !== key)
                        : [...current, key],
                    )
                  }
                  onLock={(key) =>
                    setLockedBodies((current) =>
                      current.includes(key)
                        ? current.filter((value) => value !== key)
                        : [...current, key],
                    )
                  }
                  onEdit={() => setModal("parameters")}
                  onGroupCommand={!editingBlocked && !pending && !modal && !compare && committedScene.interactive
                    ? (command) => {
                        const operation = captureBodyGroupCommand(project, command);
                        void ask(operation.captured.prompt, t("Save the new body group membership."),
                          project.name, async () => {
                            setBusy(true, t("Построение геометрии"));
                            try {
                              await applyModel(operation.captured, { invoke: operation.invoke });
                            } finally {
                              setBusy(false);
                            }
                          }, "modify_project", project.id);
                      }
                    : undefined}
                />
              ),
              files: (
                <ProjectFilesPanel
                  exports={project.exports}
                  onExport={setExportInfo}
                  files={referenceFiles}
                  revision={revision}
                  blocked={editingBlocked}
                  onImport={() => fileInput.current?.click()}
                  onEdit={() => setModal("parameters")}
                  onOpen={(file) => void openReferenceFile(file)}
                />
              ),
              parameters: (
                <PropertiesPanel
                  source={displayedRevision?.program ?? revision?.program ?? ""}
                  featureId={null}
                  onEdit={() => setModal("parameters")}
                  initialTab="parameters"
                >
                  {null}
                </PropertiesPanel>
              ),
              properties: (
                <PropertiesPanel
                  source={displayedRevision?.program ?? revision?.program ?? ""}
                  featureId={selectedFeatureId}
                  onEdit={() => setModal("parameters")}
                >
                  <SelectionModelProperties
                    sourceBinding={sourceBinding}
                    selectedBodyId={selected}
                    sceneToken={committedScene.selectionScene.token}
                    interactive={committedScene.interactive && !compare}
                    hostAvailable={
                      native &&
                      !!agentEnvironment.data?.some(
                        (item) =>
                          item.name === "OpenCascade kernel" && item.available,
                      )
                    }
                    project={project}
                    revision={displayedRevision}
                    selectedLabel={selectedLabel ?? null}
                    selectedFace={selectedFace}
                    selectedFaceAreaMm2={selectedFaceAreaMm2}
                    selectedEdge={selectedEdge}
                    selectedEdgeLengthMm={selectedEdgeLengthMm}
                    selectedEdgeRadiusMm={selectedEdgeRadiusMm}
                    stats={stats}
                    thickness={
                      displayedRevision?.parameters.thickness ??
                      parameters.thickness
                    }
                    onEditParameters={() => setModal("parameters")}
                  />
                  {compare &&
                    project.currentRevision &&
                    compare !== project.currentRevision && (
                      <RevisionComparison
                        project={project}
                        fromRevisionId={compare}
                        toRevisionId={project.currentRevision}
                      />
                    )}
                </PropertiesPanel>
              ),
              history: (
                <RevisionList
                  project={project}
                  blocked={editingBlocked}
                  compare={compare}
                  onCompare={setCompare}
                  onRestore={(item) =>
                    void ask(
                      t("Restore this revision"),
                      t(
                        "The current history will be preserved. Restoration creates a new revision.",
                      ),
                      item.prompt,
                      () =>
                        revise(
                          item.parameters,
                          t("Restored revision {{value0}}", {
                            value0: project.revisions.indexOf(item) + 1,
                          }),
                          item.source,
                          item.preview,
                          item.program,
                          item.programBase,
                        ),
                    )
                  }
                />
              ),
              ai: (
                <AssistantPanel
                  project={project}
                  messages={chatMessages}
                  events={liveEvents}
                  busy={chatBusy}
                  blocked={editingBlocked}
                  stage={useWorkspace.getState().stage}
                  prompt={prompt}
                  onPrompt={setPrompt}
                  inputRef={chatInput}
                  attachments={attachments}
                  selectedLabel={selectedLabel ?? null}
                  status={
                    !native
                      ? t("Desktop only")
                      : liveEvents.some((event) => event.kind === "connected")
                        ? t("Connected")
                        : agentEnvironment.isFetching
                          ? t("Checking…")
                          : agentEnvironment.data?.find(
                                (item) =>
                                  item.name ===
                                  (project.agent === "codex"
                                    ? "OpenAI Codex"
                                    : project.agent === "claude"
                                      ? "Claude Code"
                                      : "Custom CLI"),
                              )?.available
                            ? t("Installed")
                            : t("Not found")
                  }
                  onSend={() => void send()}
                  onAttach={() => fileInput.current?.click()}
                  onRemoveAttachment={(index) =>
                    setAttachments((current) =>
                      current.filter((_, i) => i !== index),
                    )
                  }
                  onClearSelection={() => setSelected(null)}
                  onSettings={() => setModal("settings")}
                  onFresh={() =>
                    void ask(
                      t("Start a fresh conversation"),
                      t(
                        "Clear chat messages while keeping models and revisions.",
                      ),
                      project.name,
                      () => update({ ...project, messages: [] }),
                    )
                  }
                  onCancel={() =>
                    void cancelTask(project.id).catch((cause) =>
                      setError(errorText(cause)),
                    )
                  }
                  onNotice={setNotice}
                  onError={setError}
                />
              ),
              tasks: <CadTaskPanel onError={setError} />,
              activity: <ActivityPanel project={project} />,
              logs: <ActivityPanel project={project} errorsOnly />,
            }}
          />
        </div>
      )}
      <StatusBar
        busy={busy}
        chatBusy={chatBusy}
        stage={useWorkspace.getState().stage}
        native={native}
        revisions={project?.revisions.length ?? null}
        units={project?.units}
        version={appVersion}
      />
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        accept=".stl,.obj,.glb,.3mf,.step,.stp,.igs,.iges,.dxf,.png,.jpg,.jpeg,.webp,.pdf"
        onChange={(e) => void importFiles(e.target.files)}
      />
      {error && (
        <div className="toast error-toast" role="alert">
          <AlertCircle size={17} />
          <span>{errorText(error)}</span>
          <button
            aria-label={t("Dismiss error")}
            onClick={() => setError(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <CircleCheck size={17} />
          {systemText(notice)}
        </div>
      )}
      <ActionReviewDialog
        pending={folderConfirmation.pending ?? pending}
        onDecision={(allow) => {
          if (folderConfirmation.pending) folderConfirmation.decide(allow);
          else if (pending) void approve(allow);
        }}
      />
      {folderWrite.uncertain && (
        <FolderHistoryObservation
          observation={folderWrite.uncertain.observation}
          busy={folderWrite.busy}
          onCheck={() => void folderWrite.check()}
        />
      )}
      <Modal
        open={!!exportInfo}
        onClose={() => setExportInfo(null)}
        title={t("Export details")}
        description={exportInfo?.name ?? ""}
      >
        <p>
          {exportInfo &&
            new Date(exportInfo.createdAt).toLocaleString(getLocale())}
        </p>
        <p className="field-hint">
          {t("Saved to the destination chosen during export.")}
        </p>
        <Button
          onClick={() => {
            void navigator.clipboard
              .writeText(exportInfo?.name ?? "")
              .then(() => setNotice(t("Filename copied")))
              .catch((e) => setError(errorText(e)));
          }}
        >
          {t("Copy filename")}
        </Button>
      </Modal>
      <Modal
        open={!!renameTarget}
        onClose={() => setRenameTarget(null)}
        title={t("Rename project")}
        description={t(
          "The model and its history will keep their current files.",
        )}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!renameTarget || !renameName.trim()) return;
            void readProjectSnapshot(renameTarget.id)
              .then((latest) => saveProject({
                ...latest,
                name: renameName.trim(),
                updatedAt: stamp(),
              }))
              .then(() => {
                setRenameTarget(null);
                refresh();
                setNotice(t("Project renamed"));
              })
              .catch((cause) => setError(errorText(cause)));
          }}
        >
          <label>
            {t("Project name")}
            <input
              autoFocus
              value={renameName}
              maxLength={80}
              onChange={(event) => setRenameName(event.target.value)}
            />
          </label>
          <div className="modal-actions">
            <Button type="button" onClick={() => setRenameTarget(null)}>
              {t("Cancel")}
            </Button>
            <Button
              className="primary"
              type="submit"
              disabled={!renameName.trim()}
            >
              {t("Save name")}
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={t("Delete project")}
        description={t(
          "This permanently deletes the project, its revisions, attachments and stored files.",
        )}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!deleteTarget || deleteName !== deleteTarget.name) return;
            void deleteProject(deleteTarget.id)
              .then(() => {
                queryClient.setQueryData<Project[]>(["projects"], (current) =>
                  current?.filter((item) => item.id !== deleteTarget.id),
                );
                setDeleteTarget(null);
                refresh();
                setNotice(t("Project deleted"));
              })
              .catch((cause) => setError(errorText(cause)));
          }}
        >
          <label>
            {t("delete.confirmBefore")}{" "}
            <strong className="delete-project-name">
              {deleteTarget?.name}
            </strong>
            {t("delete.confirmAfter")}
            <input
              autoFocus
              autoComplete="off"
              value={deleteName}
              onChange={(event) => setDeleteName(event.target.value)}
            />
          </label>
          <div className="modal-actions">
            <Button type="button" onClick={() => setDeleteTarget(null)}>
              {t("Cancel")}
            </Button>
            <Button
              className="danger"
              type="submit"
              disabled={deleteName !== deleteTarget?.name}
            >
              <Trash2 size={14} />
              {t("Delete permanently")}
            </Button>
          </div>
        </form>
      </Modal>
      <NewProjectDialog
        reviewIges={!!igesImport.pendingName}
        importNames={igesImport.pendingName?[igesImport.pendingName]:attachments.map((file) => file.name)}
        open={modal === "new"}
        close={() => {igesImport.cancelPending();setModal(null);}}
        onCreateFolder={native && !attachments.length && !igesImport.pendingName
          ? draft => finishFolderCreation(createFolder(draft))
          : undefined}
        onTransferStep={native && !attachments.length && !igesImport.pendingName && agentEnvironment.data?.some(
          item => item.name === "OpenCascade kernel" && item.available,
        ) ? draft => finishFolderCreation(transferStep(draft)) : undefined}
        onCreate={async (p) => {
          try {
            if (attachments.length)
              p = (await prepareProjectImport(p, attachments)).project;
            const saved = await saveProject(p);
            await openProject(saved);
            setModal(null);
            setAttachments([]);
            refresh();
            if(igesImport.startCreated(saved))return;
            const step =
              native && attachments.find((f) => /\.st(e)?p$/i.test(f.name));
            if (step) await importStepIntoScene(saved, step.name);
          } catch (e) {
            setError(errorText(e));
          }
        }}
      />
      {modal==="igesImport" && igesImport.intent && project?.id===igesImport.intent.project.id && project.currentRevision===igesImport.intent.project.currentRevision &&
        <IgesImportDialog key={igesImport.intent.id} project={igesImport.intent.project} file={igesImport.intent.file} sourceBinding={igesImport.intent.sourceBinding}
          disabled={editingBlocked} close={igesImport.close} apply={edit=>{
            igesImport.close();
            void ask(edit.captured.prompt,t("Import replaces the current model in a new revision. Earlier revisions remain available."),project.name,async()=>{
              setBusy(true,t("Importing IGES…"));
              try {await applyModel(edit.captured,{invoke:edit.invoke});} finally {setBusy(false);}
            },"convert_file",project.id);
          }}/>
      }
      {modal==="igesReport" && igesExportResult && <IgesExportReportDialog receipt={igesExportResult} close={()=>{setIgesExportResult(null);setModal(null);}}/>}
      <SettingsDialog
        open={modal === "settings"}
        close={() => setModal(null)}
        project={project}
        onAgent={async (agent) => {
          if (project && !busy) await update({ ...project, agent });
        }}
      />
      {modal === "torus" && project && (
        <TorusDialog
          key={project.id}
          close={() => setModal(null)}
          disabled={editingBlocked || !torusTargetCurrent}
          onApply={(major, minor) => {
            if (!torusTargetCurrent) return;
            const operation = captureTorus(project, torusTarget.revision, major, minor);
            setModal(null);
            void ask(
              t("Add torus"),
              t("Create a solid ring around the Z axis at the model origin."),
              t("Torus radii: {{major}} / {{minor}} mm", {
                major: major.toLocaleString(locale, { maximumSignificantDigits: 15 }),
                minor: minor.toLocaleString(locale, { maximumSignificantDigits: 15 }),
              }),
              async () => {
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(operation.captured, { invoke: operation.invoke });
                } finally {
                  setBusy(false);
                }
              },
              "modify_project",
              project.id,
            );
          }}
        />
      )}
      {modal === "faceExtrusion" && faceExtrusion && project?.id === faceExtrusion.projectId && (
        <FaceExtrusionDialog close={() => { setFaceExtrusion(null); setModal(null); }}
          initialMm={faceExtrusion.initialMm}
          disabled={editingBlocked || !faceExtrusionTarget(project, faceExtrusion.selection)}
          onApply={(distance) => {
            const operation = captureFaceExtrusion(project, faceExtrusion.selection, distance);
            if (!operation) return;
            setFaceExtrusion(null);
            setModal(null);
            void ask(operation.captured.prompt,
              t("Use a positive distance to add material or a negative distance to cut it."),
              project.name, async () => {
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(operation.captured, { invoke: operation.invoke });
                } finally {
                  setBusy(false);
                }
              }, "modify_project", project.id);
          }} />
      )}
      {modal === "edgeBlend" && edgeBlend && project?.id === edgeBlend.projectId && (
        <EdgeBlendDialog project={project} selection={edgeBlend.selection}
          close={() => { setEdgeBlend(null); setModal(null); }}
          disabled={editingBlocked || !edgeBlendTarget(project, edgeBlend.selection)}
          onApply={(operation) => {
            setEdgeBlend(null);
            setModal(null);
            void ask(operation.captured.prompt, t("Blend selected edges"), project.name, async () => {
              setBusy(true, t("Построение геометрии"));
              try {
                await applyModel(operation.captured, { invoke: operation.invoke });
              } finally {
                setBusy(false);
              }
            }, "modify_project", project.id);
          }} />
      )}
      {(modal === "boolean" || modal === "split" || modal === "thicken" || modal === "mirrorFeatures" || modal === "offsetProfile") && bodyToolTarget && project?.id === bodyToolTarget.projectId && (
        <BodyOperationDialog kind={modal} thicken={bodyToolTarget.thicken} project={project} bodies={modal === "mirrorFeatures" ? mirrorOptions : modal === "offsetProfile" ? offsetOptions : booleanOptions} initialTarget={bodyToolTarget.initialTarget}
          disabled={editingBlocked || project.currentRevision !== bodyToolTarget.revision || booleanOptions.length < (modal === "boolean" ? 2 : 1) || (modal === "thicken" && !booleanOptions.some(body=>body.id===bodyToolTarget.initialTarget))}
          close={() => { setBodyToolTarget(null); setModal(null); }}
          apply={(operation, description) => {
            setBodyToolTarget(null);
            setModal(null);
            void ask(operation.captured.prompt, t(description),
              project.name, async () => {
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(operation.captured, { invoke: operation.invoke });
                } finally {
                  setBusy(false);
                }
              }, "modify_project", project.id);
          }} />
      )}
      {modal === "shell" && shellSelection && project?.id === shellSelection.projectId &&
        shellSelection.selection.topologyRef && (
        <ShellDialog primary={shellSelection.selection.topologyRef} faces={availableShellFaces}
          close={() => { setShellSelection(null); setModal(null); }}
          disabled={editingBlocked || availableShellFaces.length < 2}
          onApply={(openings, offset) => {
            const operation = captureShell(project, shellSelection.selection, openings, offset);
            if (!operation) return;
            setShellSelection(null);
            setModal(null);
            void ask(operation.captured.prompt, t("Choose which faces to remove and how thick to make the walls."),
              project.name, async () => {
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(operation.captured, { invoke: operation.invoke });
                } finally {
                  setBusy(false);
                }
              }, "modify_project", project.id);
          }} />
      )}
      {modal === "pattern" && patternSelection && project?.id === patternSelection.projectId && (
        <PatternDialog canRepeatHole={patternInput?.canRepeatHole ?? false}
          close={() => { setPatternSelection(null); setModal(null); }}
          disabled={editingBlocked || !patternInput}
          onApply={(repeatHole, layout) => {
            if (!patternInput) return;
            const operation = capturePattern(project, patternSelection.bodyId, repeatHole, layout);
            if (!operation) return;
            setPatternSelection(null);
            setModal(null);
            void ask(operation.captured.prompt, t("Repeat a body or its active hole at regular intervals."),
              project.name, async () => {
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(operation.captured, { invoke: operation.invoke });
                } finally {
                  setBusy(false);
                }
              }, "modify_project", project.id);
          }} />
      )}
      {modal === "duplicateBody" && duplicateSelection && project?.id === duplicateSelection.projectId && (
        <DuplicateBodyDialog sourceName={duplicateInput?.name ?? ""} spacingMm={duplicateSelection.spacingMm}
          close={() => { setDuplicateSelection(null); setModal(null); }}
          disabled={editingBlocked || !duplicateInput}
          onApply={(name, offset) => {
            if (!duplicateInput) return;
            const operation = captureDuplicateBody(project, duplicateSelection.bodyId, name, offset);
            if (!operation) return;
            setDuplicateSelection(null);
            setModal(null);
            void ask(operation.captured.prompt,
              t("Make an independent copy of this body's modeling history and parameters."),
              name, async () => {
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(operation.captured, { invoke: operation.invoke });
                } finally {
                  setBusy(false);
                }
              }, "modify_project", project.id);
          }} />
      )}
      {modal === "datum" && project && datumTarget && (
        <DatumDialog key={datumTarget.kind} kind={datumTarget.kind} sources={datumTarget.sources}
          close={() => setModal(null)} disabled={editingBlocked || !datumTargetCurrent}
          onApply={(datum) => {
            if (!datumTargetCurrent) return;
            const operation = captureDatum(project, datum);
            setModal(null);
            void ask(operation.captured.prompt, t("Add construction geometry in model coordinates."), project.name,
              async () => {
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(operation.captured, { invoke: operation.invoke });
                } finally {
                  setBusy(false);
                }
              }, "modify_project", project.id);
          }} />
      )}
      {!revision || revision.source || revision.program ? (
        <ProgramDialog
          open={modal === "parameters"}
          close={() => setModal(null)}
          source={revision?.program ?? ""}
          importedSource={revision?.source}
          disabled={sourceBinding?.kind === "folder"
            ? folderProgramBlocked
            : editingBlocked}
          nativeCadAvailable={
            agentEnvironment.data?.some(
              (item) => item.name === "OpenCascade kernel" && item.available,
            ) ?? false
          }
          nativeCadChecked={!!agentEnvironment.data}
          onApply={(program) => {
            const active = useWorkspace.getState();
            if (sourceBinding ? !isSourceCurrent(active.sourceBinding, sourceBinding) : !!active.sourceBinding) return;
            if (sourceBinding?.kind === "folder" && project) {
              const opening = sourceBinding;
              const captured = captureApply(project, program, t("Изменён исходный код модели"), opening.openingId);
              setModal(null);
              void writeFolderModel(opening, captured, undefined, folderWrite.write, () =>
                folderConfirmation.confirm(opening, {
                  title: t("Построить модель"),
                  description: t("Проверить геометрию и сохранить ревизию."),
                  detail: program,
                }),
              ).catch(cause => { if (isFolderWriteOpeningCurrent(opening)) setError(errorText(cause)); });
              return;
            }
            const base = active.project;
            if (!base) return;
            const captured = captureApply(
              base,
              program,
              t("Изменён исходный код модели"),useWorkspace.getState().sourceBinding?.openingId,
            );
            setModal(null);
            void ask(
              t("Построить модель"),
              t("Проверить геометрию и сохранить ревизию."),
              program,
              async () => {
                assertApplyBase(useWorkspace.getState().project, captured,useWorkspace.getState().sourceBinding?.openingId);
                setBusy(true, t("Построение геометрии"));
                try {
                  await applyModel(captured);
                } finally {
                  setBusy(false);
                }
              },
              "modify_project",
              base.id,
            );
          }}
        />
      ) : (
        <ParametersDialog
          open={modal === "parameters"}
          close={() => setModal(null)}
          parameters={parameters}
          disabled={editingBlocked}
          onApply={(p) => {
            setModal(null);
            void ask(
              t("Update model parameters"),
              t("Create a new revision with these dimensions."),
              t(
                "{{value0}}: {{value1}} × {{value2}} × {{value3}} mm\nWall: {{value4}} mm\nHoles: {{value5}} × Ø{{value6}} mm",
                {
                  value0: t(p.kind),
                  value1: p.width,
                  value2: p.depth,
                  value3: p.height,
                  value4: p.thickness,
                  value5: p.holes,
                  value6: p.holeDiameter,
                },
              ),
              () => revise(p, t("Updated model parameters")),
            );
          }}
        />
      )}
      {exportIntent.target?.source.kind === "folder" && <ExportProjectBundleDialog
        open={modal === "export" && exportIntent.current}
        close={exportIntent.close}
        project={exportIntent.target.project}
        onExport={(_, redact) => {
          const target = exportIntent.target;
          if (!target || target.source.kind !== "folder") return;
          void exportFolderBundle(target.source, redact, setNotice, setError);
        }}
      />}
      <ExportDialog
        open={modal === "export" && exportIntent.current && exportIntent.target?.source.kind === "managed"}
        close={exportIntent.close}
        hasModel={!!object.children.length}
        bodies={exportBodies(revision?.program)}
        onExport={async (format, bodyId) => {
          const target = exportIntent.target;
          if (!target || target.source.kind !== "managed") return;
          exportIntent.close();
          await ask(
            t("Export model"),
            t("Write the current model to an export file."),
            t("{{value0}} · {{value1}} · millimeters", {
              value0: project?.name ?? "",
              value1: format.toUpperCase(),
            }),
            async () => {
              target.assertCurrent();
              if (!project) return;
              const name = `${project.name.replace(/[^\p{L}\p{N}_-]/gu, "-")}-r${project.revisions.length}.${format}`;
              if(format==="iges"){
                setBusy(true,t("Exporting IGES…"));
                try {
                  const receipt=await exportIges(project,bodyId);
                  if(!receipt){setNotice(t("Export cancelled"));return;}
                  setIgesExportResult(receipt);setModal("igesReport");setNotice(t("IGES export verified"));
                  if(projectAccess.writable){
                    try {await update({...project,exports:[...project.exports,{name,createdAt:stamp()}]});}
                    catch(cause){setError(`${t("IGES was saved, but export history could not be updated.")}\n${errorText(cause)}`);}
                  }
                } finally {setBusy(false);}
                return;
              } else if (format === "step") {
                if (revision?.source && !/\.st(e)?p$/i.test(revision.source))
                  throw new Error(
                    t("STEP export of imported meshes is not supported."),
                  );
                const path = await exportStep(project.id, parameters, bodyId);
                if (!target.isCurrent()) return;
                if (!path) {
                  setNotice(t("Export cancelled"));
                  return;
                }
                setNotice(t("STEP exported to {{value0}}", { value0: path }));
              } else {
                const blob = await exportMesh(object, format, bodyId, finishes[0]);
                if (!target.isCurrent()) return;
                if (native) {
                  const path = await saveMesh(project.id, name, blob);
                  if (!target.isCurrent()) return;
                  if (!path) {
                    setNotice(t("Export cancelled"));
                    return;
                  }
                } else download(blob, name);
                setNotice(t("Exported {{value0}}", { value0: name }));
              }
              if (projectAccess.writable && target.isCurrent()) {
                const current = useWorkspace.getState().project;
                if (!current) return;
                try {
                  await update({ ...current, exports: [...current.exports, { name, createdAt: stamp() }] });
                } catch (cause) {
                  if (target.isCurrent()) setError(`${t("The export file was saved, but export history could not be updated.")}\n${errorText(cause)}`);
                }
              }
            },
            { name: "export_file", assertCurrent: target.assertCurrent },
          );
        }}
      />
      <CommandPalette
        onSettingsPage={(page) => {
          persist("forma.ui.settingsPage", JSON.stringify(page));
          setModal("settings");
        }}
        activeProject={project}
        onEntity={(kind, id) => {
          if (!project) return;
          if (kind === "body") {
            setSelected(id);
            setSelectedFeatureId(null);
            showWorkspaceEditor(project.id, "outliner");
          } else if (kind === "feature") {
            setSelectedFeatureId(id);
            showWorkspaceEditor(project.id, "properties");
          } else if (kind === "parameter")
            showWorkspaceEditor(project.id, "parameters");
          else {
            setCompare(id === project.currentRevision ? null : id);
            showWorkspaceEditor(project.id, "history");
          }
        }}
        open={modal === "palette"}
        close={() => setModal(null)}
        search={search}
        onSearch={setSearch}
        projects={projects.data ?? []}
        onProject={(item) => {
          void openProject(item);
          setModal(null);
        }}
        onNew={() => setModal("new")}
        onImport={() => {
          setModal(null);
          fileInput.current?.click();
        }}
        onExport={() => exportIntent.open()}
        onParameters={() => setModal("parameters")}
        onAsk={() => {
          setModal(null);
          if (project) showWorkspaceEditor(project.id, "ai");
          requestAnimationFrame(() => chatInput.current?.focus());
        }}
        onSettings={() => setModal("settings")}
        extraCommands={[
          ...pluginPaletteCommands(plugins.data ?? [], () => setModal(null)),
          ...workspacePaletteCommands(project?.id),
        ]}
      />
      <PluginHost
        folderPlugin={async request => {
          if (sourceBinding?.kind !== "folder" || sourceBinding.projectId !== request.projectId) return;
          await folderWrite.write(sourceBinding, { kind: "plugin", request }, request.prompt, () =>
            folderConfirmation.confirm(sourceBinding, {
              title: t("Run plugin operation"),
              description: t("The plugin proposes CAD operations. FormaCAD checks them, builds the geometry and saves one revision."),
              detail: request.prompt,
            }),
          );
        }}
        project={project}
        disabled={editingBlocked}
        ask={ask}
        notify={setNotice}
        fail={setError}
        scene={pluginScene}
      />
    </div>
  );
}

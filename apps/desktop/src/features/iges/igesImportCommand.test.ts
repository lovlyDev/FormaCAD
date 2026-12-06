import { afterEach, expect, it, vi } from "vitest";
import type { Project } from "../../types";
vi.mock("./igesApi", () => ({ commitIges: vi.fn(async () => ({ id: "project", currentRevision: "next" })) }));
import { commitIges } from "./igesApi";
import { captureIgesImport } from "./igesImportCommand";
import { useWorkspace } from "../../stores/workspace";
import { folderSource, managedSource } from "../project-sources/sourceBinding";
import { executeCapturedApply } from "../model-apply/capturedApply";
afterEach(() => { vi.clearAllMocks(); useWorkspace.setState({ project: null, sourceBinding: null }); });

it("refuses an old approval after managed close/reopen without calling the host", async () => {
  const project = { id: "project", currentRevision: "base" } as Project;
  const source = managedSource(project.id);
  useWorkspace.setState({ project, sourceBinding: source });
  const input = { projectId: project.id, expectedRevision: "base", name: "part.iges", data: "data:application/octet-stream;base64,QUJD" };
  const edit = captureIgesImport(project, input, "a".repeat(64), source)!;
  expect(edit.captured.sourceOpeningId).toBe(source.openingId);
  useWorkspace.setState({ sourceBinding: managedSource(project.id) });
  await expect(edit.invoke()).rejects.toThrow("PROJECT_SNAPSHOT_CHANGED");
  expect(commitIges).not.toHaveBeenCalled();
  const folder = folderSource(project.id, { sourceId: "folder", commitId: "commit", taskScopeId: "tasks" });
  useWorkspace.setState({ sourceBinding: folder });
  expect(captureIgesImport(project, input, "a".repeat(64), folder)).toBeNull();
});

it("retains a committed receipt without adopting it into an equal-ID folder", async () => {
  const project = { id: "project", currentRevision: "base" } as Project;
  const source = managedSource(project.id);
  useWorkspace.setState({ project, sourceBinding: source });
  const edit = captureIgesImport(project, { projectId: project.id, expectedRevision: "base", name: "part.iges", data: "data:application/octet-stream;base64,QUJD" }, "a".repeat(64), source)!;
  let finish!: (saved: Project) => void;
  vi.mocked(commitIges).mockImplementationOnce(() => new Promise<Project>(resolve => { finish = resolve; }));
  const adopt = vi.fn(), reconcileTarget = vi.fn(async () => {});
  const execution = executeCapturedApply(edit.captured, {
    getCurrent: () => useWorkspace.getState().project,
    getSourceOpeningId: () => useWorkspace.getState().sourceBinding?.openingId,
    invoke: () => edit.invoke(), adopt, reconcileTarget, refreshTarget: vi.fn(),
  });
  const folder = folderSource(project.id, { sourceId: "folder", commitId: "commit", taskScopeId: "tasks" });
  useWorkspace.setState({ sourceBinding: folder });
  const saved = { ...project, currentRevision: "committed" };
  finish(saved);
  const receipt = await execution;
  expect(receipt.result).toBe(saved);
  expect(receipt.disposition).toBe("orphaned");
  expect(adopt).not.toHaveBeenCalled();
  expect(reconcileTarget).toHaveBeenCalledExactlyOnceWith(saved, "orphaned");
  expect(useWorkspace.getState().sourceBinding).toBe(folder);
});
it("captures the confirmed file and revision before permission without retargeting a later mutation", async () => {
  const project = { id: "project", currentRevision: "base" } as Project;
  const input = { projectId: "project", expectedRevision: "base", name: "part.iges", data: "data:application/octet-stream;base64,QUJD" };
  const edit = captureIgesImport(project, input, "a".repeat(64))!;
  input.name = "other.iges"; input.expectedRevision = "changed";
  await edit.invoke();
  expect(vi.mocked(commitIges).mock.calls.at(-1)?.[0]).toMatchObject({ name: "part.iges", expectedRevision: "base" });
  expect(edit.captured.base).toEqual({ id: "project", currentRevision: "base" });
  expect(captureIgesImport(project, input, "a".repeat(64))).toBeNull();
});

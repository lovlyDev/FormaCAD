import { afterEach, expect, it, vi } from "vitest";
import type { Project } from "../../types";
import { useWorkspace } from "../../stores/workspace";
import { folderSource, managedSource } from "./sourceBinding";
import { managedActionSource } from "./sourceAction";

vi.mock("../../lib/api", async importOriginal => ({
  ...await importOriginal<typeof import("../../lib/api")>(),
  resolveNativePermission: vi.fn(async () => {}),
}));
import { resolveNativePermission } from "../../lib/api";
import { decideScopedPermission, recheckPendingPermission } from "./scopedPermission";

const project = { id: "shared", currentRevision: "revision" } as Project;
function capture() {
  const source = managedSource(project.id);
  useWorkspace.setState({ project, sourceBinding: source });
  return managedActionSource(project.id, source).assertCurrent;
}
afterEach(() => {
  vi.clearAllMocks();
  useWorkspace.setState({ project: null, sourceBinding: null });
});

it("denies an old request instead of granting it to an equal-ID folder", async () => {
  const check = capture();
  useWorkspace.setState({ sourceBinding: folderSource(project.id, { sourceId: "folder", commitId: "commit", taskScopeId: "tasks" }) });
  await expect(decideScopedPermission("permission", true, check)).rejects.toThrow("PROJECT_SNAPSHOT_CHANGED");
  expect(resolveNativePermission).toHaveBeenCalledExactlyOnceWith("permission", false);
});

it("rejects the request obtained after close/reopen and denies only that request", async () => {
  const check = capture();
  useWorkspace.setState({ sourceBinding: managedSource(project.id) });
  await expect(recheckPendingPermission("late-request", check)).rejects.toThrow("PROJECT_SNAPSHOT_CHANGED");
  expect(resolveNativePermission).toHaveBeenCalledExactlyOnceWith("late-request", false);
});

it("does not execute after the opening changes while permission resolution is awaiting", async () => {
  const check = capture(), run = vi.fn();
  let finish!: () => void;
  vi.mocked(resolveNativePermission).mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
  const decision = decideScopedPermission("permission", true, check).then(run);
  useWorkspace.setState({ sourceBinding: managedSource(project.id) });
  finish();
  await expect(decision).rejects.toThrow("PROJECT_SNAPSHOT_CHANGED");
  expect(run).not.toHaveBeenCalled();
});

it("permits explicit denial even when the original opening is gone", async () => {
  const check = capture();
  useWorkspace.setState({ project: null, sourceBinding: null });
  await decideScopedPermission("permission", false, check);
  expect(resolveNativePermission).toHaveBeenCalledExactlyOnceWith("permission", false);
});

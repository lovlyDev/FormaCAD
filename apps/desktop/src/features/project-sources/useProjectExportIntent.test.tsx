import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Project } from "../../types";
import { useWorkspace } from "../../stores/workspace";
import { folderSource, managedSource, refreshFolderSource } from "./sourceBinding";
import { useProjectExportIntent } from "./useProjectExportIntent";

const project = { id: "shared", currentRevision: "revision" } as Project;
const ref = { sourceId: "source", commitId: "commit", taskScopeId: "tasks" };
afterEach(() => {
  cleanup();
  useWorkspace.setState({ project: null, sourceBinding: null, busy: false });
});

it("keeps the original folder commit across metadata refresh without acquiring managed access", () => {
  const source = folderSource(project.id, ref), onOpen = vi.fn(), onClose = vi.fn();
  useWorkspace.setState({ project, sourceBinding: source });
  const { result } = renderHook(() => useProjectExportIntent(onOpen, onClose));
  act(() => { expect(result.current.open()).toBe(true); });
  const target = result.current.target!;
  expect(target.source).toBe(source);
  act(() => { useWorkspace.setState({ sourceBinding: refreshFolderSource(source, { ...ref, commitId: "new-metadata" }) }); });
  expect(result.current.current).toBe(true);
  expect(target.source.kind === "folder" && target.source.source.commitId).toBe("commit");
  expect(() => target.assertCurrent()).not.toThrow();
  expect(onClose).not.toHaveBeenCalled();
});

it("closes and rejects an old export after an equal-ID source switch", () => {
  const onClose = vi.fn();
  useWorkspace.setState({ project, sourceBinding: managedSource(project.id) });
  const { result } = renderHook(() => useProjectExportIntent(vi.fn(), onClose));
  act(() => { result.current.open(); });
  const original = result.current.target!;
  act(() => { useWorkspace.setState({ sourceBinding: folderSource(project.id, ref) }); });
  expect(result.current.target).toBeNull();
  expect(onClose).toHaveBeenCalledOnce();
  expect(() => original.assertCurrent()).toThrow("PROJECT_SNAPSHOT_CHANGED");
});

it("does not revive a captured export after managed close/reopen at the same revision", () => {
  useWorkspace.setState({ project, sourceBinding: managedSource(project.id) });
  const { result } = renderHook(() => useProjectExportIntent(vi.fn(), vi.fn()));
  act(() => { result.current.open(); });
  const original = result.current.target!;
  act(() => { useWorkspace.setState({ project: null, sourceBinding: null }); });
  act(() => { useWorkspace.setState({ project, sourceBinding: managedSource(project.id) }); });
  expect(result.current.target).toBeNull();
  expect(() => original.assertCurrent()).toThrow("PROJECT_SNAPSHOT_CHANGED");
});

it("rejects a later model revision and refuses a mismatched or busy opening", () => {
  const onOpen = vi.fn();
  useWorkspace.setState({ project, sourceBinding: managedSource("other") });
  const { result } = renderHook(() => useProjectExportIntent(onOpen, vi.fn()));
  act(() => { expect(result.current.open()).toBe(false); });
  act(() => { useWorkspace.setState({ sourceBinding: managedSource(project.id), busy: true }); });
  act(() => { expect(result.current.open()).toBe(false); });
  expect(onOpen).not.toHaveBeenCalled();
  act(() => { useWorkspace.setState({ busy: false }); result.current.open(); });
  const original = result.current.target!;
  act(() => { useWorkspace.setState({ project: { ...project, currentRevision: "new-model" } }); });
  expect(result.current.target).toBeNull();
  expect(() => original.assertCurrent()).toThrow("PROJECT_SNAPSHOT_CHANGED");
});

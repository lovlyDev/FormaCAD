import assert from "node:assert/strict";

// The catalog is for discovery. Subsequent reads target one managed project.
export async function readyProjects(invoke) {
  const { entries } = await invoke("list_projects");
  return entries.map(entry => {
    assert.equal(entry.kind, "ready", entry.issue?.code);
    return entry.project;
  });
}

export async function verifyPublication(invoke, created) {
  const id = created.id;
  const revisionId = created.currentRevision;
  assert.ok(revisionId);
  const [properties, projects, snapshot] = await Promise.all([
    invoke("inspect_model", { projectId: id, revisionId }),
    readyProjects(invoke),
    invoke("read_project_snapshot", { id }),
  ]);
  assert.ok(properties.volumeMm3 > 0);
  assert.equal(projects.find(project => project.id === id)?.currentRevision, revisionId);
  assert.equal(snapshot.id, id);
  assert.equal(snapshot.currentRevision, revisionId);
  return snapshot;
}

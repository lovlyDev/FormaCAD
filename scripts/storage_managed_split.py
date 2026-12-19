"""Check M4 managed writes through real Tauri IPC without waiting for dashboard artwork."""
import json
import math
import uuid
from datetime import datetime, timezone


def verify_managed_split(route, invoke, box_program):
    project_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    invoke(route, "save_project", {"project": {
        "schemaVersion": 1, "id": project_id, "name": "M4 managed split",
        "units": "mm", "agent": "codex", "pinned": False,
        "createdAt": now, "updatedAt": now, "revisions": [], "currentRevision": None,
        "messages": [], "files": [], "exports": [],
    }})
    document = json.loads(box_program)
    revision = None
    for count, area in [(1, 2800), (2, 3200)]:
        grant = invoke(route, "request_permission", {
            "projectId": project_id, "action": "modify_project", "detail": "M4 storage fixture",
        })
        invoke(route, "resolve_permission", {"id": grant, "allow": True})
        saved = invoke(route, "apply_program", {
            "projectId": project_id, "expectedRevision": revision,
            "program": json.dumps(document), "prompt": "M4 storage fixture",
        })
        assert saved["currentRevision"] and saved["currentRevision"] != revision
        revision = saved["currentRevision"]
        geometry = invoke(route, "inspect_model", {"projectId": project_id, "revisionId": revision})
        assert math.isclose(geometry["volumeMm3"], 8000, abs_tol=1e-6), geometry
        assert math.isclose(geometry["areaMm2"], area, abs_tol=1e-6), geometry
        assert (geometry["faceCount"], geometry["edgeCount"]) == (6 * count, 12 * count)
        catalog = invoke(route, "list_projects", {})
        matches = [row["project"]["currentRevision"] for row in catalog["entries"]
                   if row["kind"] == "ready" and row["project"]["id"] == project_id]
        assert matches == [revision], matches
        snapshot = invoke(route, "read_project_snapshot", {"id": project_id})
        assert snapshot["currentRevision"] == revision and len(snapshot["revisions"]) == count
        if count == 1:
            document["bodies"] = []
            for side in ("positive", "negative"):
                document["features"].append({"id": side, "name": side, "operation": {
                    "type": "splitPlane", "bodyFeatureId": "pad", "planeOriginMm": [5, 0, 0],
                    "planeNormal": [1, 0, 0], "side": side,
                }})
                document["bodies"].append({"id": side + "_body", "name": side, "sourceFeatureId": side})
    print("FORMA_M4_MANAGED_SPLIT_OK")

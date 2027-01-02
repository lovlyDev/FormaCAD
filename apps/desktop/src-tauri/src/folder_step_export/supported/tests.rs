use super::*;

#[test]
fn current_step_rejects_missing_ambiguous_or_mesh_sources() {
    let mut project: Project = serde_json::from_value(serde_json::json!({
        "schemaVersion":1,"id":"project","name":"Folder","units":"mm","agent":"codex","pinned":false,
        "createdAt":"now","updatedAt":"now","currentRevision":"a",
        "revisions":[{"id":"a","createdAt":"now","prompt":"","parameters":{
            "kind":"box","width":40,"depth":30,"height":10,"thickness":2,"holeDiameter":3,"holes":0
        },"source":"part.step"}],
        "messages":[],"files":[],"exports":[]
    })).unwrap();
    assert!(current_step(&project).is_err());
    let file = ProjectFile {
        name: "part.step".into(),
        kind: "model".into(),
        size: 4,
        data: None,
        sha256: Some(crate::artifacts::digest(b"step")),
    };
    project.files.push(file.clone());
    assert!(current_step(&project).is_ok());
    project.files.push(file);
    assert!(current_step(&project).is_err());
    project.files.pop();
    project.files[0].name = "mesh.stl".into();
    project.revisions[0].source = Some("mesh.stl".into());
    assert!(current_step(&project).is_err());
}

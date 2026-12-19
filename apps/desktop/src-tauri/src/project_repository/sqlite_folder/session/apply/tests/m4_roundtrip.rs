//! Check stored STEP geometry independently of the managed workspace and app index.
use super::*;
use serde_json::{json, Value};

use crate::cad_ir::Command;

fn commands(features: Value, result: &str, second: Option<&str>) -> Vec<Command> {
    let mut edits: Vec<_> = features
        .as_array()
        .unwrap()
        .iter()
        .map(|feature| json!({"command":"add_feature","feature":feature}))
        .collect();
    if result != "pad" {
        edits.push(json!({"command":"set_body_source","bodyId":"body","sourceFeatureId":result}));
    }
    if let Some(id) = second {
        edits.push(json!({"command":"add_body","body":{"id":"second","name":"Second","sourceFeatureId":id}}));
    }
    serde_json::from_value(Value::Array(edits)).unwrap()
}

async fn publish(session: &FolderSession, worker: &Path, work: &Path, edits: Option<Vec<Command>>) {
    let snapshot = session.capture().await.unwrap();
    let project = snapshot.project();
    let apply = match edits {
        None => request(project, &box_program(40.)),
        Some(commands) => crate::modeling::commands::prepare_for_snapshot(
            project,
            commands,
            "M4 folder edit".into(),
            project.current_revision.clone(),
        )
        .unwrap(),
    };
    let grant = FolderAuthorization::authorize_modeling(session, &snapshot)
        .await
        .unwrap();
    let host = FolderApplyHost::new(session, runtime(work, Some(worker)), Some(grant));
    let tasks = AsyncMutex::new(HashMap::new());
    let gate = CadTaskGate::default();
    let outcome = repository_apply::apply(ApplyRuntime::new(&tasks, &gate), &host, apply)
        .await
        .unwrap();
    assert!(matches!(
        outcome,
        RepositoryApply::Published(format::CommitOutcome::Committed(_))
    ));
    assert!(tasks.lock().await.is_empty());
}

#[tokio::test]
#[ignore = "requires FORMA_FOLDER_TEST_WORKER with real OCCT"]
async fn reopen_m4_geometry() {
    let worker = std::path::PathBuf::from(std::env::var_os("FORMA_FOLDER_TEST_WORKER").unwrap());
    assert!(worker.is_file());
    let split = commands(
        json!([
            {"id":"left","name":"Left","operation":{"type":"splitPlane","bodyFeatureId":"pad","planeOriginMm":[5,0,0],"planeNormal":[1,0,0],"side":"negative"}},
            {"id":"right","name":"Right","operation":{"type":"splitPlane","bodyFeatureId":"pad","planeOriginMm":[5,0,0],"planeNormal":[1,0,0],"side":"positive"}}
        ]),
        "left",
        Some("right"),
    );
    let thicken = commands(
        json!([
            {"id":"plate","name":"Plate","operation":{"type":"thickenFace","bodyFeatureId":"pad","reference":{"schemaVersion":1,"kind":"face","ownerFeatureId":"pad","role":"box-face:zmax","occurrencePath":[]},"offset":{"kind":"literal","mm":2}}}
        ]),
        "pad",
        Some("plate"),
    );
    let mirror = commands(
        json!([
            {"id":"circle","name":"Circle","operation":{"type":"circle","radius":{"kind":"literal","mm":2}}},
            {"id":"boss","name":"Boss","operation":{"type":"extrude","sketchId":"circle","distance":{"kind":"literal","mm":4}}},
            {"id":"placed","name":"Placed","operation":{"type":"translate","bodyFeatureId":"boss","offsetMm":[10,0,10]}},
            {"id":"withBoss","name":"Add boss","operation":{"type":"boolean","leftFeatureId":"pad","rightFeatureId":"placed","mode":"union"}},
            {"id":"mirrored","name":"Mirror","operation":{"type":"mirrorFeatures","bodyFeatureId":"withBoss","baseFeatureId":"pad","featureIds":["withBoss"],"planeOriginMm":[0,0,0],"planeNormal":[1,0,0]}}
        ]),
        "mirrored",
        None,
    );
    let offset = commands(
        json!([
            {"id":"offset","name":"Offset","operation":{"type":"offsetProfile","sketchId":"profile","offset":{"kind":"literal","mm":2},"join":"intersection"}},
            {"id":"offsetPad","name":"Offset pad","operation":{"type":"extrude","sketchId":"offset","distance":{"kind":"literal","mm":10}}}
        ]),
        "offsetPad",
        None,
    );
    let fillet = commands(
        json!([
            {"id":"rounded","name":"Rounded","operation":{"type":"variableFillet","bodyFeatureId":"pad","reference":{"schemaVersion":1,"kind":"edge","ownerFeatureId":"pad","role":"box-edge:z:xmax:ymax","occurrencePath":[]},"radiusStart":{"kind":"literal","mm":1},"radiusEnd":{"kind":"literal","mm":3}}}
        ]),
        "rounded",
        None,
    );

    for (name, edits, volume) in [
        ("split", split, Some(8000.)),
        ("thicken", thicken, Some(9600.)),
        ("mirror", mirror, Some(8000. + 32. * std::f64::consts::PI)),
        ("offset", offset, Some(10560.)),
        ("fillet", fillet, None),
    ] {
        let root = tempfile::tempdir().unwrap();
        let work = tempfile::tempdir().unwrap();
        let session = fixture(root.path(), false).await;
        publish(&session, &worker, work.path(), None).await;
        publish(&session, &worker, work.path(), Some(edits)).await;
        let edited = session.capture().await.unwrap();
        assert_eq!(edited.project().revisions.len(), 2, "{name}");
        assert!(matches!(
            session
                .apply_history(&edited, crate::project_history::Direction::Undo)
                .await
                .unwrap(),
            format::CommitOutcome::Committed(_)
        ));
        check_geometry(&session, 40., &worker).await;
        session.close();
        drop(session);
        let reopened = FolderSession::open(root.path()).await.unwrap();
        let undone = reopened.capture().await.unwrap();
        assert!(matches!(
            reopened
                .apply_history(&undone, crate::project_history::Direction::Redo)
                .await
                .unwrap(),
            format::CommitOutcome::Committed(_)
        ));
        let actual = saved_properties(&reopened, &worker).await;
        if let Some(expected) = volume {
            assert!(
                (actual.volume_mm3 - expected).abs() < 1e-4,
                "{name}: {actual:?}"
            );
        } else {
            assert!((7980.0..7998.0).contains(&actual.volume_mm3), "{actual:?}");
        }
        if name == "split" {
            assert_eq!((actual.face_count, actual.edge_count), (12, 24));
            assert!((actual.area_mm2 - 3200.).abs() < 1e-5);
        }
        println!("{name}: {actual:?}");
    }
}

use super::*;

#[tokio::test]
async fn folder_step_uses_current_attachment_even_under_reader_lease() {
    let root = tempfile::tempdir().unwrap();
    let output = tempfile::tempdir().unwrap();
    let project = create_fixture(root.path(), "notes.pdf").await;
    let windows = WindowSources::default();
    let opened = windows.open_for_test("main", root.path()).await.unwrap();
    let key = opened.id.to_string();
    let commit = opened.snapshot.commit_id();
    let capture = || windows.capture_operation("main", &key, &project.id, commit);
    let _writer = crate::project_access::folder_lease::FolderLease::acquire(root.path()).unwrap();
    let path = output.path().join("shape.STP");
    fs::write(&path, b"old").unwrap();
    use crate::folder_step_export::supported::export as step;
    step(capture().await.unwrap(), path.clone()).await.unwrap();
    assert_eq!(fs::read(&path).unwrap(), PART);
    for invalid in [
        root.path().join("inside.step"),
        output.path().join("file.cadpack"),
    ] {
        assert!(step(capture().await.unwrap(), invalid.clone())
            .await
            .is_err());
        assert!(!invalid.exists());
    }
    let late = capture().await.unwrap();
    windows.close_window("main");
    fs::write(&path, b"previous").unwrap();
    assert_eq!(
        step(late, path.clone()).await.unwrap_err().to_string(),
        "PROJECT_SNAPSHOT_CHANGED"
    );
    assert_eq!(fs::read(path).unwrap(), b"previous");
}

#[tokio::test]
async fn stale_commit_cannot_select_another_step_or_write_a_destination() {
    let root = tempfile::tempdir().unwrap();
    let project = create_fixture(root.path(), "notes.pdf").await;
    let windows = WindowSources::default();
    let opened = windows.open_for_test("main", root.path()).await.unwrap();
    let key = opened.id.to_string();
    let stale = uuid::Uuid::new_v4().to_string();
    assert!(windows
        .capture_operation("main", &key, &project.id, &stale)
        .await
        .is_err());
    assert!(windows
        .capture_operation("other", &key, &project.id, opened.snapshot.commit_id())
        .await
        .is_err());
}

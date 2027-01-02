use crate::{
    core::{AppError, Result},
    project_repository::window_sources::WindowSources,
};
use tauri::State;

#[tauri::command]
pub async fn export_folder_step(
    project_id: String,
    source_id: String,
    expected_commit_id: String,
    locale: Option<String>,
    window: tauri::WebviewWindow,
    sources: State<'_, WindowSources>,
) -> Result<Option<String>> {
    #[cfg(any(
        windows,
        all(
            target_os = "linux",
            any(target_arch = "x86_64", target_arch = "aarch64")
        )
    ))]
    {
        use tauri::Manager;
        let operation = sources
            .capture_operation(window.label(), &source_id, &project_id, &expected_commit_id)
            .await?;
        let project = operation.project();
        supported::current_step(project)?;
        let name = format!("Forma-r{}.step", project.revisions.len());
        let Some(path) = crate::export_destination::pick(
            window.app_handle().clone(),
            name,
            "step".into(),
            locale,
        )
        .await?
        else {
            return Ok(None);
        };
        supported::export(operation, path.clone()).await?;
        Ok(Some(path.display().to_string()))
    }
    #[cfg(not(any(
        windows,
        all(
            target_os = "linux",
            any(target_arch = "x86_64", target_arch = "aarch64")
        )
    )))]
    {
        let _ = (
            project_id,
            source_id,
            expected_commit_id,
            locale,
            window,
            sources,
        );
        Err(AppError::Invalid("PROJECT_FOLDER_UNSUPPORTED".into()))
    }
}

#[cfg(any(
    windows,
    all(
        target_os = "linux",
        any(target_arch = "x86_64", target_arch = "aarch64")
    )
))]
pub(crate) mod supported {
    use super::*;
    use crate::{
        models::{Project, ProjectFile},
        project_repository::window_sources::operation::FolderOperation,
    };
    use std::{
        fs,
        io::Write,
        path::{Path, PathBuf},
    };

    pub(super) fn current_step(project: &Project) -> Result<&ProjectFile> {
        let missing = || AppError::Invalid("FOLDER_STEP_UNAVAILABLE".into());
        let id = project.current_revision.as_ref().ok_or_else(missing)?;
        let source = project
            .revisions
            .iter()
            .find(|r| &r.id == id)
            .and_then(|r| r.source.as_deref())
            .ok_or_else(missing)?;
        if !Path::new(source)
            .extension()
            .is_some_and(|ext| ext.eq_ignore_ascii_case("step") || ext.eq_ignore_ascii_case("stp"))
        {
            return Err(missing());
        }
        let mut files = project.files.iter().filter(|file| file.name == source);
        let file = files.next().ok_or_else(missing)?;
        if files.next().is_some() || file.kind != "model" || file.sha256.is_none() || file.size == 0
        {
            return Err(missing());
        }
        Ok(file)
    }

    pub(crate) async fn export(operation: FolderOperation, path: PathBuf) -> Result<()> {
        let target = operation.step_destination(path)?;
        let snapshot = operation.into_read().await?;
        let file = current_step(snapshot.project())?;
        let bytes = snapshot.read_asset(file).await?;
        snapshot.recheck().await?;
        target.recheck()?;
        let temp = target
            .path()
            .with_extension(format!("{}.tmp", uuid::Uuid::new_v4()));
        let mut output = fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&temp)?;
        let result = async {
            output.write_all(&bytes)?;
            output.sync_all()?;
            drop(output);
            snapshot.recheck().await?;
            target.recheck()?;
            fs::rename(&temp, target.path())?;
            Ok(())
        }
        .await;
        if result.is_err() && target.recheck().is_ok() {
            let _ = fs::remove_file(temp);
        }
        result
    }

    #[cfg(test)]
    mod tests;
}

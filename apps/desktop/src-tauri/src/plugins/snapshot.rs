use super::service::CallInput;
use crate::{core::Result, models::Project, project_repository::window_sources::WindowSources};

#[derive(Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Source {
    pub source_id: String,
    pub commit_id: String,
}
impl Source {
    pub async fn read(&self, sources: &WindowSources, label: &str, id: &str) -> Result<Project> {
        sources
            .read(label, &self.source_id, id, &self.commit_id)
            .await
    }
}
pub fn input(project: &Project, locale: &str, selection: Option<serde_json::Value>) -> CallInput {
    CallInput {
        locale: if locale == "en" { "en" } else { "ru" }.into(),
        revision_id: project.current_revision.clone(),
        document: project
            .revisions
            .iter()
            .find(|r| Some(&r.id) == project.current_revision.as_ref())
            .and_then(|r| r.program.clone())
            .filter(|s| serde_json::from_str::<crate::cad_ir::Document>(s).is_ok()),
        selection: selection
            .map(|s| s.to_string())
            .filter(|s| s.len() <= 64 * 1024),
    }
}

#[derive(Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct GuestRequest {
    pub project_id: String,
    pub revision: Option<String>,
    pub source: Option<Source>,
    pub locale: String,
    pub plugin_id: String,
    pub version: String,
    pub contribution_id: String,
    pub selection: Option<serde_json::Value>,
}

impl GuestRequest {
    pub async fn capture(
        &mut self,
        state: &crate::core::AppState,
        sources: &WindowSources,
        label: &str,
    ) -> Result<CallInput> {
        let project = if let Some(source) = &self.source {
            source.read(sources, label, &self.project_id).await?
        } else {
            crate::projects::get(state, &self.project_id).await?
        };
        if project.current_revision != self.revision {
            return Err(crate::core::AppError::Invalid(
                "PROJECT_SNAPSHOT_CHANGED".into(),
            ));
        }
        Ok(input(&project, &self.locale, self.selection.take()))
    }
}

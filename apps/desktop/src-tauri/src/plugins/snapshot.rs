use super::service::CallInput;
use crate::{core::Result, models::Project, project_repository::window_sources::WindowSources};

#[derive(serde::Deserialize)]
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

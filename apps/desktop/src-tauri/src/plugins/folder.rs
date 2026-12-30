//! A folder call receives only its already approved, captured snapshot.
use super::{
    ipc::RunRequest,
    service::{CallInput, PluginService},
};
use crate::{
    core::{AppError, Result},
    modeling::apply::ApplyRequest,
    models::Project,
};
use std::sync::Arc;

pub(crate) async fn prepare(
    project: &Project,
    request: RunRequest,
    service: Arc<PluginService>,
) -> Result<ApplyRequest> {
    let input = CallInput {
        locale: if request.locale == "en" { "en" } else { "ru" }.into(),
        revision_id: project.current_revision.clone(),
        document: project
            .revisions
            .iter()
            .find(|r| Some(&r.id) == project.current_revision.as_ref())
            .and_then(|r| r.program.clone())
            .filter(|s| serde_json::from_str::<crate::cad_ir::Document>(s).is_ok()),
        selection: request
            .selection
            .map(|s| s.to_string())
            .filter(|s| s.len() <= 64 * 1024),
    };
    let plan = tokio::task::spawn_blocking(move || {
        if let Some(upgrade) = request.upgrade {
            service.upgrade(
                &request.plugin_id,
                &request.contribution_id,
                &upgrade,
                &input,
            )
        } else {
            service.plan(
                &request.plugin_id,
                request.kind,
                &request.contribution_id,
                &request.params,
                &input,
            )
        }
    })
    .await
    .map_err(|e| AppError::Invalid(e.to_string()))??;
    super::apply::prepare(project, plan, request.expected_revision, request.prompt)
}

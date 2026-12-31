//! A folder call receives only its already approved, captured snapshot.
use super::{ipc::RunRequest, service::PluginService};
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
    let input = super::snapshot::input(project, &request.locale, request.selection);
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

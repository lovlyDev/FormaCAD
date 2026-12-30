//! Bridge from plugin plans to the project: model changes go only through the
//! existing Command API and model-apply transaction (validation, BREP build,
//! one new revision, nothing written on failure).
use super::{
    error::PluginError,
    service::{CallInput, Plan},
};
use crate::{
    cad_ir::Document,
    core::{AppError, AppState, Result},
    models::Project,
};

/// What a plugin may see of the open project.
pub async fn input(
    state: &AppState,
    project_id: Option<&str>,
    locale: &str,
    selection: Option<serde_json::Value>,
) -> Result<(CallInput, Option<Project>)> {
    let locale = if locale == "en" { "en" } else { "ru" }.to_owned();
    let selection = selection
        .map(|value| serde_json::to_string(&value))
        .transpose()?
        .filter(|text| text.len() <= 64 * 1024);
    let Some(project_id) = project_id else {
        return Ok((
            CallInput {
                locale,
                selection,
                ..Default::default()
            },
            None,
        ));
    };
    let project = crate::projects::get(state, project_id).await?;
    let document = typed_document(&project);
    Ok((
        CallInput {
            locale,
            revision_id: project.current_revision.clone(),
            document: document.map(|(_, raw)| raw),
            selection,
        },
        Some(project),
    ))
}

fn typed_document(project: &Project) -> Option<(Document, String)> {
    let current = project.current_revision.as_ref()?;
    let raw = project
        .revisions
        .iter()
        .find(|revision| &revision.id == current)?
        .program
        .clone()?;
    let document = serde_json::from_str::<Document>(&raw).ok()?;
    Some((document, raw))
}

/// Apply a plan as one transaction. `expected_revision` guards against the
/// model changing between the plugin call and the commit.
pub async fn apply(
    state: &AppState,
    project: &Project,
    plan: Plan,
    expected_revision: Option<String>,
    prompt: String,
) -> Result<Project> {
    if plan.commands.is_empty() {
        return Ok(project.clone());
    }
    let request = prepare(project, plan, expected_revision, prompt)?;
    Ok(crate::modeling::apply::apply(state, request).await?.project)
}

pub(crate) fn prepare(
    project: &Project,
    plan: Plan,
    expected_revision: Option<String>,
    prompt: String,
) -> Result<crate::modeling::apply::ApplyRequest> {
    if project.current_revision != expected_revision {
        return Err(AppError::Invalid(
            "Project changed; retry the CAD edit".into(),
        ));
    }
    if expected_revision.is_some() && typed_document(project).is_none() {
        return Err(PluginError::host(
            "PLUGIN_NEEDS_CAD_IR",
            "The current revision is not a CAD IR v2 model (for example an imported mesh)",
        )
        .for_plugin(&plan.plugin_id)
        .into());
    }
    let upgrade = match plan.commands.as_slice() {
        [crate::cad_ir::Command::UpgradePluginFeature { pin, .. }] => Some(pin.id.clone()),
        _ => None,
    };
    let mut request = crate::modeling::commands::prepare_for_snapshot(
        project,
        plan.commands,
        prompt,
        expected_revision,
    )?;
    request.plugin_change = upgrade;
    if let Some(pin) = plan.plugin_feature {
        request.plugin_change = Some(pin.id.clone());
        request.program = super::feature::attach(&request.program, pin)?;
    }
    Ok(request)
}
